import {backupKey,sealBackup,openBackup} from '../../shared/backup.mjs'
import {backupAlert,replicate} from './offsite'
import {gzip,gunzip} from 'node:zlib'
import {promisify} from 'node:util'
import {mkdir,readdir,rename,rm,writeFile,readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {snapshotProject,readArchive,maxPacked,maxExpanded} from '../../shared/archive'
import {validSlug} from '../../shared/model'
import {bytes} from './assets'
import {fail,projectById} from './store'
import {projectIds} from '../database/repository.mjs'

const compress=promisify(gzip),expand=promisify(gunzip)
export async function packProject(source:any){
  if(source.files.reduce((n:number,f:any)=>n+f.size,0)>maxExpanded*0.75)fail(413,'Archive budget exceeded')
  const doc=snapshotProject(source)
  for(const file of doc.media){
    const f=source.files.find((x:any)=>x.url===file.url)
    if(f)file.src='data:'+f.mime+';base64,'+(await bytes(f)).toString('base64')
    else if(file.url.startsWith('/'))fail(422,'Missing media file')
  }
  const data=Buffer.from(JSON.stringify(doc))
  if(data.length>maxExpanded)fail(413,'Archive budget exceeded')
  const payload=await compress(data)
  if(payload.length>maxPacked)fail(413,'Archive budget exceeded')
  return payload
}

const hours=()=>Number(process.env.LITA_BACKUP_HOURS||0)
const keep=()=>Number(process.env.LITA_BACKUP_KEEP||7)
const errors=new Set<string>()
let running=false
async function copies(id:string){
  try{
    return (await readdir('.backups/'+id)).filter(f=>/^\d{13}-[a-f0-9-]+\.litavello\.gz(?:\.enc)?$/.test(f)).sort().reverse()
  }catch(err:any){if(err.code==='ENOENT')return [];throw err}
}
export async function backupStatus(id:string){
  const list=await copies(id)
  return {encrypted:!!process.env.LITA_BACKUP_KEY,offsite:!!process.env.LITA_BACKUP_BUCKET,alerts:!!process.env.LITA_BACKUP_ALERT_URL,hours:hours(),keep:keep(),latest:Number(list[0]?.slice(0,13))||null,count:list.length,failed:errors.has(id)}
}
async function saveBackup(id:string,manual:boolean){
  if(!validSlug(id))fail(422,'Invalid ID')
  const status=await backupStatus(id)
  if(!manual&&status.latest&&Date.now()-status.latest<hours()*3600000)return
  const source=await projectById(id)
  if(!source||source.trashedAt){if(manual)fail(404,'Project unavailable');return}
  const data=await packProject(source)
  readArchive(JSON.parse((await expand(data,{maxOutputLength:maxExpanded})).toString()))
  const dir='.backups/'+id+'/'
  await mkdir(dir,{recursive:true,mode:0o700})
  const key=process.env.LITA_BACKUP_KEY?backupKey(process.env.LITA_BACKUP_KEY):null
  if(process.env.LITA_BACKUP_BUCKET&&!key)throw Error('Backup encryption required')
  const payload=key?sealBackup(id,data,key):data
  const file=Date.now()+'-'+randomUUID()+'.litavello.gz'+(key?'.enc':'')
  const target=dir+file
  try{
    await writeFile(target+'.tmp',payload,{flag:'wx',mode:0o600,flush:true})
    const staged=await readFile(target+'.tmp')
    if(!(key?openBackup(id,staged,key):staged).equals(data))throw Error('Backup verification failed')
    try{await replicate(id,file,staged)}
    catch(error){
      // Keep one verified local fallback without evicting the last replicated copy.
      await rename(target+'.tmp',dir+'pending.litavello.gz.enc')
      throw error
    }
    await rename(target+'.tmp',target)
    if(process.env.LITA_BACKUP_BUCKET)await rm(dir+'pending.litavello.gz.enc',{force:true})
  }finally{await rm(target+'.tmp',{force:true})}
  for(const file of (await copies(id)).slice(keep()))await rm(dir+file,{force:true})
  if(errors.delete(id))await backupAlert(id,true)
}
export async function runBackups(only?:string){
  if(running){if(only)fail(409,'Backup already running');return}
  running=true
  try{
    for(const id of only?[only]:(await projectIds()).map((row:any)=>row.id)){
      try{await saveBackup(id,!!only)}
      catch{errors.add(id);await backupAlert(id);console.error('Project backup failed',id);if(only)fail(503,'Backup failed')}
    }
  }finally{running=false}
}
export function startBackups(){
  if(!hours())return
  const tick=()=>runBackups().catch(()=>{console.error('Backup scheduler unavailable');return backupAlert('scheduler')})
  void tick()
  const timer=setInterval(tick,60000)
  timer.unref()
  return ()=>clearInterval(timer)
}
