import {createLocalJWKSet,createRemoteJWKSet,decodeJwt,jwtVerify} from 'jose'
import {getHeader,getRequestIP,setHeader} from 'h3'
import {allowJwt,allowOpaque,flag,networkAllowed,trustedIssuers,rotationTargets} from '../../deploy/security'
import {keyByHash,queryAccess,recordAccess} from '../database/repository.mjs'
import {sessionRedis} from './redisSessions'
import {accessForKey,digest,fail} from './store'

const env=process.env
const resolvers=new Map()
const opaque=/^(?:svc|pat|lv)_[a-f0-9]{64}$/
const bearerGrant=/^cc_[a-f0-9]{64}$/
const prefix=()=>env.LITA_REDIS_PREFIX||'litavello'
export function peerAddress(e:any){
  const secret=env.LITA_GATEWAY_SECRET
  if(secret&&getHeader(e,'x-litavello-gateway')===secret)return getHeader(e,'x-litavello-peer')||''
  return getRequestIP(e)||''
}
async function external(d:any,token:string){
  const {iss}=decodeJwt(token)
  const config=trustedIssuers().find(p=>p.issuer===iss)
  if(!config)throw Error()
  if(!resolvers.has(iss))resolvers.set(iss,config.jwks?createLocalJWKSet(config.jwks):
    createRemoteJWKSet(new URL(config.jwksUri!),{timeoutDuration:4000,cooldownDuration:30000}))
  const {payload,protectedHeader}=await jwtVerify(token,resolvers.get(iss),{
    issuer:config.issuer,audience:config.audience,algorithms:['RS256','ES256'],
    requiredClaims:['exp','sub','iat'],clockTolerance:0
  })
  if(payload.iat!>Math.floor(Date.now()/1000)||payload.exp!<=payload.iat!||
    !['at+jwt','application/at+jwt','jwt'].includes(protectedHeader.typ?.toLowerCase()||'jwt')||
    payload.token_use&&payload.token_use!=='access')throw Error()
  const binding=config.bindings.find(b=>b.project===d.id&&b.sub===payload.sub)
  if(!binding||!d.services.some((s:any)=>s.id===binding.service))throw Error()
  const offered=String(payload.scope??payload.scp??'').split(/\s+/)
  const scopes=binding.scopes.filter(s=>offered.includes(s))
  if(!scopes.length)throw Error()
  return {...binding,id:'jwt-'+digest(JSON.stringify([iss,payload.sub])).slice(0,24),owner:binding.service,scopes,expires:payload.exp!*1000}
}
export async function lookupKey(d:any,hash:string){
  const redis=flag('LITA_TOKEN_CACHE_ENABLED')?sessionRedis():undefined
  const cacheKey=prefix()+':credential:'+d.id+':'+d.rev+':'+hash
  const cached=await redis?.get(cacheKey).catch(()=>null)
  const permitted=(data:string)=>{
    const key=JSON.parse(data)
    if(key.managed&&!rotationTargets().some(t=>t.project===d.id&&t.name===key.managed&&key.policy===digest(JSON.stringify(t))))return
    return key
  }
  if(cached)return permitted(cached)
  const row=await keyByHash(d.id,hash,d.rev)
  if(!row)return
  if(redis)await redis.set(cacheKey,row.data,'EX',60).catch(()=>{})
  return permitted(row.data)
}
export async function accountLimit(e:any,project:string,id:string,limit?:any){
  if(!limit&&!flag('LITA_RATE_LIMIT_ENABLED',true))return
  const seconds=limit?.window||Number(env.LITA_RATE_LIMIT_WINDOW||60)
  const max=limit?.requests||Number(env.LITA_RATE_LIMIT_REQUESTS||1000)
  const window=seconds*1000
  const end=(Math.floor(Date.now()/window)+1)*window
  const bucket=digest(JSON.stringify([project,id,end]))
  const [row]=await queryAccess('INSERT INTO litavello_limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=litavello_limits.hits+1 RETURNING hits',[bucket,end])
  setHeader(e,'x-ratelimit-limit',max)
  setHeader(e,'x-ratelimit-remaining',Math.max(0,max-row.hits))
  if(row.hits>max){setHeader(e,'retry-after',Math.max(1,Math.ceil((end-Date.now())/1000)));fail(429,'Rate limit exceeded')}
}
export function monitorAccess(e:any,project:string,event:string,resource:string){
  const details={id:'unknown'}
  e.node.res.once('finish',()=>{
    recordAccess(project,details.id,event,e.node.res.statusCode,resource).catch(()=>console.error('Access log unavailable'))
  })
  return details
}
export async function authenticateApi(e:any,d:any,token:string,method:string,res:string,publicOnly:boolean){
  const event=monitorAccess(e,d.id,'api',method+' '+(/^[a-z.-]{1,30}$/.test(res)?res:'unknown'))
  let key:any,grant=false
  if(allowOpaque()&&opaque.test(token))key=await lookupKey(d,digest(token))
  else if(allowOpaque()&&flag('LITA_OAUTH_CLIENT_CREDENTIALS')&&bearerGrant.test(token)){
    const [g]=await queryAccess('SELECT parent,scopes FROM litavello_grants WHERE project=? AND hash=? AND expires>?',[d.id,digest(token),Date.now()])
    if(g){
      key=await lookupKey(d,g.parent)
      if(key){
        const requested=JSON.parse(g.scopes)
        key={...key,scopes:requested.filter((s:string)=>!key.scopes||key.scopes.includes(s))}
        grant=true
      }
    }
  }else if(allowJwt()&&token.length<16384&&token.split('.').length===3){
    try{key=await external(d,token)}catch{fail(401,'Invalid access token')}
  }else fail(401,'Unsupported credential')
  if(!key)fail(403,'Access denied')
  event.id=key.id
  const who=accessForKey(d,key)
  if(!who.role||!networkAllowed(key.networks,peerAddress(e)))fail(403,'Access denied')
  if(!grant&&key.clientOnly)fail(403,'Exchange client credentials first')
  await accountLimit(e,d.id,key.id,key.rateLimit)
  const scopes=key.scopes
  if(scopes){
    const action=method==='GET'?'read':method==='DELETE'&&res==='posts'?'delete':'write'
    const scope=(res==='rss.xml'?'rss':res==='access-log'?'audit':res)+':'+action
    if(!scopes.includes(scope))fail(403,'Scope required: '+scope)
    if(res==='posts'&&method==='GET'&&!publicOnly&&!scopes.includes('drafts:read'))fail(403,'Draft scope required')
  }
  return {...who,scopes}
}
