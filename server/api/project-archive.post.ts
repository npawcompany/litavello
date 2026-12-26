import {packProject} from '../utils/backups'
import {gunzip} from 'node:zlib'
import {promisify} from 'node:util'
import {ZodError} from 'zod'
import {maxExpanded,maxPacked,restoreProject} from '../../shared/archive'
import {validSlug} from '../../shared/model'
import {audit,current,fail,newSecret,parsePost,persist,projectById,providers,rootUser,syncLive} from '../utils/store'
import {discardAsset,uploadAsset} from '../utils/assets'

const expand=promisify(gunzip)
let running=false
export default defineEventHandler(async e=>{
 setHeader(e,'cache-control','private, no-store')
 if(getHeader(e,'x-litavello')!=='console'||!rootUser(await current(e)))fail(403,'Owner session required')
 const {action,id}=getQuery(e)
 if(typeof id!=='string'||id.length>50||!validSlug(id))fail(422,'Invalid project ID')
 if(running)fail(429,'Another archive operation is running')
 running=true
 const staged:any[]=[]
 try{
   const source=await projectById(id)
   if(action==='export'){
     if(!source||source.trashedAt)fail(404,'Project not found')
     const payload=await packProject(source)
     audit(source,{actor:'root',role:'admin'},'export','Project archive')
     await persist(source)
     setHeader(e,'content-type','application/gzip')
     setHeader(e,'content-disposition','attachment; filename="'+id+'.litavello.gz"')
     return payload
   }
   if(action!=='import'||getHeader(e,'content-type')!=='application/gzip')fail(400,'Expected a project archive')
   if(source)fail(409,'Project ID already in use')
   if(Number(getHeader(e,'content-length'))>maxPacked)fail(413,'Archive budget exceeded')
   const raw=await readRawBody(e,false)
   if(!raw||raw.length>maxPacked)fail(413,'Archive budget exceeded')
   let doc
   try{doc=JSON.parse((await expand(raw,{maxOutputLength:maxExpanded})).toString('utf8'))}
   catch{fail(422,'Invalid or oversized archive')}
   if(doc?.settings?.storage==='s3'&&!process.env.S3_BUCKET)fail(422,'Connect S3 before importing this project')
   const d=await restoreProject(doc,id,{providers:providers(),secret:newSecret,parse:parsePost,
     async asset(d:any,f:any){
       if(f.src.startsWith('https://')){d.media.push(f.src);return f.src}
       const result=await uploadAsset(d,f.src,f.name)
       const stored=d.files.find((x:any)=>x.id===result.id)
       if(!result.duplicate)staged.push(stored)
       Object.assign(stored,{alt:f.alt,folder:f.folder,credit:f.credit,created:f.created??stored.created})
       return result.url
     }})
   d.media.reverse();d.files.reverse()
   syncLive(d);d.logs=[];d.pending=[]
   audit(d,{actor:'root',role:'admin'},'import','Project archive')
   await persist(d,true)
   return {id,posts:d.posts.length,media:d.media.length}
 }catch(err:any){
   for(const f of staged)await discardAsset(f).catch(()=>console.warn('Archive asset cleanup failed'))
   if(err instanceof ZodError)fail(422,'Invalid archive data')
   throw err
 }finally{running=false}
})
