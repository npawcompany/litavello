import {eligible,personalScopes,personalLimit} from './people'
import {roleName} from '~~/shared/validation.mjs'
import {suiteSchema} from '~~/extensions/suite'
import {initialProfiles,flowSchema,profileSchema} from './channels'
import {manageContent} from './content'
import {z} from 'zod'
import {validSlug,score,plain,feed,status,live} from './model'
export const providerNames:Record<string,string>={oidc:'OpenID Connect',keycloak:'Keycloak',gitlab:'GitLab',google:'Google',github:'GitHub',microsoft:'Microsoft Entra ID',auth0:'Auth0',okta:'Okta',authentik:'Authentik',gitea:'Gitea',yandex:'Яндекс ID',discord:'Discord',zitadel:'Zitadel',linkedin:'LinkedIn'}
export const grants:any={metrics:'Analytics events',read:'Чтение ленты',drafts:'Просмотр черновиков',write:'Создание и изменение',publish:'Публикация и снятие',delete:'Удаление',media:'Загрузка медиа',cats:'Рубрики',export:'Экспорт',import:'Импорт',users:'Управление пользователями',hooks:'Вебхуки',history:'История версий',restore:'Откат версии',submit:'Отправка на проверку',review:'Решение по статье',audit:'Журнал действий',sessions:'Завершение сессий команды',queue:'Управление очередью',tokens:'Личные токены',types:'Конструктор типов',manage:'Роли, ключи и настройки'}
export const defaults:any={admin:Object.keys(grants),reviewer:['read','drafts','history','review','tokens'],auditor:['read','audit'],operator:['read','queue'],editor:['history','restore','submit','review','tokens','read','drafts','write','publish','delete','media','cats','export'],author:['history','restore','submit','tokens','read','drafts','write','media'],viewer:['read','drafts'],reader:['read'],directory:['read','users']}
export const roleNames:any={admin:'Администратор',reviewer:'Согласующий',auditor:'Аудитор',operator:'Оператор очереди',editor:'Редактор',author:'Автор',viewer:'Читатель',reader:'Лента сайта',directory:'Управление пользователями'}
const restrictedMember=(d:any,r:string)=>r?.startsWith('member:')&&d.members?.find((m:any)=>m.id===r.slice(7))
const baseRights=(d:any,role:string):string[]=>Object.hasOwn(defaults,role)?defaults[role]:d.roles.find((r:any)=>r.id===role)?.rights||[]
export function permissions(d:any,r:string):string[]{
 const member=restrictedMember(d,r)
 if(!member)return baseRights(d,r)
 const rights=baseRights(d,member.role)
 return rights.filter(k=>!member.denied.includes(k)&&eligible(k,rights,member.denied))
}
export const allowed=(d:any,r:string,k:string)=>permissions(d,r).includes(k)
export const roleTitle=(d:any,role:string,r=restrictedMember(d,role)?.role||role)=>Object.hasOwn(roleNames,r)?roleNames[r]:d?.roles?.find((x:any)=>x.id===r)?.name||'Нет доступа'
export const events:any={'post.published':'Опубликовано','post.updated':'Изменение статьи или SEO','post.unpublished':'Снятие с публикации','draft.saved':'Черновик сохранен','media.added':'Добавлено медиа','user.changed':'Изменен аккаунт'}
export function prepare(d:any){
 d.suite??=suiteSchema.parse({});d.metrics??=[];d.polls??={};d.installed??={};d.uninstalled??=[]
 d.disabled??=[];d.importedLinks??=[]
 d.profiles??=[]
 for(const profile of initialProfiles())if(!d.profiles.some((p:any)=>p.id===profile.id))d.profiles.push(profile)
 d.flows??=[];d.rss??=false
 d.types??=[{id:'article',name:'Статья',fields:[]}]
 d.versions??={};d.requireReview??=true;d.paused??=false;d.blocked??={};d.owner??={id:'root',name:'Администратор',email:'',note:'',position:'',department:''}
 d.ver??=d.rev;d.pending??=[];d.roles??=[];d.services??=[];d.storage??='local';d.files??=[];d.audit??=[];d.hooks??=d.hook?[{id:'legacy',name:'Основной',url:d.hook,events:d.events,active:true,secret:d.secret,tries:5,delay:10,timeout:5,cat:'',prefix:'',tag:'',index:'any'}]:[]
 d.members.forEach((m:any,i:number)=>{m.id??='m'+i;m.name??=m.sub;m.active??=true})
 d.keys??=[];d.keys.forEach((k:any)=>{k.owner??='legacy'})
 return d
}
export function reject(message:string,code=422):never{throw Object.assign(new Error(message),{statusCode:code})}
export function requireRight(d:any,r:string,k:string){if(!allowed(d,r,k))reject('Недостаточно прав',403)}
export const newId=()=>crypto.randomUUID()
export const label=z.string().trim().min(1).max(100)
const item=z.object({position:z.string().max(90).default(''),department:z.string().max(90).default(''),name:label,role:label,active:z.boolean().default(true),email:z.union([z.literal(''),z.string().email().max(200)]).default(''),note:z.string().max(280).default('')})
const person=item.extend({provider:label,sub:z.string().trim().min(1).max(220)})
export const hook=z.object({name:label,url:z.string().url().startsWith('https://'),events:z.array(z.enum(Object.keys(events) as any)).min(1),active:z.boolean(),tries:z.number().int().min(1).max(8),delay:z.number().int().min(2).max(3600),timeout:z.number().int().min(1).max(20),cat:z.string().max(80).default(''),prefix:z.string().max(120).default(''),tag:z.string().max(60).default(''),index:z.enum(['any','yes','no']).default('any')})
export const controlOps=['metadata','flow','rss','type','asset','account','service','role','rule','providers','issue','drop','retry','simulate','profile']
export function control(d:any,b:any,role:string,actor:string,env:any){
 const {op,id}=b
 const admin=role==='admin'
 const find=(a:any[],k:any)=>a.find(x=>x.id===k)||reject('Запись не найдена',404)
 const unique=(list:any[],v:any)=>{if(id)Object.assign(find(list,id),v);else list.push(v);return v.id}
 const protect=(r:string)=>{if(!admin&&permissions(d,r).some(k=>['manage','hooks','users','import','audit','sessions','queue','review','types'].includes(k)))reject('Защищенная роль',403)}
 if(op==='rss'){requireRight(d,role,'hooks');d.rss=z.boolean().parse(b.value);return {}}
 if(op==='metadata'){
 requireRight(d,role,'types')
 const p=profileSchema.parse(b.value)
 if(!id&&d.profiles.some((x:any)=>x.id===p.id)||id&&id!==p.id)reject('Код профиля занят')
 if(id&&find(d.profiles,id).fields.some((x:any)=>!p.fields.some(f=>f.key===x.key)))reject('Сохраните существующие ключи полей')
 return {id:unique(d.profiles,p)}
 }
 if(op==='flow'){
 if(d.disabled.includes('flows')||d.uninstalled.includes('flows'))reject('Extension disabled',403)
 requireRight(d,role,'hooks')
 if(id&&!b.remove&&!!find(d.flows,id).graph!==!!b.value?.graph)reject("Invalid flow type")
 const v=b.remove?null:flowSchema.parse(b.value)
 if(v?.active&&!env.demo&&v.graph?.nodes.some((n:any)=>n.kind==='ai'&&!env.agents?.includes(n.alias)||n.kind==='http'&&!env.destinations?.includes(n.alias)))reject('Unknown agent or HTTP destination')
 if(v?.active&&!env.demo&&v.targets.some(k=>k!=='log'&&k!=='http'&&!env.channels?.includes(k)))reject('Настройте канал на сервере')
 if(id){
 for(const j of d.pending.filter((j:any)=>j.rule?.startsWith(id+':'))){
 const l=d.logs.find((a:any)=>a.id===j.item.id)
 if(l)Object.assign(l,{status:'Отменено',done:true,next:null})
 }
 d.pending=d.pending.filter((j:any)=>!j.rule?.startsWith(id+':'))
 }
 if(!v){d.flows=d.flows.filter((f:any)=>f.id!==id);return {}}
 return {id:unique(d.flows,{...v,id:id||newId()})}
 }
 if(op==='type'||op==='asset'){requireRight(d,role,op==='type'?'types':'media');return manageContent(d,b)}
 if(op==='profile'){
 const m=actor==='root'?d.owner:find(d.members,actor)
 if(m.provider==='email'&&b.value?.email!==m.email)reject('Email login cannot be changed',422)
 if(b.value?.avatar!==undefined){
   const data=z.string().max(32000).regex(/^(?:data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2})?$/).parse(b.value.avatar)
   d.avatars??={}
   if(data)d.avatars[actor]=data
   else delete d.avatars[actor]
 }
 Object.assign(m,item.pick({name:true,email:true,note:true,position:true,department:true}).parse(b.value));return {}
 }
 if(op==='account'||op==='service'){
 const human=op==='account'
 requireRight(d,role,human?'users':'manage')
 const list=human?d.members:d.services
 const prev=id?find(list,id):null
 if(prev)protect(prev.role)
 if(prev?.federated){
   if(role!=='admin'||b.remove||typeof b.value?.active!=='boolean'||b.value.role&&b.value.role!==prev.role)reject('Managed by OIDC',403)
   prev.suspended=!b.value.active
   prev.active=false
   prev.federated=newId()
   return {id}
 }
 if(id&&id===actor)reject('Нельзя менять собственные права')
 if(b.remove){if(!prev)reject('Нужен ID');if(human&&d.avatars)delete d.avatars[id];list.splice(list.indexOf(prev),1);d.keys=d.keys.filter((k:any)=>k.owner!==id);return {}}
 const input={...prev,...b.value}
 if(human&&input.provider==='email'){
   input.email=z.string().trim().email().max(200).parse(input.email).toLowerCase()
   input.sub=input.email
 }
 const v:any=(human?person:item).parse(input)
 if(!baseRights(d,v.role).length||!human&&v.role==='admin')reject('Недопустимая роль')
 if(!human){
 const days=b.value?.days
 v.expires=days===undefined?(prev?prev.expires??null:Date.now()+90*86400000):days===null?null:Date.now()+86400000*z.number().int().min(1).max(3650).parse(days)
 v.created=prev?.created||Date.now()
 }
 protect(v.role)
 if(human){
 const resetRole=prev&&prev.role!==v.role&&b.value?.denied===undefined
 const denied=z.array(z.string()).max(Object.keys(grants).length).parse(resetRole?[]:input.denied??[])
 // Keep an existing restriction dormant if the custom role temporarily loses that right.
 const roleRights=baseRights(d,v.role)
 const retained=(k:string)=>prev?.role===v.role&&prev.denied?.includes(k)
 if(denied.length&&(v.role==='admin'||denied.some(k=>k==='read'||!roleRights.includes(k)&&!retained(k))))reject('Invalid permission restriction')
 v.denied=[...new Set(denied)].sort()
 if(!admin&&JSON.stringify(v.denied)!==JSON.stringify(prev?.denied||[]))reject('Administrator required',403)
 if(v.provider!=='email'&&v.provider!=='token'&&!Object.hasOwn(providerNames,v.provider))reject('Провайдер не поддерживается')
 if(list.some((m:any)=>m.id!==id&&m.provider===v.provider&&m.sub===v.sub))reject('Пользователь уже добавлен',409)
 if(prev&&(prev.sub!==v.sub||prev.provider!==v.provider))reject('Идентификатор входа нельзя изменить')
 }
 if(prev&&(prev.role!==v.role||!v.active||human&&JSON.stringify(prev.denied||[])!==JSON.stringify(v.denied)))d.keys=d.keys.filter((k:any)=>k.owner!==id)
 return {id:unique(list,{...v,id:id||newId()})}
 }
 if(op==='issue'){
 requireRight(d,role,'tokens');const owner=b.owner||actor
 if(owner!==actor&&!admin)reject('Токены доступны только владельцу',403)
 const service=d.services.find((s:any)=>s.id===owner)
 const user=d.members.find((m:any)=>m.id===owner)
 if(service?.expires&&service.expires<=Date.now())reject('Истек срок сервиса');if(owner!=='root'&&!(service||user)?.active)reject('Аккаунт отключен')
 if(owner==='root'&&actor!=='root')reject('Доступ запрещен',403)
 if(user?.federated)reject('Managed by OIDC',403)
 if(user?.provider==='email'&&d.passwordRecords?.[owner]?.until!==null)reject('Activate the email account first',403)
 if(user&&user.provider!=='email'&&user.provider!=='token'&&!d.providers.includes(user.provider))reject('Сначала включите провайдер')
 const token=env.token(service?'svc':'pat')
 const days=z.number().int().min(1).max(3650).nullable().parse(b.days)
 const personal=owner===actor&&(actor!=='root'||b.personal===true)
 if(personal){
   const available=personalScopes(permissions(d,role))
   if(!Array.isArray(b.scopes)||!b.scopes.length||b.scopes.some((s:string)=>!available.includes(s))||
     b.scopes.includes('posts:write')&&!b.scopes.includes('drafts:read'))reject('Choose valid personal API scopes',403)
   if(!days||days>personalLimit.days)reject('Personal token lifetime is 1–90 days')
   b.rateLimit??={requests:personalLimit.requests,window:60}
   if(b.rateLimit.window!==60||!Number.isInteger(b.rateLimit.requests)||b.rateLimit.requests<1||b.rateLimit.requests>personalLimit.requests)reject('Personal token limit is 60 requests per minute')
   if(d.keys.filter((k:any)=>k.owner===actor&&k.scopes&&(!k.expires||k.expires>Date.now())).length>=personalLimit.keys)reject('Revoke an active API token first',409)
 }
 const k={personal,clientOnly:b.clientOnly,scopes:b.scopes,networks:b.networks,rateLimit:b.rateLimit,name:label.parse(b.name),id:newId(),prefix:token.slice(0,11),owner,hash:env.hash(token),expires:days===null?null:Date.now()+86400000*days,created:Date.now()}
 d.keys.push(k);return {id:k.id,token}
 }
 if(op==='drop'){
 const k=find(d.keys,id)
 if(!admin&&k.owner!==actor)reject('Доступ запрещен',403)
 d.keys=d.keys.filter((x:any)=>x.id!==id);return {}
 }
 if(['rule','retry','simulate'].includes(op)){
 requireRight(d,role,'hooks')
 if(op==='retry'||op==='simulate')return env.dispatch(op,id)
 const prev=id?find(d.hooks,id):null
 if(b.remove){if(!prev)reject('Нужен ID');d.hooks.splice(d.hooks.indexOf(prev),1);d.pending=d.pending.filter((j:any)=>j.rule!==id);return {}}
 const v=hook.parse(b.value)
 if(!env.urls.includes(v.url)&&!env.demo)reject('Адрес отсутствует в WEBHOOK_URLS')
 const reset=!prev||prev.url!==v.url||b.rotate
 const secret=reset?env.token('hook'):prev.secret
 if(id)d.pending=d.pending.filter((j:any)=>j.rule!==id)
 return {id:unique(d.hooks,{...v,id:id||newId(),secret}),token:reset?secret:''}
 }
 requireRight(d,role,'manage')
 if(op==='role'){
 if(id)find(d.roles,id)
 if(b.remove){if(!id||[...d.services,...d.members].some(m=>m.role===id))reject('Роль используется');d.roles=d.roles.filter((x:any)=>x.id!==id);return {}}
 const name=roleName.parse(b.value.name)
 if([...Object.values(roleNames),...d.roles.filter((r:any)=>r.id!==id).map((r:any)=>r.name)].includes(name))reject('Название роли уже занято')
 const rights=z.array(z.string().refine(v=>Object.hasOwn(grants,v)&&v!=='manage')).parse(b.value.rights)
 if(rights.some(x=>['history','submit','review','publish'].includes(x))&&!rights.includes('drafts')||rights.includes('restore')&&(!rights.includes('write')||!rights.includes('history')))reject('Для редакционных прав включите черновики. Откат требует записи и истории.')
 if(!rights.includes('read')||rights.includes('write')&&!rights.includes('drafts')||rights.includes('export')&&!rights.includes('drafts')||rights.includes('import')&&(!rights.includes('write')||!rights.includes('media')||!rights.includes('cats')))reject('Нужны права чтения. Запись требует доступа к черновикам, экспорт — черновиков, импорт — записи, медиа и рубрик.')
 if(id&&find(d.roles,id).rights.includes('tokens')&&!rights.includes('tokens')){
   const owners=new Set(d.members.filter((m:any)=>m.role===id).map((m:any)=>m.id))
   d.keys=d.keys.filter((k:any)=>!k.personal||!owners.has(k.owner))
 }
 return {id:unique(d.roles,{id:id||newId(),name,rights})}
 }
 if(op==='providers'){if(!Array.isArray(b.value)||b.value.some((x:string)=>!Object.hasOwn(providerNames,x)))reject('Неизвестный провайдер');d.providers=b.value;return {}}
 reject('Неизвестное действие')
}
export const matches=(h:any,event:string,p:any)=>h.active&&h.events.includes(event)&&(!h.cat||h.cat===p?.cat)&&(!h.tag||p?.tags?.includes(h.tag))&&(!h.prefix||p?.slug?.startsWith(h.prefix))&&(h.index==='any'||!!p&&Boolean(p.noindex)===(h.index==='no'))
export const querySchema=z.object({
 locale:z.string().max(30),type:z.string(),q:z.string().max(200),slug:z.string(),id:z.coerce.number().int(),category:z.string(),tag:z.string(),author:z.string(),since:z.string().datetime({offset:true}),from:z.string().datetime({offset:true}),to:z.string().datetime({offset:true}),updatedFrom:z.string().datetime({offset:true}),updatedTo:z.string().datetime({offset:true}),hasImage:z.enum(['true','false']),indexed:z.enum(['true','false']),minSeo:z.coerce.number().min(0).max(100),maxSeo:z.coerce.number().min(0).max(100),status:z.enum(['published','draft','scheduled','all']),sort:z.enum(['title','publishedAt','updatedAt','seo','id']),order:z.enum(['asc','desc']),limit:z.coerce.number().int().min(1).max(100),page:z.coerce.number().int().min(1),fields:z.string().max(240)
}).partial().strict()
export function listPosts(d:any,q:any,r:string,project?:(post:any)=>any,measure?:(item:any)=>void){
 const a:any=querySchema.parse(q), state=a.status||'published'
 if(state!=='published')requireRight(d,r,'drafts')
 const page=a.page||1,limit=a.limit||20
 const now=Date.now()
 const data=(state==='published'?live(d):d.posts).filter((p:any)=>{
 const t=Date.parse(p.when),s=p.state===2?'draft':t>now?'scheduled':'published'
 return (!a.locale||a.locale===(p.locale||d.suite.languages[0]))&&(!a.type||a.type===(p.type||'article'))&&(state==='all'||state===s)&&(!a.id||p.id===a.id)&&(!a.slug||p.slug===a.slug)&&(!a.category||a.category.split(',').includes(p.cat))&&(!a.q||[p.title,p.slug,plain(p.body),p.meta,p.desc].join(' ').toLowerCase().includes(a.q.toLowerCase()))&&(!a.tag||a.tag.split(',').some((x:string)=>p.tags?.includes(x)))&&(!a.author||a.author===(p.author||d.author))&&(!a.since||Math.max(p.time,t)>Date.parse(a.since))&&(!a.from||t>=Date.parse(a.from))&&(!a.to||t<=Date.parse(a.to))&&(!a.updatedFrom||p.time>=Date.parse(a.updatedFrom))&&(!a.updatedTo||p.time<=Date.parse(a.updatedTo))&&(!a.indexed||!p.noindex===(a.indexed==='true'))&&(!a.hasImage||!!p.img===(a.hasImage==='true'))&&score(p)>=(a.minSeo??0)&&score(p)<=(a.maxSeo??100)
 })
 const by=(p:any)=>a.sort==='id'?p.id:a.sort==='updatedAt'?p.time:a.sort==='seo'?score(p):Date.parse(p.when)
 data.sort((x:any,y:any)=>((a.sort==='title'?x.title.localeCompare(y.title,'ru'):by(x)-by(y))||x.id-y.id)*(a.order==='asc'?1:-1))
 return {total:data.length,page,limit,items:data.slice((page-1)*limit,page*limit).map((p:any)=>{
 const f:any=project?project(p):feed(d,p)
 if(state!=='published'){f.version=d.versions[p.id]?.[0]?.id;f.stage=p.stage||(p.state===2?'draft':'released')}
 const row=a.fields?Object.fromEntries(Object.entries(f).filter(([k])=>a.fields.split(',').includes(k))):f
 measure?.(row)
 return row
 })}
}
