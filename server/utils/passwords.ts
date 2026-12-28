import {randomBytes, randomUUID, scrypt, timingSafeEqual} from 'node:crypto'
import {z} from 'zod'
import {localLogin,adminLogin} from '../../deploy/config'
import {reject} from '../../shared/policy'

// Separate from members, which are visible to directory users and /me.
// Keep the verifier and the membership in the same revision-checked write.
const policy=z.string().min(15).max(128).refine(s=>!!s.trim())
const lifetime=86400000
let running=0
async function derive(input:string,salt:string){
 if(running>=3)reject('Please try again shortly',429)
 running++
 try{
  return await new Promise<Buffer>((resolve,rejectHash)=>{
   scrypt(input,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024},(err,key)=>err?rejectHash(err):resolve(key))
  })
 }finally{running--}
}
async function setPassword(d:any,id:string,input:string,temporary:boolean){
 if(!policy.safeParse(input).success)reject('Password must contain 15 to 128 characters',422)
 const salt=randomBytes(16).toString('hex')
 const hash=(await derive(input,salt)).toString('hex')
 d.passwordRecords??={}
 d.passwordRecords[id]={salt,hash,version:randomUUID(),until:temporary?Date.now()+lifetime:null}
 d.keys=d.keys.filter((k:any)=>k.owner!==id)
}
async function matches(record:any,input:unknown){
 if(typeof input!=='string'||input.length>128)return false
 const check=await derive(input,record?.salt||'unknown user')
 return !!record&&timingSafeEqual(Buffer.from(record.hash,'hex'),check)
}
export async function accountChange(d:any,b:any,save:()=>any){
 const previous=d.members.find((m:any)=>m.id===b.id)
 const wasActive=previous?.active
 const result=save() // validates users permission, self edits and protected roles
 const member=d.members.find((m:any)=>m.id===result.id)
 const requested=b.value?.resetPassword===true||b.value?.temporaryPassword!==undefined
 if(b.remove){
  if(d.passwordRecords)delete d.passwordRecords[b.id]
  return result
 }
 if(b.value?.password!==undefined)reject('Use temporaryPassword for a personal email account',422)
 if(member?.provider!=='email'){
  if(requested)reject('Email login required',422)
  return result
 }
 if(!member.active){
  if(requested)reject('Inactive account',422)
  if(d.passwordRecords)delete d.passwordRecords[member.id]
 }else if(!wasActive||requested){
  if(!localLogin())reject('Local login is disabled',403)
  if(member.email===adminLogin().toLowerCase())reject('Reserved login',409)
  const supplied=b.value?.temporaryPassword
  const temporaryPassword=supplied===undefined?randomBytes(24).toString('base64url'):supplied
  const current=d.passwordRecords?.[member.id]
  if(current&&supplied!==undefined&&await matches(current,supplied))reject('Choose a different temporary password',422)
  await setPassword(d,member.id,temporaryPassword,true)
  return {...result,temporaryPassword,expiresAt:d.passwordRecords[member.id].until}
 }
 return result
}
export async function signIn(projects:any[],b:any){
 const login=b.login.trim().toLowerCase()
 const found=projects.flatMap(d=>d.trashedAt||b.project&&b.project!==d.id?[]:
  d.members.filter((m:any)=>m.provider==='email'&&m.active&&m.email===login).map((m:any)=>({d,m})))
 const {d,m}=found.length===1?found[0]:{}
 const record=d?.passwordRecords?.[m.id]
 if(!await matches(record,b.password)||record.until!==null&&record.until<=Date.now())return null
 const user=()=>({provider:'email',id:m.id,project:d.id,version:d.passwordRecords[m.id].version})
 if(b.invitation&&record.until===null)return null
 if(record.until===null)return {user:user()}
 if(b.newPassword===undefined)return {mustChangePassword:true}
 if(b.newPassword===b.password)reject('Choose a different password',422)
 await setPassword(d,m.id,b.newPassword,false)
 return {user:user(),changed:d}
}
export async function changeOwnPassword(d:any,u:any,b:any){
 const record=d.passwordRecords?.[u.id]
 if(u.provider!=='email'||u.project!==d.id||!record||u.version!==record.version||
    !await matches(record,b.currentPassword))reject('Invalid current password',403)
 if(b.currentPassword===b.newPassword)reject('Choose a different password',422)
 await setPassword(d,u.id,b.newPassword,false)
}
