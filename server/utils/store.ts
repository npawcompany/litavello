import {nextTime} from '../../extensions/graph'
import {enabled} from '../../extensions/registry'
import {pollFeeds,runSteps} from './modules'
import {validate,apply,providerList} from '../../deploy/config'
import {sessionRedis,sessionKey,redisList} from './redisSessions'
import {capabilities} from './modules'
import {extensionChange} from '../../extensions/operations'
import {routes,fits,routeTime} from '../../shared/channels'
import {connected,deliver} from './syndication'
import {contentShape,normalize,renderBlocks} from '../../shared/content'
import {record,workflow,actions04,saveRevision} from '../../shared/workflow'
import {DatabaseSync} from 'node:sqlite'
import postgres from 'postgres'
import {createHash,createHmac,randomBytes} from 'node:crypto'
import sanitize from 'sanitize-html'
import {empty,live,feed,validSlug,plain} from '../../shared/model'
import {z} from 'zod'
import {mkdirSync} from 'node:fs'

let sql:any, lite:any, ready:Promise<void>|undefined
export const startup=()=>ready??=init()
async function init(){
 const projects=process.env.LITA_PROJECTS||process.env.LITA_VALIDATE==='1'?validate():[]
 await sessionRedis()?.ping()
 const counters='CREATE TABLE IF NOT EXISTS litavello_traffic (project text, day text, hits integer not null, primary key(project,day))'
 const schema='CREATE TABLE IF NOT EXISTS litavello_sessions (sid text primary key, expires bigint, data text)'
 if(process.env.DATABASE_URL){
   sql=postgres(process.env.DATABASE_URL,{max:Number(process.env.LITA_DB_POOL||5)})
   await sql.unsafe(counters);await sql.unsafe(schema);await sql.unsafe('CREATE TABLE IF NOT EXISTS litavello(id text primary key, rev integer, data text)')
 }else{
   mkdirSync('.data',{recursive:true})
   lite=new DatabaseSync('.data/news.db')
   lite.exec('PRAGMA busy_timeout=5000');lite.exec(counters);lite.exec(schema);lite.exec(' CREATE TABLE IF NOT EXISTS litavello(id text primary key, rev integer, data text)')
 }
 for(const p of projects){
 for(let i=0;i<4;i++){
 const row=sql?(await sql`select data from litavello where id=${p.id}`)[0]:lite.prepare('select data from litavello where id=?').get(p.id)
 const d=apply(p,row?JSON.parse(row.data):undefined)
 if(!d)break
 try{await persist(d,!row);break}catch(err:any){if(err.statusCode!==409||i===3)throw err}
 }
 }
}
export function fail(statusCode:number,message:string):never{throw createError({statusCode,message})}
export async function allProjects(){
 await (ready??=init())
 const rows=sql?await sql`select data from litavello order by id`:lite.prepare('select data from litavello order by id').all()
 return rows.map((r:any)=>prepare(JSON.parse(r.data)))
}
export async function persist(d:any,create=false){
 const {id,rev}=d, next=rev+1
 const data=JSON.stringify({...d,rev:next})
 const changed=sql?(create?await sql`insert into litavello values(${id},${next},${data}) on conflict do nothing`:await sql`update litavello set data=${data},rev=${next} where id=${id} and rev=${rev}`).count:
 (create?lite.prepare('insert or ignore into litavello values(?,?,?)').run(id,next,data):lite.prepare('update litavello set data=?,rev=? where id=? and rev=?').run(data,next,id,rev)).changes
 if(!changed)fail(409,'Проект изменился. Обновите страницу и повторите действие.')
 d.rev=next
}
export const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
export const newSecret=()=>randomBytes(32).toString('hex')
import {providerNames,permissions,allowed,control,controlOps,requireRight,prepare,matches,events,newId} from '../../shared/policy'
export const providers=providerList
export const endpoints=()=> (process.env.WEBHOOK_URLS||'').split(',').map(s=>s.trim()).filter(s=>/^https:\/\//.test(s))
export const rootUser=(u:any)=>u?.provider==='local'&&!!process.env.LITA_ADMIN&&u.id===digest(process.env.LITA_ADMIN)
export const emptyAccess={role:'',actor:''}
export function auth(d:any,u:any):any{
 if(!u||!d||u.sid&&d.blocked[u.sid])return emptyAccess
 if(rootUser(u))return {role:'admin',actor:'root'}
 if(u.provider==='pat'){
 if(u.project!==d.id)return emptyAccess
 const k=d.keys.find((x:any)=>x.id===u.id)
 if(!k||k.expires!==null&&!(k.expires>Date.now()))return emptyAccess
 if(k.owner==='root')return {role:'admin',actor:'root'}
 const m=d.members.find((x:any)=>x.id===k.owner&&x.active&&(x.provider==='token'||d.providers.includes(x.provider)))
 return m?{role:m.role,actor:m.id}:emptyAccess
 }
 if(!providers().includes(u.provider)||!d.providers.includes(u.provider))return emptyAccess
 const m=d.members.find((m:any)=>m.active&&m.provider===u.provider&&m.sub===u.id)
 return m?{role:m.role,actor:m.id}:emptyAccess
}
export function authorize(d:any,token:string,consoleOnly=false){
 if(!d||!token)return emptyAccess
 const k=d.keys.find((k:any)=>k.hash===digest(token))
 if(!k)return emptyAccess
 if(k.owner==='legacy')return consoleOnly?emptyAccess:{role:k.scope==='write'?'editor':'reader',actor:'legacy'}
 if(k.expires!==null&&!(k.expires>Date.now()))return emptyAccess
 const service=d.services.find((s:any)=>s.id===k.owner)
 if(service)return !consoleOnly&&service.active&&(service.expires==null||service.expires>Date.now())?{role:service.role,actor:service.id}:emptyAccess
 const user={provider:'pat',id:k.id,project:d.id}
 return {...auth(d,user),user}
}
export function clean(d:any,a:any){
 const {role,actor}=a,admin=role==='admin',can=(k:string)=>allowed(d,role,k)
 const {versions,blocked,owner,known,pending,secret,keys,hook,providers,members,logs,hooks,services,audit,files,posts,...safe}=d
 return {...safe,metrics:can('audit')?d.metrics:[],polls:can('drafts')?d.polls:{},importedLinks:can('write')?d.importedLinks:[],capabilities:can('write')?capabilities(d.id):{},flows:can('hooks')?d.flows:[],connected:connected(d.id),owner:actor==='root'?owner:undefined,versions:can('history')?versions:{},pending:can('queue')?pending.map((j:any)=>({item:{id:j.item.id,event:j.item.event,at:j.item.at},rule:j.rule,tries:j.tries,next:j.next,failed:j.failed,name:[...hooks,...routes(d)].find((h:any)=>h.id===j.rule)?.name})):[],rev:d.ver,media:can("drafts")?d.media:[],role,actor,posts:can('drafts')?posts:live(d),keys:keys.filter((k:any)=>admin||k.owner===actor).map(({hash,...k}:any)=>k),providers:admin?providers:[],members:admin||can('users')?members:members.filter((m:any)=>m.id===actor),services:admin?services:[],hooks:can('hooks')?hooks.map(({secret,...h}:any)=>h):[],logs:can('hooks')?logs:[],audit:can("audit")?audit:[],files:!can("drafts")?[]:files.map(({key,hash,...f}:any)=>f)}
}
export const audit=record
export const domain=z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/)
const txt=z.string().trim().max(400)
const img=z.string().max(1500000).refine(v=>!v||/^\/api\/v1\/[a-z0-9-]+\/media\/[a-z0-9-]+$/.test(v)||/^https:\/\/[^\s]+$/.test(v)||/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(v))
const cat=z.string().trim().min(1).max(60)
export function parsePost(b:any,id:number){
 const p=z.object({...contentShape,author:txt.default(''),tags:z.array(cat).max(32).default([]),title:txt.min(1),slug:txt.refine(validSlug),body:z.string().max(400000).default(''),img:img.default(''),alt:txt.default(''),meta:txt.default(''),desc:txt.default(''),og:txt.default(''),scheduled:z.boolean().default(false),noindex:z.boolean().default(false),cat,state:z.union([z.literal(1),z.literal(2)]),when:z.string().datetime({offset:true})}).parse(b)
 if(p.blocks.length)p.body=renderBlocks(p.blocks,true)
 p.body=sanitize(p.body,{allowedTags:['p','br','strong','em','h2','h3','blockquote','ul','ol','li','code','pre','a','s','u','hr','img','table','thead','tbody','tfoot','tr','th','td','mark','h4','h5','h6'],allowedAttributes:{a:['href','title'],img:['src','alt','title'],th:['colspan','rowspan'],td:['colspan','rowspan'],'*':['style']},allowedStyles:{'*':{'text-align':[/^(left|right|center|justify)$/]}},allowProtocolRelative:false,allowedSchemes:['https','http','mailto'],allowedSchemesByTag:{img:['https']}})
 if(p.state===1&&!plain(p.body))fail(422,'Добавьте текст')
 return {...p,id,time:Date.now(),when:new Date(p.when).toISOString()}
}
export function change(d:any,b:any,role:string,actor='root'){
 prepare(d)
 const can=(k:string)=>requireRight(d,role,k)
 if(['package','module','feedImport','plan'].includes(b.op)){
 const result=extensionChange(d,b,role,actor)
 if(b.op==='feedImport')for(const p of d.posts.slice(0,result.saved))enqueue(d,'draft.saved',{id:p.id,slug:p.slug},p)
 return result
 }
 if(actions04.includes(b.op)){
 const result=workflow(d,b,role,actor)
 if(['release','rollback','submit'].includes(b.op))normalize(d,{type:'article',fields:{},blocks:[],...d.posts.find((p:any)=>p.id===Number(b.id))})
 return result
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
 const id=old?.id||Math.max(Date.now(),...d.posts.map((p:any)=>p.id+1))
 const p=normalize(d,parsePost(b.post,id))
 if(p.state===1){can('publish');if(d.requireReview)fail(409,'Сначала согласуйте черновик')}
 if(!d.cats.includes(p.cat))fail(422,'Выберите рубрику проекта')
 if(d.posts.some((x:any)=>x.id!==id&&p.slug===x.slug))fail(409,'Адрес уже занят')
 saveRevision(d,p,old,actor);d.posts=[p,...d.posts.filter((x:any)=>x.id!==id)]
 if(b.submit)workflow(d,{op:'submit',id},role,actor)
 if(p.state===2)enqueue(d,'draft.saved',{id,slug:p.slug},p)
 return {id}}
 case 'remove':{
 can('delete')
 const old=d.posts.find((p:any)=>p.id===Number(b.id))
 if(!old)fail(404,'Не найдено')
 if(old.state===1||old.published)can('publish');delete d.versions[old.id]
 d.posts=d.posts.filter((p:any)=>p.id!==old.id);break}
 case 'cats':{
 can('cats')
 const cats=z.array(cat).min(1).parse(b.cats)
 if(d.posts.some((p:any)=>!cats.includes(p.cat)||p.published&&!cats.includes(p.published.cat)))fail(409,'Рубрика используется')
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
 for(const d of await allProjects()){
 let dirty=syncLive(d)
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
 const job=!d.paused&&d.pending.find((x:any)=>!x.failed&&x.next<=Date.now()&&!((d.disabled.includes('flows')||d.uninstalled.includes('flows'))&&x.rule?.includes(':')))
 if(!job){if(dirty)await persist(d);continue}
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
 try{const r=await fetch(job.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(h.timeout*1000),headers:{'content-type':'application/json','x-litavello-signature':sig,'x-litavello-timestamp':ts,'x-litavello-id':job.item.id},body});ok=r.ok;code='HTTP '+r.status;await r.body?.cancel()}catch{}
 }else code='Адрес отключен'
 job.tries++;job.next=Date.now()+(h?.delay||10)*1000*2**(job.tries-1)
 const log=d.logs.find((l:any)=>l.id===job.item.id)
 const done=ok||!h||job.tries>=h.tries
 if(log){log.status=code+' · '+job.tries;log.next=done?null:job.next;log.done=done;log.success=ok}
 record(d,{actor:'worker',role:'system'},'delivery',job.item.event+' · '+code+' · '+job.item.id,'Worker')
 if(done&&!ok)job.failed=true
 if(ok)d.pending=d.pending.filter((x:any)=>x!==job)
 await persist(d)
 }
 }finally{busy=false}
}

async function sessions(){
 await (ready??=init())
 const now=Date.now()
 const redis=sessionRedis();if(redis)return redisList(redis)
 const rows=sql?await sql`SELECT data FROM litavello_sessions WHERE expires>${now}`:lite.prepare('SELECT data FROM litavello_sessions WHERE expires>?').all(now)
 return rows.map((row:any)=>JSON.parse(row.data))
}
async function forget(sid:string){
 const redis=sessionRedis();if(redis){if(sid)await redis.del(sessionKey(sid));return}
 const now=Date.now()
 if(sql)await sql`DELETE FROM litavello_sessions WHERE sid=${sid} OR expires<=${now}`
 else lite.prepare('DELETE FROM litavello_sessions WHERE sid=? OR expires<=?').run(sid,now)
}
export async function current(e:any){
 const sid=(await getUserSession(e) as any).sid
 if(!sid)return null
 const redis=sessionRedis();if(redis){const raw=await redis.get(sessionKey(sid));return raw?JSON.parse(raw):null}
 return (await sessions()).find((u:any)=>u.sid===sid)
}
export async function openSession(e:any,user:any){
 const db=await allProjects(),sid=newId(),ttl=Number(process.env.LITA_SESSION_TTL||604800),expires=Date.now()+ttl*1000
 const u={...user,sid,expires,created:Date.now(),device:(getHeader(e,'user-agent')||'').slice(0,180)}
 const data=JSON.stringify(u)
 await forget((await getUserSession(e) as any).sid||'')
 const redis=sessionRedis()
 if(redis)await redis.set(sessionKey(sid),data,"EX",ttl)
 else if(sql)await sql`INSERT INTO litavello_sessions VALUES(${sid},${expires},${data})`
 else lite.prepare('INSERT INTO litavello_sessions VALUES(?,?,?)').run(sid,expires,data)
 await replaceUserSession(e,{sid} as any,{maxAge:ttl})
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
 if(sql)await sql`INSERT INTO litavello_traffic VALUES(${project},${day},1) ON CONFLICT(project,day) DO UPDATE SET hits=litavello_traffic.hits+1`
 else lite.prepare('INSERT INTO litavello_traffic VALUES(?,?,1) ON CONFLICT(project,day) DO UPDATE SET hits=hits+1').run(project,day)
}
export async function traffic(project:string){
 const start=new Date(Date.now()-6*86400000).toISOString().slice(0,10)
 const rows=sql?await sql`SELECT day,hits FROM litavello_traffic WHERE project=${project} AND day>=${start}`:lite.prepare('SELECT day,hits FROM litavello_traffic WHERE project=? AND day>=?').all(project,start)
 return Array.from({length:7},(_,i)=>{
 const day=new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10)
 return {day,hits:rows.find((r:any)=>r.day===day)?.hits||0}
 })
}

export async function usage(d:any){
 return Promise.all(d.services.map(async (s:any)=>({id:s.id,name:s.name,days:await traffic(d.id+':'+s.id),writes:await traffic(d.id+':'+s.id+':write')})))
}
