import {createRemoteJWKSet,jwtVerify} from 'jose'
import {oidcPolicy} from '../../deploy/security'
const remotes=new Map<string,ReturnType<typeof createRemoteJWKSet>>()

// nuxt-auth-utils handles state, nonce and PKCE. Bind UserInfo to the signed subject.
export async function verifyIdentity(user:any,tokens:any,policy:NonNullable<ReturnType<typeof oidcPolicy>>,audience:string,
 resolver?:Parameters<typeof jwtVerify>[1]){
 if(!audience||!tokens?.id_token)throw Error('Missing identity')
 if(!resolver){
  let remote=remotes.get(policy.jwks)
  if(!remote){
   remote=createRemoteJWKSet(new URL(policy.jwks),{timeoutDuration:5000})
   remotes.set(policy.jwks,remote)
  }
  resolver=remote
 }
 const {payload}=await jwtVerify(tokens.id_token,resolver,{
  issuer:policy.issuer,audience,requiredClaims:['sub','exp','iat','nonce'],
  algorithms:['RS256','PS256','ES256'],maxTokenAge:600
 })
 if(!payload.sub||payload.sub.length>220||user?.sub!==payload.sub||
   ((Array.isArray(payload.aud)&&payload.aud.length>1||payload.azp!==undefined)&&payload.azp!==audience))throw Error('Subject mismatch')
 const values=Object.hasOwn(payload,policy.claim)?payload[policy.claim]:undefined
 const groups=Array.isArray(values)&&values.every(v=>typeof v==='string')?values:[]
 return {id:payload.sub,groups:groups.filter(g=>policy.rules.some(r=>r.group===g))}
}
