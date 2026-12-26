import {mkdir,writeFile,readFile,rename,rm} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {rotationTargets} from '../../deploy/security'
import {change,digest,projectById,persist,audit} from './store'
import {recordAccess} from '../database/repository.mjs'

const interval=()=>Number(process.env.LITA_TOKEN_ROTATION_DAYS||30)*86400000
const grace=()=>Number(process.env.LITA_ROTATION_GRACE_SECONDS??3600)*1000
async function rotate(target:any){
  const {name,service,project,scopes,rateLimit,networks,clientOnly}=target
  const d=await projectById(project)
  const file='.rotations/'+name+'.token'
  if(!d||d.trashedAt||!d.services.some((s:any)=>s.id===service&&s.active&&(s.expires==null||s.expires>Date.now()))){
    await rm(file,{force:true})
    return
  }
  const policy=digest(JSON.stringify(target))
  const old=d.keys.filter((k:any)=>k.managed===name)
  let installed=''
  try{installed=digest((await readFile(file,'utf8')).trim())}catch(err:any){if(err.code!=='ENOENT')throw err}
  let current=old.find((k:any)=>k.hash===installed&&k.policy===policy&&!k.retired&&Date.now()-k.created<interval()&&k.expires>Date.now())
  if(!current){
    const result=change(d,{op:'issue',owner:service,name,days:Math.min(3650,Math.ceil(interval()/86400000)+2),scopes,networks,rateLimit,clientOnly},'admin','root')
    current=d.keys.find((k:any)=>k.id===result.id)
    Object.assign(current,{managed:name,policy})
    audit(d,{actor:'root',role:'admin'},'rotateToken',name,'Docker')
    d.ver++
    await persist(d)
    // Issue first. Retire the previous key only after the atomic rename.
    const temporary=file+'.'+randomUUID()
    try{
      await writeFile(temporary,result.token,{mode:0o600,flag:'wx',flush:true})
      await rename(temporary,file)
    }finally{await rm(temporary,{force:true})}
    await recordAccess(project,current.id,'rotation',200,name)
  }
  const pending=old.filter((k:any)=>k!==current&&!k.retired)
  if(!pending.length&&!old.some((k:any)=>k.expires<=Date.now()))return
  for(const k of pending){
    k.retired=true
    k.expires=Math.min(k.expires,Date.now()+(k.policy===policy?grace():0))
  }
  d.keys=d.keys.filter((k:any)=>k.managed!==name||k.expires>Date.now())
  d.ver++
  await persist(d)
}
export function startRotations(){
  const targets=rotationTargets()
  if(!targets.length)return
  let busy=false
  const tick=async()=>{
    if(busy)return
    busy=true
    try{
      await mkdir('.rotations',{recursive:true,mode:0o700})
      for(const target of targets){
        try{await rotate(target)}
        catch{console.error('Credential rotation failed',target.name)}
      }
    }catch{console.error('Credential storage unavailable')}
    finally{busy=false}
  }
  void tick()
  const timer=setInterval(tick,60000)
  timer.unref()
  return ()=>clearInterval(timer)
}
