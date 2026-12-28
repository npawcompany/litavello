import {createHash,randomUUID,randomBytes} from 'node:crypto'
import {mediaSettings,readObject,writeObject,removeObject} from './objects'
import {audit,fail,persist,providers} from './store'
import {authMode} from '../../deploy/config'
import {capabilities} from './modules'

const env=process.env
const digest=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex')
const batchSize=5
function planFor(d:any,driver:string){
 const pending=d.files.filter((f:any)=>f.storage!==driver)
 const batch=pending.slice(0,batchSize)
 return {batch,plan:{remaining:pending.length,count:batch.length,bytes:batch.reduce((sum:number,f:any)=>sum+f.size,0),
   fingerprint:digest(JSON.stringify([d.id,d.ver,driver,batch.map((f:any)=>[f.id,f.storage,f.hash])]))}}
}
export function inspectStorage(d:any){
 const cfg=mediaSettings(d)
 const {plan}=planFor(d,cfg.driver)
 const byDriver:Record<string,number>={}
 let bytes=0
 for(const f of d.files){bytes+=f.size;byDriver[f.storage]=(byDriver[f.storage]||0)+1}
 const apps=capabilities(d.id)
 return {storage:{...cfg,plan,bytes,byDriver,count:d.files.length,external:d.media.length-d.files.length},
   runtime:{database:env.DATABASE_URL?'PostgreSQL':'SQLite',redis:!!env.REDIS_URL,auth:authMode(),
   providers:providers(),agents:apps.agents.length,feeds:apps.feeds.length,destinations:apps.destinations.length,
   cacheSeconds:env.REDIS_URL?Number(env.LITA_CACHE_SECONDS||0):0,
   auditDays:Number(env.LITA_AUDIT_DAYS||30)}}
}
export function scanFiles(d:any){
 // Include drafts, live snapshots, archive, trash, version history and metadata.
 const refs=new Set<string>()
 const find=(value:any)=>{
   if(typeof value==='string'){
     for(const match of value.matchAll(/\/api\/v1\/[a-z0-9-]+\/media\/[\w-]+/g))refs.add(match[0])
   }else if(value&&typeof value==='object')for(const child of Object.values(value))find(child)
 }
 find([d.posts,d.shelved,d.versions,d.suite,d.profiles,d.types])
 const seen=new Map<string,string>()
 const unused:string[]=[],duplicates:string[]=[]
 for(const f of d.files){
   if(!refs.has(f.url))unused.push(f.name)
   if(!f.hash)continue
   const first=seen.get(f.hash)
   if(first)duplicates.push(first+' / '+f.name)
   else seen.set(f.hash,f.name)
 }
 return {unused:unused.slice(0,50),duplicates:duplicates.slice(0,50),unusedCount:unused.length,duplicateCount:duplicates.length}
}
export async function probeStorage(d:any){
 const f={storage:mediaSettings(d).driver,key:d.id+'/'+randomUUID(),mime:'application/octet-stream'}
 const sample=randomBytes(32)
 await writeObject(f,sample)
 try{if(!(await readObject(f)).equals(sample))throw Error('Probe mismatch')}
 finally{await removeObject(f)}
}
export async function migrateBatch(d:any,b:any,save=persist){
 const driver=mediaSettings(d).driver
 const {batch,plan}=planFor(d,driver)
 if(!batch.length||b.confirm!==d.id||b.fingerprint!==plan.fingerprint)fail(409,'Refresh the migration plan')
 const staged=[]
 try{
   for(const source of batch){
     const data=await readObject(source)
     if(data.length!==source.size||digest(data)!==source.hash)throw Error('Source mismatch')
     const target={storage:driver,key:d.id+'/'+randomUUID(),mime:source.mime}
     await writeObject(target,data)
     staged.push(target)
     if(digest(await readObject(target))!==source.hash)throw Error('Copy mismatch')
     Object.assign(source,target)
   }
 }catch{
   await Promise.allSettled(staged.map(removeObject))
   fail(503,'Copy verification failed')
 }
 audit(d,{actor:'root',role:'admin'},'media.migrate',batch.length+' → '+driver)
 d.ver++
 // Never remove source objects or delete destination objects on ambiguous DB errors.
 try{await save(d)}catch(err:any){
   if(err.statusCode===409)await Promise.allSettled(staged.map(removeObject))
   throw err
 }
}
