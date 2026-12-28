import {storageDriver,storageConfig} from '../shared/storage'
import {backupKey} from '../shared/backup.mjs'
import {oidcPolicy,validateSecurity,issueOptions} from './security'
import {suiteSchema} from '../extensions/suite'
import {z} from 'zod'
import {createHash} from 'node:crypto'
import {empty,validSlug} from '../shared/model'
import {prepare,control,providerNames} from '../shared/policy'
import {record} from '../shared/workflow'
import {catalog} from '../extensions/registry'
const e=process.env
const fail=(key:string):never=>{throw Error('Invalid configuration: '+key)}
const unique=(values:string[],key:string)=>{if(new Set(values).size!==values.length)fail(key)}
const text=z.string().trim().min(1).max(60)
const key=text.max(50).refine(validSlug)
const host=z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/)
const object=z.record(z.string(),z.any())
const records=z.array(object).optional()
const schema=z.object({
 suite:suiteSchema.optional(),installed:z.array(z.string().refine(id=>catalog.some(m=>m.id===id))).optional(),id:key,revision:z.number().int().positive(),name:text,domain:host,path:z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/).default('/news/'),
 author:text.optional(),categories:z.array(text).min(1).optional(),providers:z.array(text).optional(),
 storage:storageDriver.optional(),requireReview:z.boolean().optional(),paused:z.boolean().optional(),rss:z.boolean().optional(),
 modules:z.array(z.string().refine(id=>catalog.some(m=>m.id===id))).optional(),
 revokeTokens:z.array(key).optional(),roles:records,accounts:records,services:records,hooks:records,flows:records,types:records,profiles:records,tokens:records
}).strict()
function json(name:string,fallback:string){
 try{return JSON.parse(e[name]||fallback)}catch{return fail(name)}
}
function url(v:string,protocols:string[],key:string){
 let u:URL
 try{u=new URL(v)}catch{return fail(key)}
 if(!protocols.includes(u.protocol)||!u.hostname)fail(key)
 return u
}
function address(v:string,field:string){
 const u=url(v,['https:','http:'],field)
 if(u.username||u.password||u.protocol==='http:'&&!['127.0.0.1','localhost','[::1]',...(e.LITA_LOCAL_HOSTS||'').split(',').map(x=>x.trim())].includes(u.hostname))fail(field)
}
export const authMode=()=>e.LITA_AUTH_MODE||'single'
export const localLogin=()=>['single','mixed'].includes(authMode())
export const patLogin=()=>authMode()==='mixed'&&e.LITA_PAT_LOGIN==='on'
export const adminLogin=()=>e.LITA_ADMIN_LOGIN||'admin'
export const providerList=()=>!['providers','mixed'].includes(authMode())?[]:e.LITA_PROVIDERS!=null?e.LITA_PROVIDERS.split(',').map(s=>s.trim()).filter(Boolean):Object.keys(providerNames).filter(p=>e['NUXT_OAUTH_'+p.toUpperCase()+'_CLIENT_ID'])
export function invitationConfig(){
 if(!e.LITA_INVITE_MAIL_URL&&!e.LITA_INVITE_MAIL_FROM&&!e.LITA_SECRET_INVITE_MAIL&&!e.LITA_INVITE_ORIGIN)return null
 const endpoint=url(e.LITA_INVITE_MAIL_URL||'',['https:'],'LITA_INVITE_MAIL_URL')
 const origin=url(e.LITA_INVITE_ORIGIN||'',['https:'],'LITA_INVITE_ORIGIN')
 if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search)fail('LITA_INVITE_MAIL_URL')
 if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)fail('LITA_INVITE_ORIGIN')
 if(!z.string().email().safeParse(e.LITA_INVITE_MAIL_FROM).success)fail('LITA_INVITE_MAIL_FROM')
 if(!e.LITA_SECRET_INVITE_MAIL?.trim()||/[\r\n]/.test(e.LITA_SECRET_INVITE_MAIL))fail('LITA_SECRET_INVITE_MAIL')
 return {origin:origin.origin,endpoint:endpoint.href,from:e.LITA_INVITE_MAIL_FROM,token:e.LITA_SECRET_INVITE_MAIL}
}
export function validate(){
 invitationConfig()
 validateSecurity()
 if(e.LITA_BACKUP_KEY)backupKey(e.LITA_BACKUP_KEY)
 if(e.LITA_BACKUP_BUCKET&&(!e.LITA_BACKUP_KEY||!/^([a-z0-9][a-z0-9.-]{1,61}[a-z0-9])$/.test(e.LITA_BACKUP_BUCKET)||e.LITA_BACKUP_BUCKET===e.S3_BUCKET))fail('LITA_BACKUP_BUCKET requires a distinct bucket and LITA_BACKUP_KEY')
 for(const k of ['LITA_BACKUP_ENDPOINT','LITA_BACKUP_ALERT_URL'])if(e[k]){
  const target=url(e[k]!,['https:'],k)
  if(target.username||target.password||target.hash)fail(k)
 }
 if(oidcPolicy()&&(!providerList().includes('oidc')||!e.NUXT_OAUTH_OIDC_OPENID_CONFIG?.startsWith('https://')))fail('LITA_OIDC_POLICY')
 if(!['single','providers','mixed'].includes(authMode()))fail('LITA_AUTH_MODE')
 if(!['off','on'].includes(e.LITA_PAT_LOGIN||'off')||e.LITA_PAT_LOGIN==='on'&&!patLogin())fail('LITA_PAT_LOGIN')
 if(localLogin()&&!/^[a-zA-Z0-9._@+-]{1,100}$/.test(adminLogin()))fail('LITA_ADMIN_LOGIN')
 if(localLogin()&&(!e.LITA_ADMIN||e.LITA_ADMIN.length<32||/^(pat_|svc_)/.test(e.LITA_ADMIN)))fail('LITA_ADMIN')
 if(authMode()!=='single'&&!providerList().length)fail('LITA_PROVIDERS')
 if(authMode()==='providers'||e.LITA_ROOT_PROVIDER||e.LITA_ROOT_SUB){
   if(!providerList().includes(e.LITA_ROOT_PROVIDER||'')||!e.LITA_ROOT_SUB?.trim())fail('LITA_ROOT_PROVIDER / LITA_ROOT_SUB')
 }
 if(!e.NUXT_APP_SECRET||e.NUXT_APP_SECRET.length<32||e.LITA_ADMIN===e.NUXT_APP_SECRET)fail('NUXT_APP_SECRET')
 for(const name of ['LITA_QUEUE_WORKER','LITA_API_V1','LITA_API_V2','LITA_API_WRITE'])if(e[name]!=null&&!['on','off'].includes(e[name]!))fail(name)
 if(e.COMPOSE_PROFILES?.split(',').includes('mcp')){
 if(e.LITA_API_V2==='off'||!e.MCP_ACCESS_TOKEN||e.MCP_ACCESS_TOKEN.length<32||e.MCP_ACCESS_TOKEN===e.LITAVELLO_TOKEN||!/^svc_[a-f0-9]{64}$/.test(e.LITAVELLO_TOKEN||''))fail('MCP')
 if(e.LITAVELLO_WRITE==='1'&&e.LITA_API_WRITE==='off')fail('LITAVELLO_WRITE')
 }
 if(e.NUXT_PUBLIC_REPOSITORY)url(e.NUXT_PUBLIC_REPOSITORY,['https:'],'NUXT_PUBLIC_REPOSITORY')
 if(e.NUXT_PUBLIC_DEFAULT_LANGUAGE&&e.NUXT_PUBLIC_LANGUAGES&&e.NUXT_PUBLIC_LANGUAGES!=='*'&&!e.NUXT_PUBLIC_LANGUAGES.split(',').includes(e.NUXT_PUBLIC_DEFAULT_LANGUAGE))fail('NUXT_PUBLIC_DEFAULT_LANGUAGE')
 if(e.LITA_DEMO==='1')fail('LITA_DEMO')
 if(e.DATABASE_URL)url(e.DATABASE_URL,['postgresql:','postgres:'],'DATABASE_URL')
 if(e.REDIS_URL)url(e.REDIS_URL,['redis:','rediss:'],'REDIS_URL')
 if(e.S3_ENDPOINT)address(e.S3_ENDPOINT,'S3_ENDPOINT')
 if(!!e.AWS_ACCESS_KEY_ID!==!!e.AWS_SECRET_ACCESS_KEY)fail('AWS credentials')
 for(const [name,min,max] of [['LITA_AUDIT_DAYS',1,365],['LITA_ROTATION_GRACE_SECONDS',0,86400],['LITA_TOKEN_ROTATION_DAYS',1,3650],['LITA_TOKEN_WARN_DAYS',0,365],['LITA_OAUTH_TTL',60,3600],['LITA_RATE_LIMIT_REQUESTS',1,1000000],['LITA_RATE_LIMIT_WINDOW',1,86400],['LITA_BACKUP_KEEP',1,90],['LITA_BACKUP_HOURS',0,720],['LITA_CACHE_SECONDS',0,300],['LITA_SESSION_TTL',60,31536000],['LITA_WORKER_MS',500,3600000],['LITA_DB_POOL',1,100],['LITA_LOGIN_ATTEMPTS',1,100],['LITA_PORT',1,65535]] as const){
 const n=Number(e[name]);if(e[name]!=null&&(!Number.isInteger(n)||n<min||n>max))fail(name)
 }
 if(e.LITA_REDIS_PREFIX&&!/^[a-zA-Z0-9:_-]+$/.test(e.LITA_REDIS_PREFIX))fail('LITA_REDIS_PREFIX')
 const required:any={keycloak:['SERVER_URL','REALM'],oidc:['OPENID_CONFIG'],microsoft:['TENANT'],okta:['DOMAIN'],auth0:['DOMAIN'],authentik:['DOMAIN'],zitadel:['DOMAIN']}
 unique(providerList(),'LITA_PROVIDERS')
 for(const p of providerList()){
 if(!Object.hasOwn(providerNames,p))fail('LITA_PROVIDERS')
 const prefix='NUXT_OAUTH_'+p.toUpperCase()+'_'
 for(const k of ['CLIENT_ID',...(['oidc','zitadel'].includes(p)?[]:['CLIENT_SECRET']),...required[p]||[]])if(!e[prefix+k])fail(prefix+k)
 for(const k of ['REDIRECT_URL','OPENID_CONFIG','SERVER_URL','BASE_URL'])if(e[prefix+k])address(e[prefix+k]!,prefix+k)
 }
 const channels=json('LITA_CHANNELS','{}')
 const agent=z.object({provider:z.enum(['openai','deepseek','ollama','yandex','gigachat','compatible']).optional(),url:z.string(),model:z.string().min(1),key:z.string().optional(),instruction:z.string().max(3000).optional()}).strict()
 const lookup=(s:any)=>z.record(key,s)
 const registry=lookup(z.object({destinations:lookup(z.object({url:z.string(),key:z.string().optional()}).strict()).optional(),feeds:z.record(text,z.string()).optional(),ai:agent.optional(),agents:lookup(agent).optional()}).strict()).parse(json('LITA_EXTENSIONS','{}'))
 for(const cfg of Object.values(registry) as any[]){
 for(const target of Object.values(cfg.destinations||{}) as any[])address(target.url,'destinations')
 if(cfg.agents?.default)fail("reserved agent name")
 for(const u of Object.values(cfg.feeds||{}))address(String(u),'feeds')
 for(const a of [cfg.ai,...Object.values(cfg.agents||{})])if(a)address(a.url,'agents')
 }
 lookup(z.object({telegram:z.object({token:z.string().min(1),chat:z.string().min(1)}).strict().optional(),vk:z.object({token:z.string().min(1),group:z.string().regex(/^[1-9]\d*$/),version:text}).strict().optional()}).strict()).parse(channels)
 for(const v of (e.WEBHOOK_URLS||'').split(',').map(x=>x.trim()).filter(Boolean)){
 const u=url(v,['https:'],'WEBHOOK_URLS');if(u.username||u.password)fail('WEBHOOK_URLS')
 }
 for(const n of ['POSTGRES_PASSWORD','REDIS_PASSWORD'])if(e[n]&&!/^[a-fA-F0-9]{32,}$/.test(e[n]!))fail(n)
 if(e.POSTGRES_PASSWORD&&e.POSTGRES_PASSWORD===e.REDIS_PASSWORD)fail('reuse')
 const projects=z.array(schema).parse(json('LITA_PROJECTS','[]'))
 unique(projects.map(p=>p.id),'project id')
 storageConfig(e)
 for(const p of projects){storageConfig(e,p.storage);apply(p)}
 return projects
}
function secret(name:string){
 if(!/^LITA_SECRET_[A-Z0-9_]+$/.test(name)||!e[name]||e[name]!.length<32)fail('secret reference')
 return e[name]!
}
export function apply(p:any,existing?:any){
 const d=prepare(existing?structuredClone(existing):{...empty(p.id,p.name,p.domain),known:{}})
 if((d.configRevision||0)>p.revision)fail('revision downgrade')
 if(d.configRevision===p.revision)return null
 const env:any={urls:(e.WEBHOOK_URLS||'').split(',').map(x=>x.trim()),s3:!!e.S3_BUCKET,channels:Object.keys(json('LITA_CHANNELS','{}')[p.id]||{}),hash:(s:string)=>createHash('sha256').update(s).digest('hex')}
 const cfg=json('LITA_EXTENSIONS','{}')[p.id]||{}
 env.agents=[...(cfg.ai?['default']:[]),...Object.keys(cfg.agents||{})];env.destinations=Object.keys(cfg.destinations||{})
 const run=(b:any)=>control(d,b,'admin','root',env)
 for(const k of ['name','domain','path','author','paused','requireReview','rss'])if(p[k]!==undefined)d[k]=p[k]
 if(p.suite)d.suite=p.suite
 if(p.installed)d.uninstalled=catalog.filter(m=>!p.installed.includes(m.id)).map(m=>m.id)
 for(const r of d.suite.monitor)if(!Object.hasOwn(json('LITA_EXTENSIONS','{}')[p.id]?.feeds||{},r.source)||!(p.categories||d.cats).includes(r.category))fail('suite.monitor')
 if(p.categories)d.cats=[...new Set([...p.categories,...(existing?d.cats:[])])]
 if(!p.providers)d.providers=providerList()
 if(p.providers){
 if(p.providers.some((x:string)=>!providerList().includes(x)))fail('project providers')
 run({op:'providers',value:p.providers})
 }
 if(p.storage)d.storage=p.storage
 if(e.LITA_ADMIN_NAME||e.LITA_ADMIN_EMAIL)run({op:'profile',value:{...d.owner,name:e.LITA_ADMIN_NAME||d.owner.name,email:e.LITA_ADMIN_EMAIL||d.owner.email}})
 const uninstalled=d.uninstalled;d.uninstalled=[]
 const disabled=p.modules?catalog.filter(m=>!p.modules.includes(m.id)).map(m=>m.id):d.disabled
 d.disabled=[]
 // Validate stored flows even while execution is disabled.
 for(const [field,op] of [['types','type'],['profiles','metadata']]){
 for(const v of p[field]||[])run({op,value:v,id:d[field].some((a:any)=>a.id===v.id)?v.id:undefined})
 }
 const refs=new Set()
 for(const field of ['types','profiles'])unique((p[field]||[]).map((v:any)=>v.id),field)
 for(const [field,op,list] of [['roles','role','roles'],['accounts','account','members'],['services','service','services'],['hooks','rule','hooks'],['flows','flow','flows'],['tokens','issue','keys']]){
 const items=p[field]||[]
 unique(items.map((v:any)=>key.parse(v.id)),field)
 for(const {id:code,secretEnv,owner,days,...v} of items){
 const id='cfg-'+code
 if(refs.has(id))fail('duplicate managed id')
 refs.add(id)
 const old=d[list].find((a:any)=>a.id===id)
 if(v.role&&p.roles?.some((r:any)=>r.id===v.role))v.role='cfg-'+v.role
 if(op==='account'&&v.provider!=='token'&&!d.providers.includes(v.provider))fail('account provider')
 if(op==='rule')env.token=()=>secret(secretEnv)
 if(old&&['flow','rule'].includes(op)){
 const tmp={...d,pending:[],logs:[],[list]:[structuredClone(old)]}
 control(tmp,{op,value:v,id,rotate:op==='rule'},'admin','root',env)
 const updated=tmp[list].find((x:any)=>x.id===id)
 if(JSON.stringify(updated)===JSON.stringify(old))continue
 }
 if(op==='issue'){
 const who='cfg-'+key.parse(owner),token=secret(secretEnv)
 if(!d.services.some((a:any)=>a.id===who)&&!d.members.some((a:any)=>a.id===who))fail('token owner')
 if(!/^(svc|pat)_[a-f0-9]{64}$/.test(token))fail('token format')
 if(!token.startsWith(d.services.some((a:any)=>a.id===who)?'svc_':'pat_'))fail('token prefix')
 if(old)d.keys=d.keys.filter((k:any)=>k.id!==id)
 env.token=()=>token
 const issue=issueOptions({...v,op,owner:who,days})
 const result=run(issue)
 const k=d.keys.find((a:any)=>a.id===result.id)
 k.id=id
 if(old?.hash===k.hash){k.created=old.created;k.expires=issue.days===null?null:k.created+issue.days*86400000}
 continue
 }
 if(op==='service'&&(!old||old.configDays!==days))v.days=days
 const out=run({op,value:v,id:old?.id,rotate:op==='rule'})
 const row=d[list].find((a:any)=>a.id===out.id)
 row.id=id
 if(op==='service')row.configDays=days
 }
 }
 const revoked=(p.revokeTokens||[]).map((code:string)=>'cfg-'+code)
 if(revoked.some((id:string)=>refs.has(id)))fail('conflicting token revocation')
 d.keys=d.keys.filter((k:any)=>!revoked.includes(k.id))
 d.uninstalled=uninstalled;d.disabled=disabled
 unique(d.keys.map((v:any)=>v.hash),'token reuse')
 d.configRevision=p.revision;d.ver++
 record(d,{actor:'root',role:'admin'},'settings',p.revision,'Docker')
 return d
}
