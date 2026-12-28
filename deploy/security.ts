import {BlockList,isIP} from 'node:net'
import {z} from 'zod'
const e=process.env
export const flag=(name:string,fallback=false)=>['1','true','on'].includes(e[name]??String(fallback))
export const accessMode=()=>e.LITA_API_AUTH_MODE||'opaque'
export const allowOpaque=()=>accessMode()!=='jwt'&&flag('LITA_OPAQUE_ENABLED',true)
export const allowJwt=()=>accessMode()!=='opaque'&&flag('LITA_JWT_ENABLED',true)
export const defaultDays=()=>Number((e.LITA_TOKEN_DEFAULT_TTL||'90d').replace(/d$/,''))
export const networkAllowed=(networks:string[],ip:string)=>{
 if(!networks?.length)return true
 const rules=new BlockList()
 for(const item of networks){
  const [address,bits,...more]=item.split('/')
  const kind=isIP(address!)
  if(!kind||more.length||bits!==undefined&&!/^\d{1,3}$/.test(bits))throw Error('Invalid network')
  rules.addSubnet(address!,Number(bits??(kind===4?32:128)),kind===4?'ipv4':'ipv6')
 }
 return !!isIP(ip)&&rules.check(ip,isIP(ip)===4?'ipv4':'ipv6')
}
const networks=z.array(z.string().max(64)).max(32).refine(v=>{
 try{networkAllowed(v,'127.0.0.1');return true}catch{return false}
})
const scopeNames=['posts:read','posts:write','posts:delete','posts:publish','drafts:read','categories:read','media:read','media:write','seo:read','rss:read','profiles:read','types:read','versions:read','workflow:write','audit:read','usage:read','me:read','queue:read','queue:write','export:read','import:write','users:read','users:write','roles:read','roles:write','services:read','services:write','webhooks:read','webhooks:write','analytics:read','analytics:write'] as const
export const scopeList=z.array(z.enum(scopeNames)).min(1).max(scopeNames.length)
const limit=z.object({requests:z.number().int().min(1).max(1000000),window:z.number().int().min(1).max(86400)}).strict()
export const constraints=z.object({clientOnly:z.boolean().optional(),scopes:scopeList.optional(),networks:networks.optional(),rateLimit:limit.optional()})
const code=z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/)
const mapping=constraints.extend({project:code,service:z.string().min(1),sub:z.string().min(1),scopes:scopeList}).strict()
const https=z.string().url().refine(s=>{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash})
const provider=z.object({issuer:https,audience:z.string().min(1),jwksUri:https.optional(),jwks:z.object({keys:z.array(z.object({kty:z.enum(['RSA','EC'])}).passthrough().refine(k=>!('d' in k))).min(1)}).optional(),bindings:z.array(mapping).min(1)}).strict().refine(p=>!!p.jwks!==!!p.jwksUri)
const rotation=constraints.extend({project:code,service:z.string().min(1),name:code,scopes:scopeList}).strict()
export function trustedIssuers(){
 if(!allowJwt())return []
 const config=e.LITA_JWT_ISSUERS?JSON.parse(e.LITA_JWT_ISSUERS):[{issuer:e.LITA_JWT_ISSUER,audience:e.LITA_JWT_AUDIENCE,jwksUri:e.LITA_JWT_JWKS_URI,bindings:JSON.parse(e.LITA_JWT_BINDINGS||'[]')}]
 return z.array(provider).min(1).max(20).parse(config)
}
export const rotationTargets=()=>z.array(rotation).max(100).parse(JSON.parse(e.LITA_ROTATION_TARGETS||'[]'))
export function issueOptions(b:any){
 const days=b.days===undefined?defaultDays():b.days
 if(b.clientOnly&&!flag('LITA_OAUTH_CLIENT_CREDENTIALS'))throw Object.assign(Error('OAuth disabled'),{statusCode:422})
 if(days===null&&!flag('LITA_TOKEN_ALLOW_PERMANENT',true))throw Object.assign(Error('Permanent keys disabled'),{statusCode:422})
 return {...b,days,...constraints.parse(b)}
}
export function validateSecurity(){
 for(const key of ['LITA_OPAQUE_ENABLED','LITA_JWT_ENABLED','LITA_OAUTH_CLIENT_CREDENTIALS','LITA_TOKEN_ALLOW_PERMANENT','LITA_RATE_LIMIT_ENABLED','LITA_TOKEN_CACHE_ENABLED','LITA_HTML_INPUT']){
   if(e[key]!==undefined&&!['on','off','true','false','1','0'].includes(e[key]!))throw Error('Invalid configuration: '+key)
 }
 try{
   if(!['opaque','hybrid','jwt'].includes(accessMode())||!allowOpaque()&&!allowJwt()||flag('LITA_OAUTH_CLIENT_CREDENTIALS')&&!allowOpaque())throw Error()
   if(!/^\d+d?$/.test(e.LITA_TOKEN_DEFAULT_TTL||'90d')||defaultDays()<1||defaultDays()>3650)throw Error()
   const names=new Set()
   for(const p of trustedIssuers()){
     if(names.has(p.issuer))throw Error()
     names.add(p.issuer)
     if(new Set(p.bindings.map(b=>JSON.stringify([b.project,b.sub]))).size!==p.bindings.length)throw Error()
   }
   const targets=rotationTargets()
   if(targets.some(t=>t.clientOnly)&&!flag('LITA_OAUTH_CLIENT_CREDENTIALS'))throw Error()
   if(new Set(targets.map(t=>t.name)).size!==targets.length||targets.length&&!allowOpaque())throw Error()
   if(e.LITA_GATEWAY_SECRET&&e.LITA_GATEWAY_SECRET.length<32)throw Error()
 }catch{throw Error('Invalid configuration: API authentication, JWT or rotation')}
}

// Ordered, project-scoped rules for verified OIDC sign-ins. Never grant admin.
const httpsUrl=z.string().url().refine(v=>{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search})
const federation=z.object({
 issuer:httpsUrl,jwks:httpsUrl,claim:z.string().regex(/^[a-zA-Z0-9._:/-]{1,180}$/).default('groups'),
 ttl:z.number().int().min(60).max(3600).default(900),
 rules:z.array(z.object({
  project:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(50),
  group:z.string().min(1).max(256),
  role:z.enum(['reader','viewer','author','editor','reviewer','auditor','operator'])
 }).strict()).min(1).max(500)
}).strict()
export function oidcPolicy(){
 if(!e.LITA_OIDC_POLICY)return null
 try{
  const policy=federation.parse(JSON.parse(e.LITA_OIDC_POLICY))
  if(new Set(policy.rules.map(r=>JSON.stringify([r.project,r.group]))).size!==policy.rules.length)throw Error()
  return policy
 }catch{throw Error('Invalid LITA_OIDC_POLICY')}
}
