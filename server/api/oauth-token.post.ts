import {flag,allowOpaque,networkAllowed,scopeList} from '../../deploy/security'
import {accountLimit,lookupKey,monitorAccess,peerAddress} from '../utils/access'
import {accessForKey,digest,newSecret,projectById} from '../utils/store'
import {queryAccess} from '../database/repository.mjs'
export default defineEventHandler(async e=>{
  setHeader(e,'cache-control','no-store')
  setHeader(e,'pragma','no-cache')
  const reject=(status:number,error:string)=>{setResponseStatus(e,status);return {error}}
  if(!flag('LITA_OAUTH_CLIENT_CREDENTIALS')||!allowOpaque())return reject(404,'disabled')
  if(!getHeader(e,'content-type')?.startsWith('application/x-www-form-urlencoded')||Number(getHeader(e,'content-length'))>8192)return reject(400,'invalid_request')
  const body=new URLSearchParams(await readRawBody(e))
  if(body.get('grant_type')!=='client_credentials')return reject(400,'unsupported_grant_type')
  const basic=getHeader(e,'authorization')?.match(/^Basic ([a-zA-Z0-9+/=]+)$/i)
  if(!basic)return reject(401,'invalid_client')
  const [client,secret,...more]=Buffer.from(basic[1]!,'base64').toString().split(':')
  const [project,service,...extra]=client!.split('.')
  const peer=peerAddress(e)
  await accountLimit(e,'oauth',digest(peer),{requests:60,window:60})
  if(more.length||extra.length||!project||!service||!/^svc_[a-f0-9]{64}$/.test(secret||''))return reject(401,'invalid_client')
  const d=await projectById(project,true)
  if(!d||d.trashedAt)return reject(401,'invalid_client')
  const event=monitorAccess(e,project,'oauth','client_credentials')
  const hash=digest(secret!)
  const k=await lookupKey(d,hash)
  if(!k||k.owner!==service||!d.services.some((s:any)=>s.id===service)||!accessForKey(d,k).role||!networkAllowed(k.networks,peer))return reject(401,'invalid_client')
  event.id=k.id
  const scopes=scopeList.safeParse(body.has('scope')?body.get('scope')!.trim().split(/\s+/):k.scopes||['posts:read'])
  if(!scopes.success||scopes.data.some(s=>k.scopes&&!k.scopes.includes(s)))return reject(400,'invalid_scope')
  const serviceRow=d.services.find((s:any)=>s.id===service)
  const ttl=Math.min(Number(process.env.LITA_OAUTH_TTL||600),Math.floor((Math.min(k.expires??Infinity,serviceRow.expires??Infinity)-Date.now())/1000))
  if(ttl<1)return reject(401,'invalid_client')
  const token='cc_'+newSecret()
  await queryAccess('INSERT INTO litavello_grants VALUES (?,?,?,?,?)',[digest(token),project,hash,Date.now()+ttl*1000,JSON.stringify(scopes.data)])
  return {access_token:token,token_type:'Bearer',expires_in:ttl,scope:scopes.data.join(' ')}
})
