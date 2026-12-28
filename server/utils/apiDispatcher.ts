import {accountChange} from './passwords'
import {authenticateApi} from './access'
import {recentAccess} from '../database/repository.mjs'
import {deliverPosts} from './delivery'
import {track} from '~~/extensions/suite'
import {enabled} from '~~/extensions/registry'
import {encodeJson,formats,parseFile,filename} from '../../codec/files.js'
import {syndicate} from '../utils/syndication'
import {usage} from '../utils/store'
import sharp from 'sharp'
import {uses} from '../../shared/content'
import {current,countApi} from '../utils/store'
import {projectById,auth,clean,fail,change,audit,syncLive,persist} from '../utils/store'
import {transfer,bytes} from '../utils/assets'
import {listPosts,requireRight,roleNames,defaults,permissions,allowed} from '../../shared/policy'
import {live} from '../../shared/model'
import {ZodError} from 'zod'
export function endpoint(version: 1 | 2){
 return bilingual(async e=>{
 const override=getHeader(e,'x-http-method-override')
 if(override!==undefined&&(e.method!=='POST'||override!=='UPDATE'))fail(405,'Unsupported method override')
 const method:string=override||e.method
 if(!['GET','POST','UPDATE','DELETE'].includes(method))fail(405,'Method not allowed')
 setHeader(e,'cache-control','private,no-store')
 const [,,,project,...segments]=getRequestURL(e).pathname.split('/')
 const v2=version===2
 if((v2?process.env.LITA_API_V2:process.env.LITA_API_V1)==='off')fail(404,'API disabled')
 if(method!=='GET'&&process.env.LITA_API_WRITE==='off')fail(403,'Read only')
 const area=v2?segments.shift():'v1'
 const [res,id,extra]=segments
 const publicOnly=area==='content'
 if(v2&&!['manage','content'].includes(area!))fail(404,'Unknown namespace')
 if(publicOnly&&(method!=='GET'||!['posts','rss.xml','media','categories'].includes(res)||res==='media'&&!id||id&&['rss.xml','categories'].includes(res)))fail(404,'Unknown resource')
 if(v2&&!getHeader(e,'authorization')?.startsWith('Bearer '))fail(401,'Bearer required')
 const token=getHeader(e,'authorization')?.match(/^Bearer (\S+)$/)?.[1]
 const image=res==='media'&&id&&method==='GET'
 if(!token&&(v2||!image))fail(401,'Bearer token required')
 const d=await projectById(project,publicOnly)
 if(!d||d.trashedAt)fail(403,'Access denied')
 const a=token?await authenticateApi(e,d,token,method,res!,publicOnly):auth(d,await current(e))
 const scopes=a.scopes
 if(scopes&&res==='media'&&!publicOnly&&method==='GET'&&!scopes.includes('drafts:read'))fail(403,'Draft scope required')
 const needsScope=(s:string)=>{if(scopes&&!scopes.includes(s))fail(403,'Scope required: '+s)}
 const {role,actor}=a
 if(!role)fail(403,'Access denied')
 if(extra!==undefined)fail(404,'Not found')
 if(token)await countApi(d.id).catch(()=>{})
 if(token&&d.services.some((s:any)=>s.id===actor)){
 await countApi(project+':'+actor)
 if(method!=='GET')await countApi(project+':'+actor+':write')
 }
 const need=(k:string)=>requireRight(d,role,k)
 const lists:any={types:['type','types','types'],users:['account','members','users'],services:['service','services','manage'],roles:['role','roles','manage'],webhooks:['rule','hooks','hooks']}
 const spec=res&&Object.hasOwn(lists,res)?lists[res]:null
 try{
 if(v2)need('read')
 if(v2&&res==='analytics'&&!id&&enabled(d,'analytics')){
 if(method==='GET'){need('audit');return d.metrics}
 if(method==='POST'){
 need('metrics')
 const data=await readBody(e)
 const post=live(d).find((p:any)=>p.slug===data?.slug)
 if(!post)fail(404,'Not found')
 const result=track(d,data,post);await persist(d);return result
 }
 }
 if(publicOnly&&getQuery(e).status!==undefined&&getQuery(e).status!=='published')fail(403,'Published only')
 if(publicOnly&&res==='rss.xml'){
 if(!d.rss)fail(404,'RSS disabled')
 setHeader(e,'content-type','application/rss+xml; charset=utf-8')
 return syndicate(d,listPosts(d,{...getQuery(e),fields:undefined,status:'published'},role).items)
 }
 if(method==='GET'){
 if(v2&&res==='usage'&&!id){if(role!=='admin')fail(403,'Admin only');return usage(d)}
 if(v2&&res==='profiles'&&!id)return d.profiles
 if(res==='versions'&&id){need('history');if(!d.posts.some((p:any)=>p.id===Number(id)))fail(404,'Not found');return d.versions[Number(id)]||[]}
 if(res==='audit'){need('audit');return d.audit}
 if(res==='queue'){need('queue');return {paused:d.paused,items:clean(d,a).pending}}
 if(res==='types')return id?d.types.find((t:any)=>t.id===id)||fail(404,'Not found'):d.types
 if(res==='posts'){
 if(v2)return await deliverPosts(e,d,id,role,publicOnly,!scopes||scopes.includes('seo:read'))
 if(scopes&&!scopes.includes('seo:read'))fail(403,'Use API v2 or request seo:read')
 const q=getQuery(e),result=listPosts(d,id?{...q,slug:id}:q,role)
 return id?(result.items[0]||fail(404,'Not found')):result
 }
 if(res==='media'){
 if(!id){need('drafts');return clean(d,a).files}
 const f=d.files.find((x:any)=>x.id===id)
 if(!f||(publicOnly||!allowed(d,role,'drafts'))&&!live(d).some((p:any)=>uses(p,f.url)))fail(404,'Not found')
 const {size,format,fit,watermark}=getQuery(e)
 if(size||format||watermark){
 const sizes:any={thumb:[150,150],card:[600,400],article:[1200,800],og:[1200,630],original:[undefined,undefined]}
 if(!Object.hasOwn(sizes,String(size||'original'))||!['avif','webp',undefined].includes(format as any))fail(422,'Invalid preset')
 const [width,height]=sizes[String(size||'original')]
 const pipeline=sharp(await bytes(f),{limitInputPixels:40000000}).rotate()
 if(width)pipeline.resize(width,height,{fit:fit==='inside'?'inside':'cover'})
 if(watermark==='true'&&width&&width>=600&&fit!=='inside'){
 const text=String(d.domain).replace(/[^a-z0-9.-]/g,'').slice(0,50)
 pipeline.composite([{input:Buffer.from('<svg width="380" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="380" height="40" fill="black" opacity=".45"/><text x="12" y="26" fill="white" font-size="16">'+text+'</text></svg>'),gravity:'southeast'}])
 }
 setHeader(e,'content-type',format==='avif'?'image/avif':'image/webp')
 return await (format==='avif'?pipeline.avif():pipeline.webp()).toBuffer().catch(()=>fail(422,'Cannot transform image'))
 }
 setHeader(e,'content-type',f.mime);setHeader(e,'x-content-type-options','nosniff')
 return await bytes(f)
 }
 if(res==='roles'&&id)fail(404,'Not found')
 if(res==='roles')return [...Object.entries(roleNames).map(([id,name])=>({id,name,rights:defaults[id]})),...d.roles]
 if(spec){need(spec[2]);const rows=clean(d,a)[spec[1]];return id?rows.find((x:any)=>x.id===id)||fail(404,'Not found'):rows}
 if(id)fail(404,'Not found')
 if(res==='access-log'){need('audit');return recentAccess(d.id)}
 if(res==='tokens')return clean(d,a).keys
 if(res==='me')return {actor,role:d.members.find((m:any)=>m.id===actor)?.role||role,rights:permissions(d,role),profile:d.members.find((m:any)=>m.id===actor)}
 if(res==='categories')return d.cats
 if(res==='export'){
 const query=getQuery(e),encoding=query.encoding
 if(encoding!==undefined&&(typeof encoding!=='string'||!Object.hasOwn(formats,encoding)))fail(422,'Unsupported encoding')
 const doc=await transfer(d,{op:'export',selection:query},role)
 let bytes
 if(encoding){
 try{bytes=encodeJson(doc,encoding)}catch{fail(413,'Encoded file exceeds 24 MB')}
 }
 audit(d,a,'export','JSON','API');await persist(d)
 if(bytes){
 const name=filename(d.id+'-posts','json',encoding)
 setHeader(e,'content-disposition','attachment; filename="'+name+'"')
 setHeader(e,'content-type',encoding==='utf-8'?'application/json; charset=utf-8':'application/octet-stream')
 setHeader(e,'x-litavello-encoding',String(encoding))
 return Buffer.from(bytes)
 }
 return doc
 }
 fail(404,'Not found')
 }
 const remove=method==='DELETE',create=method==='POST'&&!id,update=id&&method==='UPDATE'
 if(!(create||update||remove&&id||res==='me'&&!id&&method==='UPDATE'))fail(405,'Method not allowed')
 if(+(getHeader(e,'content-length')||0)>24000000)fail(413,'Payload too large')
 const multipart=create&&res==='media'&&getHeader(e,'content-type')?.startsWith('multipart/form-data')
 if(multipart)need('media')
 if(!multipart&&!remove&&!getHeader(e,'content-type')?.startsWith('application/json'))fail(415,'JSON required')
 if(+(getHeader(e,'content-length')||0)>24000000)fail(413,'Payload too large')
 const file=multipart?(await readMultipartFormData(e))?.find(x=>x.name==='file'):null
 if(multipart&&!file)fail(422,'file required')
 let imported
 if(res==='import'&&create){
 need('import')
 const charset=getHeader(e,'content-type')?.match(/;\s*charset\s*=\s*"?([a-z0-9-]+)/i)?.[1]?.toLowerCase()
 const choice=getQuery(e).encoding??charset??'auto'
 if(typeof choice!=='string')fail(422,'Unsupported encoding')
 const raw=await readRawBody(e,false)
 if(!raw)fail(422,'JSON object required')
 try{
 const parsed=parseFile(raw,choice)
 if(parsed.guessed)throw Error('ambiguous')
 imported=parsed.value
 }catch(err:any){if(err.message==='limit')fail(413,'Encoded file exceeds 24 MB');fail(422,'Check JSON or specify encoding')}
 }
 const b=file?{name:file.filename,src:'data:'+file.type+';base64,'+file.data.toString('base64')}:remove?{}:res==='import'&&create?imported:await readBody(e)
 if(!b||typeof b!=='object')fail(422,'JSON object required')
 let op:any,out:any
 if(create&&res==='workflow'&&['submit','approve','return','release','rollback','unpublish'].includes(b.op)){
 const v=d.versions[Number(b.id)]?.[0]?.id
 if(v&&b.version!==v)fail(409,'Укажите текущую версию')
 if(['release','unpublish','rollback'].includes(b.op))needsScope('posts:publish')
 op=b
 }else if(create&&res==='queue'&&['pause','resume','cancel','retryNow'].includes(b.op))op=b
 else if(res==='posts'){
 need(remove?'delete':'write')
 const prev=id&&d.posts.find((p:any)=>p.slug===id)
 if(remove&&(prev?.state===1||prev?.published))needsScope('posts:publish')
 if(id&&!prev)fail(404,'Not found')
 if(update&&b.ifVersion!==undefined&&b.ifVersion!==d.versions[prev.id]?.[0]?.id)fail(409,'Version changed')
 op={op:remove?'remove':'save',id:prev?.id,post:{cat:d.cats[0],state:2,when:new Date().toISOString(),...prev,...b}}
 if(!remove){
   if(op.post.state===1||prev?.state===1)needsScope('posts:publish')
   if(b.document!==undefined&&(b.body!==undefined||b.blocks!==undefined))fail(422,'Send document or legacy fields')
   if(b.body!==undefined||b.blocks!==undefined)delete op.post.document
   if(b.body!==undefined&&b.blocks===undefined)op.post.blocks=[]
   if(b.document===undefined&&!b.blocks?.length&&b.body!==undefined&&['0','false','off'].includes(process.env.LITA_HTML_INPUT||''))fail(422,'Document required')
 }
 }else if(res==='media'&&update)op={op:'asset',id,value:b}
 else if(spec)op={op:spec[0],id,remove,value:spec[0]==='rule'&&update?{...d.hooks.find((h:any)=>h.id===id),...b}:b,rotate:b.rotate}
 else if(res==='tokens'&&(create||remove)){
 if(d.services.some((s:any)=>s.id===actor)||actor==='legacy')fail(403,'Personal account required')
 op={op:remove?'drop':'issue',id,owner:b.owner,name:b.name,days:b.days,scopes:b.scopes,networks:b.networks,rateLimit:b.rateLimit,clientOnly:b.clientOnly}
 }else if(res==='rotate-token'&&create){
 if(d.services.some((s:any)=>s.id===actor)||actor==='legacy')fail(403,'Personal account required')
 op={op:'rotateToken',id:b.id}
 }else if(res==='me'&&method==='UPDATE'&&!id)op={op:'profile',value:b}
 else if(create&&['media','import'].includes(res!))op={op:res,src:b.src,name:b.name,data:b,mode:getQuery(e).mode}
 else fail(405,'Method not allowed')
 out=op.op==='account'?await accountChange(d,op,()=>change(d,op,role,actor)):['media','import'].includes(op.op)?await transfer(d,op,role,actor):change(d,op,role,actor)
 audit(d,a,op.op,id||out.id||op.id,'API');d.ver++;syncLive(d);await persist(d)
 return remove?{removed:true}:res==='posts'?{slug:d.posts[0].slug,state:d.posts[0].state,id:d.posts[0].id}:out
 }catch(err){if((err as any)?.statusCode&&!(err as any).statusMessage)fail((err as any).statusCode,(err as any).message);if(err instanceof ZodError)fail(422,'Invalid parameters: '+err.issues[0]?.path.join('.'));throw err}
})
}
