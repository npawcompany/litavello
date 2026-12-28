import {memberRole} from '../../shared/people'
import {oidcPolicy} from '../../deploy/security'
import {lifecycleOps,moveStory,purgeTrash,shelfIndex} from '../../shared/lifecycle'
import {articleTitle, slugLimit, shortLabel as cat} from '../../shared/validation.mjs'
import {issueOptions} from '../../deploy/security'
import {documentOf,validateDocument,richHTML} from '../../shared/document.mjs'
import {checkArticle} from '../../shared/limits.mjs'
import {nextTime} from '../../extensions/graph'
import {enabled} from '../../extensions/registry'
import {pollFeeds,runSteps} from './modules'
import {validate,apply,providerList,adminLogin,localLogin,patLogin} from '../../deploy/config'
import {sessionRedis,sessionKey,redisList} from './redisSessions'
import {capabilities} from './modules'
import {extensionChange} from '../../extensions/operations'
import {routes,fits,routeTime} from '../../shared/channels'
import {connected,deliver} from './syndication'
import {contentShape,normalize,renderBlocks} from '../../shared/content'
import {record,workflow,actions04,saveRevision} from '../../shared/workflow'
import * as repository from '../database/repository.mjs'
import {createError} from 'h3'
import {createHash,createHmac,randomBytes,scryptSync} from 'node:crypto'
import sanitize from 'sanitize-html'
import {empty,live,feed,validSlug,plain} from '../../shared/model'
import {z} from 'zod'
export async function shutdownWorker(){sessionRedis()?.disconnect();await repository.close()}

let ready:Promise<void>|undefined
export const startup=()=>ready??=init()
async function init(){
 const projects=process.env.LITA_PROJECTS||process.env.LITA_VALIDATE==='1'?validate():[]
 await sessionRedis()?.ping()
 await repository.connect()
 for(const p of projects){
 for(let i=0;i<4;i++){
 const row=await repository.getProject(p.id)
 const existing=row?readStored(row.data):undefined
 if(existing?.trashedAt)break
 const d=apply(p,existing)
 if(!d)break
 try{await persist(d,!row);break}catch(err:any){if(err.statusCode!==409||i===3)throw err}
 }
 }
}
export function fail(statusCode:number,message:string):never{throw createError({statusCode,message})}
export async function projectById(id:string,fast=false){
 await (ready??=init())
 const row=await repository.getProject(id,fast)
 return row ? prepare(readStored(row.data)) : undefined
}
export async function allProjects(includeTrash=false){
 await (ready??=init())
 const rows=await repository.projectRows()
 return rows.map((r:any)=>readStored(r.data)).filter((p:any)=>includeTrash||!p.trashedAt).map(prepare)
}
// Documents are authoritative on disk. Hydrate legacy projections for existing consumers.
function stories(d:any,visit:(p:any)=>void){
 for(const p of [...(d.posts||[]),...(d.shelved||[])]){visit(p);if(p.published)visit(p.published)}
 for(const list of Object.values(d.versions||{}) as any[])for(const v of list)visit(v.data)
}
function readStored(data:string){
 const d=JSON.parse(data)
 stories(d,p=>{
   if(!p?.document)return
   p.blocks=p.document.mode==='blocks'?p.document.content:[]
   p.body=p.document.mode==='blocks'?renderBlocks(p.blocks):richHTML(p.document)
 })
 return d
}
function encodeStored(d:any,next:number){
 const copy=JSON.parse(JSON.stringify({...d,rev:next}))
 stories(copy,p=>{
   if(!p)return
   if(!p.document&&!p.blocks?.length)return // legacy rich stories migrate on edit
   const doc=documentOf(p)
   if(doc.mode==='rich'&&richHTML(doc)!==p.body){delete p.document;return}
   p.document=doc
   delete p.body
   delete p.blocks
 })
 delete copy.passwordRecords
 delete copy.keys
 return JSON.stringify(copy)
}
export async function persist(d:any,create=false){
 const {id,rev}=d, next=rev+1
 const data=encodeStored(d,next)
 const changed=await repository.writeProject(id,rev,next,data,create,d.keys||[],d.passwordRecords)
 if(!changed)fail(409,'Проект изменился. Обновите страницу и повторите действие.')
 d.rev=next
}
export const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
export const newSecret=()=>randomBytes(32).toString('hex')
import {providerNames,permissions,allowed,control,controlOps,requireRight,prepare,matches,events,newId} from '../../shared/policy'
export const providers=providerList
export const endpoints=()=> (process.env.WEBHOOK_URLS||'').split(',').map(s=>s.trim()).filter(s=>/^https:\/\//.test(s))
// Deployment credentials are immutable for this process. Derive the local session
// identity once, never once per request. Rotating either Docker secret invalidates it.
let adminSubject:string|undefined
export function localSubject(){
 if(adminSubject)return adminSubject
 const password=process.env.LITA_ADMIN, appSecret=process.env.NUXT_APP_SECRET
 if(!password||!appSecret)throw Error('Missing local session settings')
 const salt=createHmac('sha256',appSecret).update('litavello:local:v2:'+adminLogin()).digest()
 adminSubject=scryptSync(password,salt,32,{N:131072,r:8,p:1,maxmem:192*1024*1024}).toString('hex')
 return adminSubject
}
export const rootUser=(u:any)=>!!u&&(u.provider==='local'
 ? localLogin()&&!!process.env.LITA_ADMIN&&u.id===localSubject()
 : !!process.env.LITA_ROOT_SUB&&providers().includes(u.provider)&&u.provider===process.env.LITA_ROOT_PROVIDER&&u.id===process.env.LITA_ROOT_SUB)
export const emptyAccess={role:'',actor:''}
function tokenOwnerEnabled(d:any,m:any){
 if(!m.active||m.federated)return false
 if(m.provider==='email')return localLogin()&&d.passwordRecords?.[m.id]?.until===null
 return m.provider==='token'||d.providers.includes(m.provider)
}
export function auth(d:any,u:any):any{
 if(!u||!d||d.trashedAt||u.sid&&d.blocked[u.sid])return emptyAccess
 if(rootUser(u))return {role:'admin',actor:'root'}
 if(u.provider==='email'){
   const m=d.id===u.project&&localLogin()&&d.members.find((m:any)=>m.provider==='email'&&m.active&&m.id===u.id)
   return m&&u.version&&d.passwordRecords?.[m.id]?.until===null&&d.passwordRecords[m.id].version===u.version?{role:memberRole(m),actor:m.id}:emptyAccess
 }
 if(u.provider==='pat'){
 if(u.project!==d.id)return emptyAccess
 const k=d.keys.find((x:any)=>x.id===u.id)
 if(!k||k.scopes||k.networks?.length||k.rateLimit||k.expires!==null&&!(k.expires>Date.now()))return emptyAccess
 if(k.owner==='root')return {role:'admin',actor:'root'}
 const m=d.members.find((x:any)=>x.id===k.owner&&tokenOwnerEnabled(d,x))
 return m?{role:memberRole(m),actor:m.id}:emptyAccess
 }
 if(!providers().includes(u.provider)||!d.providers.includes(u.provider))return emptyAccess
 const m=d.members.find((m:any)=>m.active&&m.provider===u.provider&&m.sub===u.id)
 if(m?.federated){
  const policy=oidcPolicy()
  if(!policy||u.grants?.[d.id]!==m.federated||u.policy!==digest(JSON.stringify(policy))||
    u.expires<=Date.now())return emptyAccess
 }
 return m?{role:memberRole(m),actor:m.id}:emptyAccess
}
export function authorize(d:any,token:string,consoleOnly=false){
 if(!d||d.trashedAt||!token)return emptyAccess
 const hash=digest(token)
 const k=d.keys.find((k:any)=>k.hash===hash)
 return accessForKey(d,k,consoleOnly)
}
export function accessForKey(d:any,k:any,consoleOnly=false){
 if(!d||d.trashedAt||!k||consoleOnly&&(k.scopes||k.networks?.length||k.rateLimit))return emptyAccess
 if(k.owner==='legacy')return consoleOnly?emptyAccess:{role:k.scope==='write'?'editor':'reader',actor:'legacy'}
 if(k.expires!==null&&!(k.expires>Date.now()))return emptyAccess
 const service=d.services.find((s:any)=>s.id===k.owner)
 if(service)return !consoleOnly&&service.active&&(service.expires==null||service.expires>Date.now())?{role:service.role,actor:service.id}:emptyAccess
 const user={provider:'pat',id:k.id,project:d.id}
 if(consoleOnly)return {...auth(d,user),user}
 if(k.owner==='root')return {role:'admin',actor:'root'}
 const person=d.members.find((m:any)=>m.id===k.owner&&tokenOwnerEnabled(d,m))
 return person?{role:memberRole(person),actor:person.id}:emptyAccess
}
function accountSummary(d:any,m:any){
 if(m.provider!=='email')return m
 const record=d.passwordRecords?.[m.id]
 const loginStatus=!m.active||!localLogin()?'disabled':!record?'reset_required':
   record.until===null?'active':record.until>Date.now()?'invited':'expired'
 return {...m,loginStatus}
}
export function clean(d:any,a:any){
 const {role,actor}=a,admin=role==='admin',can=(k:string)=>allowed(d,role,k)
 const {avatars,passwordRecords,versions,blocked,owner,known,pending,secret,keys,hook,providers,members,logs,hooks,services,audit,files,posts,shelved,...safe}=d
 const visible=can('drafts')&&can('delete')
 const history=can('history')?{...versions}:{}
 for(const p of shelved||[])delete history[p.id]
 return {...safe,avatar:avatars?.[actor]||'',shelf:visible?shelfIndex(d):[],metrics:can('audit')?d.metrics:[],polls:can('drafts')?d.polls:{},importedLinks:can('write')?d.importedLinks:[],capabilities:can('write')?capabilities(d.id):{},flows:can('hooks')?d.flows:[],connected:connected(d.id),owner:actor==='root'?owner:undefined,versions:history,pending:can('queue')?pending.map((j:any)=>({item:{id:j.item.id,event:j.item.event,at:j.item.at},rule:j.rule,tries:j.tries,next:j.next,failed:j.failed,name:[...hooks,...routes(d)].find((h:any)=>h.id===j.rule)?.name})):[],rev:d.ver,media:can("drafts")?d.media:[],role,actor,posts:can('drafts')?posts:live(d),keys:keys.filter((k:any)=>admin||k.owner===actor).map(({hash,...k}:any)=>k),providers:admin?providers:[],members:admin||can('users')?members.map((m:any)=>accountSummary(d,m)):members.filter((m:any)=>m.id===actor),services:admin?services:[],hooks:can('hooks')?hooks.map(({secret,...h}:any)=>h):[],logs:can('hooks')?logs:[],audit:can("audit")?audit:[],files:!can("drafts")?[]:files.map(({key,hash,...f}:any)=>f)}
}
export const audit=record
export const domain=z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/)
const txt=z.string().trim().max(400)
const img=z.string().max(1500000).refine(v=>!v||/^\/api\/v1\/[a-z0-9-]+\/media\/[a-z0-9-]+$/.test(v)||/^https:\/\/[^\s]+$/.test(v)||/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(v))
export function parsePost(b:any,id:number){
 const doc=b.document!==undefined?validateDocument(b.document):null
 if(doc)b={...b,body:doc.mode==='rich'?richHTML(doc):'',blocks:doc.mode==='blocks'?doc.content:[]}

 const p=z.object({...contentShape,author:txt.default(''),tags:z.array(cat).max(32).default([]),title:articleTitle,slug:z.string().trim().max(slugLimit).refine(validSlug),body:z.string().max(400000).default(''),img:img.default(''),alt:txt.default(''),meta:txt.default(''),desc:txt.default(''),og:txt.default(''),scheduled:z.boolean().default(false),noindex:z.boolean().default(false),cat,state:z.union([z.literal(1),z.literal(2)]),when:z.string().datetime({offset:true})}).parse(b)
 checkArticle(p)
 if(p.blocks.length)p.body=renderBlocks(p.blocks,true)
 p.body=sanitize(p.body,{allowedTags:['p','br','strong','em','h1','h2','h3','blockquote','ul','ol','li','code','pre','a','s','u','hr','img','table','thead','tbody','tfoot','tr','th','td','mark','h4','h5','h6'],allowedAttributes:{ol:['start'],a:['href','title'],img:['src','alt','title'],th:['colspan','rowspan'],td:['colspan','rowspan'],'*':['style']},allowedStyles:{'*':{'text-align':[/^(left|right|center|justify)$/]}},allowProtocolRelative:false,allowedSchemes:['https','http','mailto'],allowedSchemesByTag:{img:['https']}})
 checkArticle(p)
 if(!p.blocks.length){
  const markup=p.body.match(/<[a-z][^<>]*>/gi)||[]
  if(markup.length>6000)fail(422,'Too many formatted text fragments')
 }
 if(p.state===1&&!plain(p.body))fail(422,'Добавьте текст')
 const document=doc??validateDocument(documentOf(p))
 if(document.mode==='blocks')p.blocks=document.content
 else p.body=richHTML(document)
 checkArticle(p)
 return {...p,document,id,time:Date.now(),when:new Date(p.when).toISOString()}
}
export function change(d:any,b:any,role:string,actor='root'){
 if(b.op==='issue'&&!localLogin()&&d.members.some((m:any)=>m.id===(b.owner||actor)&&m.provider==='email'))fail(403,'Local login is disabled')
 if(b.op==='providers')fail(403,'Authentication is managed by Docker')
 prepare(d)
 const can=(k:string)=>requireRight(d,role,k)
 if(['package','module','feedImport','plan'].includes(b.op)){
 const result=extensionChange(d,b,role,actor)
 if(b.op==='feedImport')for(const p of d.posts.slice(0,result.saved))enqueue(d,'draft.saved',{id:p.id,slug:p.slug},p)
 return result
 }
 if(lifecycleOps.includes(b.op))return moveStory(d,b,role,actor)
 if(actions04.includes(b.op)){
 const result=workflow(d,b,role,actor)
 if(['release','rollback','submit'].includes(b.op))normalize(d,{type:'article',fields:{},blocks:[],...d.posts.find((p:any)=>p.id===Number(b.id))})
 return result
 }
 if(b.op==='rotateToken'){
   const k=d.keys.find((x:any)=>x.id===b.id)
   if(!k||k.owner==='legacy'||k.id.startsWith('cfg-')||k.managed||k.retired||k.expires!==null&&k.expires<=Date.now())fail(422,'Cannot rotate this key')
   const result=change(d,{op:'issue',name:k.name,owner:k.owner,days:k.expires===null?null:Math.max(1,Math.round((k.expires-k.created)/86400000)),clientOnly:k.clientOnly,scopes:k.scopes,networks:k.networks,rateLimit:k.rateLimit},role,actor)
   k.retired=true
   k.expires=Math.min(k.expires??Infinity,Date.now()+Number(process.env.LITA_ROTATION_GRACE_SECONDS??3600)*1000)
   return result
 }
 if(b.op==='issue'){
   b=issueOptions(b)
   if(b.clientOnly&&!d.services.some((s:any)=>s.id===b.owner))fail(422,'Service account required')
 }
 if(controlOps.includes(b.op)){
 const result=control(d,b,role,actor,{token:(prefix:string)=>prefix+'_'+newSecret(),hash:digest,urls:endpoints(),...capabilities(d.id),channels:connected(d.id),s3:!!process.env.S3_BUCKET,dispatch:(op:string,id:string)=>{
 if(op==='simulate'){
 if(!d.hooks.some((h:any)=>h.id===id&&h.active))fail(422,'Включите правило')
 enqueue(d,'test',{},null,id)
 }else{
 const l=d.logs.find((l:any)=>l.id===id)
 if(!l?.item||!d.hooks.some((h:any)=>h.active&&h.id===l.rule&&h.url===l.destination))fail(422,'Правило недоступно')
 enqueue(d,l.item.event,l.item.data,null,l.rule)
 }
 return {}
 }})
 if(b.op==='account'||b.op==='profile')enqueue(d,'user.changed',{id:b.id||result.id||actor})
 return result
 }
 switch(b.op){
 case 'save':{
 can('write')
 const old=d.posts.find((p:any)=>p.id===Number(b.id))
 if(b.id&&!old)fail(404,'Статья не найдена')
 const id=old?.id||Math.max(Date.now(),...d.posts.concat(d.shelved||[]).map((p:any)=>p.id+1))
 const p=normalize(d,parsePost(b.post,id))
 checkArticle(p)
 if(p.state===1){can('publish');if(d.requireReview)fail(409,'Сначала согласуйте черновик')}
 if(!d.cats.includes(p.cat))fail(422,'Выберите рубрику проекта')
 if(d.posts.some((x:any)=>x.id!==id&&p.slug===x.slug))fail(409,'Адрес уже занят')
 saveRevision(d,p,old,actor);d.posts=[p,...d.posts.filter((x:any)=>x.id!==id)]
 if(b.submit)workflow(d,{op:'submit',id},role,actor)
 if(p.state===2)enqueue(d,'draft.saved',{id,slug:p.slug},p)
 return {id}}
 case 'cats':{
 can('cats')
 const cats=z.array(cat).min(1).parse(b.cats)
 if(d.posts.concat(d.shelved||[]).some((p:any)=>!cats.includes(p.cat)||p.published&&!cats.includes(p.published.cat)))fail(409,'Рубрика используется')
 d.cats=[...new Set(cats)];break}
 case 'settings':{
 can('manage')
 Object.assign(d,z.object({name:cat,domain,path:z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/),author:cat}).parse(b.cfg));break}
 case 'revoke':can('manage');d.keys=d.keys.filter((k:any)=>k.id!==b.id);break
 default:fail(400,'Неизвестное действие')
 }
 return {}
}
export function enqueue(d:any,event:string,data:any,p?:any,only?:string,flowId?:string){
 const rules=d.hooks.filter((h:any)=>only?h.id===only&&h.active:matches(h,event,p))
 if(!only&&p&&!d.disabled.includes('flows')&&!d.uninstalled.includes('flows'))rules.push(...routes(d).filter((r:any)=>(!flowId||r.id.startsWith(flowId+':'))&&r.active&&r.event===event&&fits(r,p)))
 for(const h of rules.length?rules:[null]){
 const item={id:newId(),event,project:d.id,at:new Date().toISOString(),data}
 d.logs=[{id:item.id,at:item.at,event,rule:h?.id,ruleName:h?.name,destination:h?.url,item,status:h?'В очереди':'Без отправки'},...d.logs].slice(0,100)
 if(h){
 const wait=h.graph?routeTime(h,p):0
 d.pending.push({item,rule:h.id,url:h.url,tries:0,next:wait?Date.now()+wait*60000:0})
 }
 }
}
export function syncLive(d:any){
 let changed=false
 const visible=live(d), now:any={}
 for(const p of visible){
 const previous=d.known[p.id],url=feed(d,p).url
 now[p.id]={id:p.id,slug:p.slug,time:p.time,url,author:p.author||d.author,cat:p.cat,tags:p.tags||[],noindex:p.noindex||false}
 if(JSON.stringify(previous)!==JSON.stringify(now[p.id])){
 changed=true;enqueue(d,previous?'post.updated':'post.published',{...now[p.id],previousUrl:previous?.url},p)
 }
 }
 for(const old of Object.values(d.known) as any[])if(!now[old.id]){changed=true;enqueue(d,'post.unpublished',old,old)}
 d.known=now;return changed
}
let busy=false
export async function worker(){
 if(busy)return
 busy=true
 try{
 let failed=false
 for(const d of await allProjects()){
 try{
 let dirty=syncLive(d)
 if(purgeTrash(d))dirty=true
 if(!d.paused&&enabled(d,'feeds')&&await pollFeeds(d))dirty=true
 if(!d.paused&&enabled(d,'flows')){
 for(const f of d.flows.filter((x:any)=>x.active&&x.event==='cron')){
 const pattern=f.graph.nodes.find((n:any)=>n.kind==='start').schedule
 if(!f.nextRun||f.lastPattern!==pattern){f.nextRun=nextTime(pattern);f.lastPattern=pattern;dirty=true}
 if(f.nextRun<=Date.now()){
 const p=live(d)[0]
 if(p)enqueue(d,'cron',{id:p.id,time:p.time,slug:p.slug},p,undefined,f.id)
 f.nextRun=nextTime(pattern);dirty=true
 }
 }
 }
 if(dirty){await persist(d);continue}
 const job=!d.paused&&d.pending.find((x:any)=>!x.failed&&!(x.leaseUntil>Date.now())&&x.next<=Date.now()&&!((d.disabled.includes('flows')||d.uninstalled.includes('flows'))&&x.rule?.includes(':')))
 if(!job)continue
 // Claim before any external effect. Only one worker can advance the revision.
 job.lease=newId()
 job.leaseUntil=Date.now()+600000
 await persist(d)
 const h=[...d.hooks,...routes(d)].find((x:any)=>x.id===(job.rule||'legacy'))
 let ok=false,code='Сеть недоступна'
 if(h?.active&&h.event&&h.url===job.url&&(job.url==='http'||job.url==='log'||connected(d.id).includes(job.url))){
 const p=live(d).find((p:any)=>p.id===job.item.data.id&&p.time===job.item.data.time)
 if(!p||!fits(h,p)){ok=true;code='Пропущено · материал изменен'}
 else try{
 const payload=await runSteps(d,h,p,job)
 if(job.url==='log'||job.url==='http'){
 ok=true;code=job.url==='http'?'HTTP OK':'Log'
 const entry=d.logs.find((x:any)=>x.id===job.item.id)
 if(entry&&payload)entry.output=JSON.stringify(payload).slice(0,3000)
 }else{ok=await deliver(d,job,p,payload);code=ok?'Доставлено':'Отказ канала'}
 }catch{}
 }else if(h?.active&&job.url===h.url&&endpoints().includes(job.url)){
 const body=JSON.stringify(job.item),ts=String(Date.now())
 const sig=createHmac('sha256',h.secret).update(ts+'.'+body).digest('hex')
 try{const r=await fetch(job.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(h.timeout*1000),headers:{'content-type':'application/json','x-litavello-signature':sig,'x-litavello-timestamp':ts,'x-litavello-id':job.item.id,'idempotency-key':job.item.id},body});ok=r.ok;code='HTTP '+r.status;await r.body?.cancel()}catch{}
 }else code='Адрес отключен'
 // An editor may have saved while the receiver was responding.
 // Retry only the acknowledgement, never the HTTP call.
 for(let attempt=0;;attempt++){
 const fresh=await projectById(d.id)
 if(!fresh||fresh.trashedAt)break
 const pending=fresh.pending.find((x:any)=>x.item.id===job.item.id&&x.lease===job.lease)
 if(!pending)break
 delete pending.lease
 delete pending.leaseUntil
 pending.tries++
 pending.next=Date.now()+(h?.delay||10)*1000*2**(pending.tries-1)
 const log=fresh.logs.find((l:any)=>l.id===job.item.id)
 const done=ok||!h||pending.tries>=h.tries
 if(log){
 const output=d.logs.find((l:any)=>l.id===job.item.id)?.output
 if(output)log.output=output
 Object.assign(log,{status:code+' · '+pending.tries,next:done?null:pending.next,done,success:ok})
 }
 record(fresh,{actor:'worker',role:'system'},'delivery',job.item.event+' · '+code+' · '+job.item.id,'Worker')
 if(done&&!ok)pending.failed=true
 if(ok)fresh.pending=fresh.pending.filter((x:any)=>x!==pending)
 try{await persist(fresh);break}catch(err:any){if(err.statusCode!==409||attempt>=5)throw err}
 }
 }catch(err:any){if(err.statusCode!==409)failed=true}
 }
 if(failed)throw Error('Queue update deferred')
 }finally{busy=false}
}

async function sessions(){
 await (ready??=init())
 const now=Date.now()
 const redis=sessionRedis();if(redis)return redisList(redis)
 const rows=await repository.activeSessions(now)
 return rows.map((row:any)=>JSON.parse(row.data))
}
async function forget(sid:string){
 const redis=sessionRedis();if(redis){if(sid)await redis.del(sessionKey(sid));return}
 const now=Date.now()
 await repository.deleteSession(sid,now)
}
export async function current(e:any){
 const sid=(await getUserSession(e) as any).sid
 if(!sid)return null
 const redis=sessionRedis()
 await startup()
 const raw=redis?await redis.get(sessionKey(sid)):(await repository.sessionById(sid))?.data
 const u=raw?JSON.parse(raw):null
 if(!u||u.expires<=Date.now())return null
 if(u.provider==='local')return rootUser(u)?u:null
 if(u.provider==='email')return auth(await projectById(u.project),u).role?u:null
 if(u.provider==='pat')return patLogin()?u:null
 if(u.provider==='oidc'&&u.policy!==(oidcPolicy()?digest(JSON.stringify(oidcPolicy())):undefined))return null
 return providers().includes(u.provider)?u:null
}
export function syncGroups(d:any,u:any,groups:string[]){
 const policy=oidcPolicy()
 if(!policy||u.provider!=='oidc'||!d.providers.includes('oidc')||rootUser(u))return false
 const member=d.members.find((x:any)=>x.provider==='oidc'&&x.sub===u.id)
 // Locally managed identities and explicit administrator suspensions take precedence.
 if(member&&(!member.federated||member.suspended))return false
 const rule=policy.rules.find(r=>r.project===d.id&&groups.includes(r.group))
 if(!rule&&!member)return false
 const m=member||{id:newId(),provider:'oidc',sub:u.id,name:'OIDC '+digest(u.id).slice(0,10),email:'',position:'',department:'',note:''}
 const changed=!member||!!rule&&m.role!==rule.role||m.active!==!!rule
 m.active=!!rule
 if(rule)m.role=rule.role
 if(changed)m.federated=newId()
 if(rule)(u.grants??=Object.create(null))[d.id]=m.federated
 if(!member)d.members.push(m)
 if(changed){
  d.keys=d.keys.filter((k:any)=>k.owner!==m.id)
  record(d,{actor:m.id,role:'oidc'},rule?'sso.grant':'sso.revoke',m.id,'OIDC')
  d.ver++
 }
 return true
}
export async function persistLogin(db:any[],u:any,groups:string[]){
 const writes=[]
 for(const d of db){
   const synced=syncGroups(d,u,groups)
   const a=auth(d,u)
   if(a.role)audit(d,a,'login',u.provider)
   if(!synced&&!a.role)continue
   const next=d.rev+1
   writes.push({id:d.id,rev:d.rev,next,data:encodeStored(d,next),keys:d.keys||[],passwords:d.passwordRecords})
 }
 if(writes.length&&!await repository.writeProjects(writes))fail(409,'Concurrent project update. Sign in again.')
}
export async function openSession(e:any,user:any){
 const policy=user.provider==='oidc'?oidcPolicy():null
 const groups=user.groups
 if(policy&&!Array.isArray(groups))fail(403,'Verified groups required')
 const db=await allProjects(),sid=newId(),ttl=Math.min(Number(process.env.LITA_SESSION_TTL||604800),policy?.ttl??Infinity),expires=Date.now()+ttl*1000
 const u={...user,sid,expires,created:Date.now(),device:(getHeader(e,'user-agent')||'').slice(0,180)}
 if(policy){
   delete u.groups
   u.grants=Object.create(null)
   u.policy=digest(JSON.stringify(policy))
   await persistLogin(db,u,groups)
 }
 if(u.provider==='email'){
   const d=db.find((p:any)=>p.id===u.project),a=auth(d,u)
   if(!a.role)fail(401,'Проверьте пароль')
   audit(d,a,'login',u.provider)
   await persist(d)
 }
 const data=JSON.stringify(u)
 await forget((await getUserSession(e) as any).sid||'')
 const redis=sessionRedis()
 if(redis)await redis.set(sessionKey(sid),data,"EX",ttl)
 else await repository.insertSession(sid,expires,data)
 await replaceUserSession(e,{sid} as any,{maxAge:ttl})
 if(u.provider==='email'||policy)return
 for(const d of db){
 const a=auth(d,u)
 if(a.role){audit(d,a,'login',u.provider);await persist(d)}
 }
}
export async function endSession(e:any){
 const u=await current(e)
 await clearUserSession(e)
 if(!u)return
 await forget(u.sid)
 for(const d of await allProjects()){
 const a=auth(d,u)
 if(a.role){audit(d,a,'logout',u.provider);await persist(d)}
 }
}
export async function listSessions(d:any,u:any){
 const a=auth(d,u),team=allowed(d,a.role,'sessions')
 return (await sessions()).flatMap((v:any)=>{
 const other=auth(d,v)
 if(!other.role||other.actor!==a.actor&&(!team||other.role==='admin'&&a.role!=='admin'))return []
 return [{id:digest(v.sid),actor:other.actor,name:d.members.find((m:any)=>m.id===other.actor)?.name||d.owner.name,device:v.device,current:v.sid===u.sid,provider:v.provider,created:v.created,expires:v.expires}]
 })
}
export async function terminate(d:any,u:any,id:string){
 const target=(await listSessions(d,u)).find((s:any)=>s.id===id)
 if(!target||target.current)fail(403,'Недоступная сессия')
 const found=(await sessions()).find((s:any)=>digest(s.sid)===id)
 if(!found)fail(404,'Сессия закрыта')
 if(target.actor===auth(d,u).actor)await forget(found.sid)
 else{
 if(rootUser(found))fail(403,'Только владелец может закрывать свои сеансы')
 d.blocked[found.sid]=found.expires
 for(const k in d.blocked)if(d.blocked[k]<=Date.now())delete d.blocked[k]
 }
 return {id:target.actor}
}

export async function countApi(project:string){
 const day=new Date().toISOString().slice(0,10)
 await repository.increment(project,day)
}
export async function traffic(project:string){
 const start=new Date(Date.now()-6*86400000).toISOString().slice(0,10)
 const rows=await repository.trafficRows(project,start)
 return Array.from({length:7},(_,i)=>{
 const day=new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10)
 return {day,hits:rows.find((r:any)=>r.day===day)?.hits||0}
 })
}

export async function usage(d:any){
 return Promise.all(d.services.map(async (s:any)=>({id:s.id,name:s.name,days:await traffic(d.id+':'+s.id),writes:await traffic(d.id+':'+s.id+':write')})))
}
