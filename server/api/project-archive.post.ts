import {gzip,gunzip} from 'node:zlib'
import {promisify} from 'node:util'
import {ZodError} from 'zod'
import {maxExpanded,maxPacked,restoreProject,snapshotProject} from '../../shared/archive'
import {validSlug} from '../../shared/model'
import {audit,current,fail,newSecret,parsePost,persist,projectById,providers,rootUser,syncLive} from '../utils/store'
import {bytes,discardAsset,uploadAsset} from '../utils/assets'

const compress=promisify(gzip),expand=promisify(gunzip)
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
