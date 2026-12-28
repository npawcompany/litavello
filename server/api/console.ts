import {invitationConfig} from '../../deploy/config'
import {deliverInvitation} from '../utils/invitations'
import {accountChange,signIn,changeOwnPassword} from '../utils/passwords'
import {projectById} from '../utils/store'
import {browse,overview} from '../utils/newsroom'
import {peerAddress} from '../utils/access'
import {lastAccess,recentAccess} from '../database/repository.mjs'
import {defaultDays,flag} from '../../deploy/security'
import {modulePreview} from '../utils/modules'
import {startup,usage,traffic,current,openSession,endSession,listSessions,terminate} from '../utils/store'
import {prepare,allowed} from '../../shared/policy'
import {transfer} from '../utils/assets'
import {allProjects,clean,authorize,auth,rootUser,audit,change,syncLive,persist,providers,endpoints,fail,domain} from '../utils/store'
import {empty,validSlug} from '../../shared/model'
import {ZodError} from 'zod'
import {timingSafeEqual} from 'node:crypto'
import {localLogin,patLogin,adminLogin} from '../../deploy/config'
import {localSubject} from '../utils/store'
// Compare directly against the Docker secret. Include the length so zero
// padding and truncated input can never cause an incorrect match.
function samePassword(input:string,configured:string){
 const frame=(value:string)=>{
   const bytes=Buffer.alloc(4+configured.length*2)
   bytes.writeUInt32BE(value.length)
   bytes.write(value,4,'utf16le')
   return bytes
 }
 const actual=frame(input),expected=frame(configured)
 try{return timingSafeEqual(actual,expected)}
 finally{actual.fill(0);expected.fill(0)}
}
const attempts=new Map()
export default bilingual(async e=>{
 setHeader(e,'cache-control','private,no-store')
 const multipart=getHeader(e,'content-type')?.startsWith('multipart/form-data;')
 if(e.method!=='POST'||(!multipart&&!getHeader(e,'content-type')?.startsWith('application/json'))||getHeader(e,'x-litavello')!=='console')fail(403,'Forbidden')
 if(+(getHeader(e,'content-length')||0)>24000000)fail(413,'Слишком большой файл')
 if(process.env.LITA_VALIDATE==='1')await startup()
 let b
 if(multipart){
   const parts=await readMultipartFormData(e)
   const file=parts?.find(p=>p.name==='file')
   const meta=parts?.find(p=>p.name==='meta')
   if(!file||!meta||meta.data.length>1024||!['image/jpeg','image/webp','image/png'].includes(file.type||''))fail(422,'Invalid media')
   let data
   try{data=JSON.parse(meta.data.toString())}catch{fail(422,'Invalid media')}
   b={op:'media',project:data?.project,rev:data?.rev,expand:data?.project,compact:true,name:file.filename,src:'data:'+file.type+';base64,'+file.data.toString('base64')}
 }else b=await readBody(e)
 if(!b||typeof b.op!=='string')fail(422,'Invalid operation')
 if(b.op==='logout'){await endSession(e);return {}}
 if(b.op==='login'){
 const ip=peerAddress(e)||'-',tries=attempts.get(ip)
 if(tries?.until>Date.now()&&tries.n>=Number(process.env.LITA_LOGIN_ATTEMPTS||8))fail(429,'Повторите через минуту')
 // Reserve an attempt before asynchronous verification. Concurrent calls share this bucket.
 const bucket=tries?.until>Date.now()?tries:{n:0,until:Date.now()+60000}
 bucket.n++
 attempts.set(ip,bucket)
 if(b.invitation&&(!localLogin()||!b.project||typeof b.login!=='string'||!b.login.includes('@')||b.login===adminLogin()))fail(401,'Invalid invitation')
 if(!b.invitation&&patLogin()&&typeof b.password==='string'&&b.password.startsWith('pat_')){
 const d=(await allProjects()).find((x:any)=>x.id===b.project)
 const a:any=authorize(d,b.password,true)
 if(a.role&&a.user){bucket.n--;await openSession(e,a.user);return {ok:true}}
 }
 if(localLogin()&&typeof b.login==='string'&&b.login!==adminLogin()&&b.login.includes('@')){
   const result=await signIn(await allProjects(),b)
   if(!result)fail(401,'Проверьте пароль')
   bucket.n--
   if(result.mustChangePassword)return {mustChangePassword:true}
   if(result.changed){
     const d=result.changed
     audit(d,auth(d,result.user),'password.set',result.user.id)
     d.ver++
     await persist(d)
   }
   await openSession(e,result.user)
   return {ok:true}
 }
 const admin=process.env.LITA_ADMIN
 if(!localLogin()||b.login!==adminLogin()||typeof b.password!=='string'||/^(svc_|pat_)/.test(b.password)||!admin||admin.length<20||!samePassword(b.password,admin)){
 fail(401,'Проверьте пароль')
 }
 bucket.n--
 await openSession(e,{provider:'local',id:localSubject()})
 return {ok:true}
 }
 const u:any=await current(e)
 if(!u){if(b.op!=='load')fail(401,'Сеанс завершен. Войдите снова.');return {providers:providers(),local:localLogin(),pat:patLogin()}}
 const root=rootUser(u)
 if(b.op==='browse'){
   const d=typeof b.project==='string'?await projectById(b.project):null
   const a=auth(d,u)
   if(!a.role)fail(403,'Access denied')
   try{return browse(d,a.role,b.query)}catch(err){if(err instanceof ZodError)fail(422,'Invalid page');throw err}
 }
 const db=await allProjects(root)
 let out:any={}
 try{
 if(b.op==='removeProject'||b.op==='restoreProject'){
   if(!root)fail(403,'Owner session required')
   const d=db.find((p:any)=>p.id===b.project)
   if(!d)fail(404,'Project not found')
   if(b.confirm!==d.id)fail(422,'Type the exact project ID')
   if(b.rev!==d.ver||!!d.trashedAt!==(b.op==='restoreProject'))fail(409,'Reload the project list')
   if(b.op==='removeProject'){
     d.trashedAt=Date.now()
     d.paused=true
   }else delete d.trashedAt
   d.ver++
   audit(d,{actor:'root',role:'admin'},b.op,d.id)
   await persist(d)
 }else if(b.op==='create'){
 if(root&&db.some((p:any)=>p.id===b.id))fail(409,'Project ID already in use')
 if(!root||typeof b.id!=='string'||!validSlug(b.id)||b.id.length>50||typeof b.name!=='string'||!b.name.trim()||b.name.length>60)fail(422,'Проверьте название и код')
 const d=prepare({...empty(b.id,b.name,domain.parse(b.domain)),known:{},pending:[],providers:providers()})
 audit(d,{actor:'root',role:'admin'},'create',d.id);await persist(d,true);db.push(d)
 }else if(b.op!=='load'){
 const d=db.find((x:any)=>x.id===b.project),a=auth(d,u)
 if(b.op==='storage')fail(403,'Storage is managed by Docker')
 if(b.op==='providers')fail(403,'Authentication is managed by Docker')
 if(!a.role)fail(403,'Доступ запрещен')
 if(b.op==='changePassword'){
   if(b.rev!==d.ver)fail(409,'Reload the project')
   const ip=peerAddress(e)||'-',tries=attempts.get(ip)
   if(tries?.until>Date.now()&&tries.n>=Number(process.env.LITA_LOGIN_ATTEMPTS||8))fail(429,'Try again later')
   attempts.set(ip,{n:tries?.until>Date.now()?tries.n+1:1,until:Date.now()+60000})
   await changeOwnPassword(d,u,b)
   audit(d,a,'password.change',u.id)
   d.ver++
   await persist(d)
   await endSession(e)
   return {ok:true}
 }
 if(['assist','feedRead'].includes(b.op)){
 const preview=await modulePreview(d,b,a.role)
 audit(d,a,b.op,b.source||b.input?.mode);await persist(d)
 return preview
 }
 if(b.op==='export'){const data=await transfer(d,b,a.role);audit(d,a,'export',b.selection?.cat||b.selection?.id||'JSON');await persist(d);return data}
 if(b.rev!==d.ver)fail(409,'Данные изменились. Обновите страницу.')
 out=b.op==='account'?await accountChange(d,b,()=>change(d,b,a.role,a.actor)):b.op==='terminate'?await terminate(d,u,b.id):['media','import'].includes(b.op)?await transfer(d,b,a.role,a.actor):change(d,b,a.role,a.actor)
 audit(d,a,b.submit?"submit":b.op,b.op==='terminate'?out.id:b.id||out.id);d.ver++;syncLive(d);await persist(d)
 if(b.op==='account'&&out.temporaryPassword&&!b.value?.temporaryPassword)await deliverInvitation(d,out,getHeader(e,'accept-language')?.startsWith('ru')||false)
 }
 }catch(err){if((err as any)?.statusCode&&!(err as any).statusMessage)fail((err as any).statusCode,(err as any).message);if(err instanceof ZodError)fail(422,'Проверьте поля формы');throw err}
 const projects=db.filter((d:any)=>auth(d,u).role).map((d:any)=>clean(d,auth(d,u)))
 for(const p of projects)p.sessions=await listSessions(db.find((d:any)=>d.id===p.id),u)
 for(const p of projects){
   const stats=await lastAccess(p.id)
   p.tokenPolicy={days:defaultDays(),permanent:flag('LITA_TOKEN_ALLOW_PERMANENT',true),oauth:flag('LITA_OAUTH_CLIENT_CREDENTIALS')}
   p.keys=p.keys.map((k:any)=>{
     const stat=stats.find((x:any)=>x.credential===k.id)
     return {...k,lastUsed:Number(stat?.last_used)||null,hits:Number(stat?.requests)||0,warning:k.expires!==null&&k.expires<Date.now()+Number(process.env.LITA_TOKEN_WARN_DAYS||7)*86400000}
   })
   if(allowed(p,p.role,'audit'))p.accessEvents=await recentAccess(p.id)
 }
 for(const p of projects)if(allowed(p,p.role,'audit')){p.traffic=await traffic(p.id);if(p.role==='admin')p.usage=await usage(p)}
 const trash=root?db.filter((p:any)=>p.trashedAt).map(({id,name,ver,trashedAt}:any)=>({id,name,rev:ver,trashedAt})):undefined
 return {root,trash,mailEnabled:!!invitationConfig(),delivery:out.delivery,local:localLogin(),personal:u.provider==='email',temporaryPassword:out.temporaryPassword,expiresAt:out.expiresAt,uploaded:b.op==='media'?out.url:undefined,duplicate:out.duplicate,token:out.token,saved:out.saved,skipped:out.skipped,projects:b.compact===true?projects.map((p:any)=>p.id===b.expand?p:overview(p)):projects,mediaMax:Number(process.env.LITA_MEDIA_MAX_SIZE_MB||1),providers:providers(),hooks:projects.some((d:any)=>allowed(d,d.role,'hooks'))?endpoints():[],user:root?(process.env.LITA_ADMIN_NAME||'Администратор'):projects[0]?.members.find((m:any)=>m.id===projects[0]?.actor)?.name||(u.provider==='pat'?'Токен отозван':u.provider+' · '+u.id)}
})
