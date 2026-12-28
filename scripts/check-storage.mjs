import {createJiti} from 'jiti'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile,readFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const dir=await mkdtemp(join(tmpdir(),'media-qa-')),env=process.env,root=process.cwd()
for(const k of Object.keys(env))if(/^(AWS_|LITA_|S3_|DATABASE_URL|REDIS_URL)/.test(k))delete env[k]
const j=createJiti(import.meta.url,{alias:{'~~':root}})
const load=f=>j.import(root+'/'+f+'.ts')
const {storageConfig}=await load('shared/storage')
const {empty,feed}=await load('shared/model')
const {prepare}=await load('shared/policy')
const {uploadAsset,bytes}=await load('server/utils/assets')
const {scanFiles,migrateBatch,inspectStorage,probeStorage}=await load('server/utils/system')
const {packProject}=await load('server/utils/backups')
const {readArchive}=await load('shared/archive')
const {gunzipSync}=await import('node:zlib')
const initial=global.fetch
try{
 for(const invalid of [{LITA_STORAGE_DRIVER:'other'},{LITA_STORAGE_DRIVER:'s3'},{LITA_STORAGE_DRIVER:'azure'},
   {LITA_MEDIA_QUALITY:'101'},{LITA_MEDIA_MAX_SIZE_MB:'21'},{LITA_MEDIA_FORMAT:'gif'},
   {LITA_MEDIA_CDN_URL:'http://cdn.test'},{LITA_MEDIA_CDN_URL:'https://cdn.test/?secret=a'}])assert.throws(()=>storageConfig(invalid))
 env.MEDIA_DIR=dir
 const project=prepare({...empty('media-test','Library','news.example'),known:{}})
 await probeStorage(project)
 assert.deepEqual(await readdir(dir+'/'+project.id),[])
 const image=await readFile('public/1.jpg'),src=b=>'data:image/jpeg;base64,'+b.toString('base64')
 const large=src(Buffer.concat([image,Buffer.alloc(1200000)]))
 await assert.rejects(uploadAsset(project,large,'large.jpg'))
 env.LITA_MEDIA_MAX_SIZE_MB='20'
 await uploadAsset(project,large,'large.jpg')
 const backup=readArchive(JSON.parse(gunzipSync(await packProject(project))))
 assert.equal(backup.media[0].src,large)
 env.LITA_MEDIA_AUTO_OPTIMIZE='true'
 const a=await uploadAsset(project,src(image),'example.jpg')
 assert.equal(a.mime,'image/webp')
 assert.equal((await uploadAsset(project,src(image),'again')).duplicate,true)
 assert(!('key' in a||'hash' in a))
 const file=project.files[0],original=await bytes(file)
 assert.equal(original.toString('ascii',8,12),'WEBP')
 const post={id:123,slug:'example',img:file.url,title:'Sample',meta:'',desc:'',alt:'',body:'',when:new Date().toISOString(),time:Date.now(),state:1}
 assert.equal(feed(project,post,'https://cdn.test').cover,'https://cdn.test/api/litavello-media/'+file.id)
 assert.equal(feed(project,post,'https://cdn.test').seo.og.image,'https://cdn.test/api/litavello-media/'+file.id)
 const scanned=scanFiles({...project,versions:{123:[post]},files:[...project.files,{...file,name:'Another'}]})
 assert.equal(scanned.duplicateCount,1)
 assert.equal(scanned.unusedCount,1)
 const saved=structuredClone(project)
 const secret=join(dir,'test.token')
 await writeFile(secret,'temporary')
 Object.assign(env,{LITA_STORAGE_DRIVER:'gcs',LITA_GCS_BUCKET:'example-bucket',LITA_GCS_TOKEN_FILE:secret,
   LITA_AZURE_ACCOUNT:'example',LITA_AZURE_CONTAINER:'images',LITA_AZURE_TOKEN_FILE:secret})
 let corrupt=false
 const remote=new Map()
 global.fetch=async (address,options)=>{
   const u=new URL(address)
   assert.equal(options.headers.Authorization,'Bearer temporary')
   assert.equal(options.redirect,'error')
   const google=u.hostname==='storage.googleapis.com'
   if(!google)assert.equal(u.hostname,'example.blob.core.windows.net')
   const key=google?u.searchParams.get('name')||decodeURIComponent(u.pathname.split('/o/')[1]):u.pathname
   if(options.body){
     assert.equal(google?u.searchParams.get('ifGenerationMatch'):options.headers['If-None-Match'],google?'0':'*')
     assert(!remote.has(key))
     remote.set(key,Buffer.from(options.body))
   }else if(options.method==='DELETE')assert(remote.delete(key))
   else return new Response(corrupt?'corrupt':remote.get(key),{status:remote.has(key)?200:404})
   return new Response(null,{status:201})
 }
 for(const driver of ['gcs','azure']){
   env.LITA_STORAGE_DRIVER=driver
   await probeStorage(saved)
   assert.equal(remote.size,0)
   const {storage}=inspectStorage(saved)
   const b={confirm:saved.id,fingerprint:storage.plan.fingerprint}
   const never=()=>assert.fail('Failed copy must not commit')
   await assert.rejects(migrateBatch({...saved,ver:saved.ver+1},b,never),{statusCode:409})
   corrupt=true
   await assert.rejects(migrateBatch(structuredClone(saved),b,never),{statusCode:503})
   corrupt=false
   assert.equal(remote.size,0)
   await assert.rejects(migrateBatch(structuredClone(saved),b,async()=>{throw Object.assign(Error(),{statusCode:409})}))
   assert.equal(remote.size,0)
   const draft=structuredClone(saved)
   await migrateBatch(draft,b,async d=>assert.equal(d.audit[0].op,'media.migrate'))
   assert.equal(draft.files[0].url,a.url)
   assert.deepEqual(await bytes(draft.files[0]),original)
   assert.deepEqual(await bytes(file),original)
   assert.equal(inspectStorage(draft).storage.plan.remaining,0)
   remote.clear()
 }
 console.log('OK: Docker media settings, local files, optimization, archive, CDN, scan, GCS/Azure mocks, probe, migration and rollback')
}finally{global.fetch=initial;await rm(dir,{recursive:true,force:true})}
