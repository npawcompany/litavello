// Disposable local fixtures. No external providers, credentials or production databases.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createJiti} from 'jiti'
import {createLocalJWKSet,generateKeyPair,exportJWK,SignJWT} from 'jose'
import {openBackup,backupKey} from '../shared/backup.mjs'
import {litavello} from '../sdk/index.mjs'
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'litavello-regression-'))
for(const k of Object.keys(process.env))if(/^(LITA_|AWS_|S3_|DATABASE_URL|REDIS_URL|NUXT_)/.test(k))delete process.env[k]
const env=process.env
const loader=createJiti(import.meta.url,{alias:{'~~':root},fsCache:false})
const load=f=>loader.import(root+'/'+f+'.ts')
const issuer='https://identity.example.org',audience='newsroom'
const config={issuer,jwks:issuer+'/keys',rules:[{group:'writers',project:'news',role:'author'}]}
Object.assign(env,{LITA_AUTH_MODE:'mixed',LITA_PROVIDERS:'oidc',LITA_OIDC_POLICY:JSON.stringify(config)})
const {oidcPolicy}=await load('deploy/security')
const {verifyIdentity}=await load('server/utils/federation')
const {empty}=await load('shared/model')
const {prepare,control}=await load('shared/policy')
const store=await load('server/utils/store')
const {browse,overview}=await load('server/utils/newsroom')
const {runBackups,backupStatus}=await load('server/utils/backups')
const {privateKey,publicKey}=await generateKeyPair('RS256')
const resolver=createLocalJWKSet({keys:[await exportJWK(publicKey)]})
const token=await new SignJWT({groups:['writers','unknown'],nonce:'example'}).setSubject('one')
 .setIssuedAt().setIssuer(issuer).setAudience(audience).setExpirationTime('5m').setProtectedHeader({alg:'RS256'}).sign(privateKey)
const verify=(sub,aud=audience)=>verifyIdentity({sub},{id_token:token},oidcPolicy(),aud,resolver)
const identity=await verify('one')
assert.deepEqual(identity.groups,['writers'])
await assert.rejects(verify('two'))
await assert.rejects(verify('one','another'))
const d=prepare({...empty('news','News','example.org'),providers:['oidc'],known:{}})
const user={id:identity.id,provider:'oidc',federation:'session',policy:store.digest(JSON.stringify(oidcPolicy())),expires:Date.now()+100000}
store.syncGroups(d,user,identity.groups)
assert.equal(store.auth(d,user).role,'author')
assert.throws(()=>control(d,{op:'issue',owner:d.members[0].id},'admin','root',{}),{statusCode:403})
store.syncGroups(d,{...user,federation:'new'},[])
assert.equal(store.auth(d,user).role,'')
assert.equal(d.members[0].active,false)
env.LITA_OIDC_POLICY=JSON.stringify({...config,rules:[{group:'writers',project:'news',role:'admin'}]})
assert.throws(oidcPolicy)
delete env.LITA_OIDC_POLICY
console.log('OK: signed subject, audience, project roles, SSO deprovisioning and token restrictions')
const query={tab:0,page:2,size:10,q:'',cat:'',sort:'new'}
for(let n=0;n<12;n++)store.change(d,{op:'save',post:{title:'Story '+n,slug:'story-'+n,body:'<p>Private draft</p>',cat:d.cats[0],state:2,when:new Date().toISOString()}},'admin')
assert.equal(browse(d,'editor',query).items.length,2)
assert.equal(browse(d,'reader',query).total,0)
assert.throws(()=>browse(d,'author',{...query,tab:4}),{statusCode:403})
assert.throws(()=>browse(d,'editor',{...query,size:110}))
const compact=overview(store.clean(d,{actor:'root',role:'admin'}))
assert.equal(compact.posts.length,5)
assert.equal(compact.stats.total,12)
assert(!JSON.stringify(compact).includes('Private draft'))
assert(!JSON.stringify(browse(d,'admin',query)).includes('Private draft'))
console.log('OK: paginated console, projections and role isolation')
let object,corrupt=false
const s3=createServer(async(req,res)=>{
 if(req.method==='PUT'){
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  object=Buffer.concat(chunks)
  res.end()
 }else res.end(corrupt?Buffer.from('corrupt'):object)
})
await new Promise(resolve=>s3.listen(0,'127.0.0.1',resolve))
const secret=randomBytes(32).toString('base64')
const originalFetch=global.fetch,events=[]
const run=(file,args,ok=true)=>{
 const r=spawnSync(process.execPath,[root+'/scripts/'+file+'.mjs',...args],{cwd:root,env:{PATH:env.PATH,LITA_BACKUP_KEY:secret},encoding:'utf8'})
 assert.equal(r.status===0,ok,r.stderr.slice(0,500))
 return r.stdout
}
try{
 process.chdir(dir)
 await store.startup()
 await store.persist(d,true)
 Object.assign(env,{AWS_ACCESS_KEY_ID:'sample',AWS_SECRET_ACCESS_KEY:'sample',LITA_BACKUP_KEY:secret,
  LITA_BACKUP_ALERT_URL:'https://alerts.example.org',LITA_BACKUP_BUCKET:'archive-fixture',
  LITA_BACKUP_ENDPOINT:'http://127.0.0.1:'+s3.address().port})
 global.fetch=async(url,opts)=>{
  assert.equal(url,env.LITA_BACKUP_ALERT_URL)
  events.push(JSON.parse(opts.body).event)
  return new Response('OK')
 }
 await runBackups('news')
 const folder=dir+'/.backups/news/',file=folder+readdirSync(folder)[0]
 assert(file.endsWith('.gz.enc'))
 assert.deepEqual(object,readFileSync(file))
 assert.throws(()=>openBackup('other',object,backupKey(secret)))
 const damaged=Buffer.from(object)
 damaged[damaged.length-1]^=1
 assert.throws(()=>openBackup('news',damaged,backupKey(secret)))
 assert.equal(JSON.parse(run('recover-backup',['news',file])).posts,12)
 corrupt=true
 await assert.rejects(runBackups('news'),{statusCode:503})
 assert.equal((await backupStatus('news')).count,1)
 corrupt=false
 await runBackups('news')
 assert.deepEqual(events,['backup.failed','backup.recovered'])
 console.log('OK: encrypted recovery, S3 read-back, corruption, rotation guard and alerts')
 const sample={title:'Article',slug:'article',published_at:'2025-06-12T16:34:00Z',html:'<p>Body</p><img src="/photo.jpg"><script>removed()</script>'}
 for(const [kind,raw] of [['ghost',JSON.stringify({db:[{data:{posts:[sample,{...sample,visibility:'paid'},{...sample,slug:'lexical',html:null,lexical:{root:{type:'root',children:[{type:'paragraph',children:[{type:'text',text:'Lexical story'}]}]}}}]}}]})],['wordpress',
 '<rss xmlns:wp="http://wordpress.org/export/1.2/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><wp:post_type>post</wp:post_type><title>Article</title><wp:post_date_gmt>2025-06-12 16:34:00</wp:post_date_gmt><wp:post_name>article</wp:post_name><content:encoded><![CDATA['+sample.html+']]></content:encoded></item></channel></rss>']]){
  const input=join(dir,kind),out=input+'.json'
  writeFileSync(input,raw)
  const args=['migrate',kind,input,'--origin','https://old.example.org']
  assert.equal(JSON.parse(run('litavello',args)).redirects[0].status,301)
  run('litavello',[...args,'--output',out])
  assert.equal(JSON.parse(run('litavello',['verify',out])).drafts,kind==='ghost'?2:1)
  const p=JSON.parse(readFileSync(out)).posts[0]
  assert.equal(p.state,2)
  assert.equal(Date.parse(p.when),Date.parse(sample.published_at))
  assert(!p.body.includes('removed()'))
  assert(p.body.includes('https://old.example.org/photo.jpg'))
 }
 console.log('OK: offline Ghost and WXR, draft-only verification, dates, images and redirect reports')
 const api=litavello({url:'https://example.org',project:'news',token:'fixture',mediaPath:'/images/'})
 global.fetch=async url=>new Response(JSON.stringify({cover:'/api/litavello-media/a',html:'<img src="/api/litavello-media/b">'}))
 assert.equal((await api.post('sample')).cover,'/images/a')
 assert.equal((await api.post('sample')).html,'<img src="/images/b">')
 assert.equal((await api.manage.read('sample')).cover,'/api/litavello-media/a')
}finally{
 global.fetch=originalFetch
 s3.close()
 await store.shutdownWorker()
 process.chdir(root)
 rmSync(dir,{recursive:true,force:true})
}
