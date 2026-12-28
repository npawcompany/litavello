import {requireRight,reject} from './policy'
import {saveRevision,record} from './workflow'
import {normalize} from './content'

export const lifecycleOps=['archivePost','remove','restorePost','trashPolicy']
const day=86400000

// A policy change starts a fresh grace period even for older items.
export function expiresAt(d:any,p:any){
 if(!p.trashedOn||!Number.isInteger(d.trashDays)||d.trashDays<1||d.trashDays>3650)return null
 return Math.max(p.trashedOn,d.trashChangedAt||0)+d.trashDays*day
}
export function shelfIndex(d:any){
 return (d.shelved||[]).map((p:any)=>({
  id:p.id,slug:p.slug,title:p.title,cat:p.cat,shelvedAt:p.shelvedAt,
  trashedOn:p.trashedOn,expiresAt:expiresAt(d,p)
 }))
}
export function moveStory(d:any,b:any,role:string,actor:string,now=Date.now()){
 if(b.op==='trashPolicy'){
  requireRight(d,role,'manage')
  if(!Number.isInteger(b.days)||b.days<0||b.days>3650)reject('Invalid retention period')
  if((d.trashDays||0)!==b.days){d.trashDays=b.days;d.trashChangedAt=now}
  return {}
 }
 requireRight(d,role,'delete')
 const id=Number(b.id)
 const shelf=d.shelved??=[]
 const item=shelf.find((p:any)=>p.id===id)
 if(b.op==='restorePost'){
  requireRight(d,role,'drafts')
  requireRight(d,role,'write')
  if(!item)reject('Article not found',404)
  if(d.posts.some((p:any)=>p.id===id)||!d.cats.includes(item.cat))reject('Article conflict',409)
  const {shelvedAt,trashedOn,published,...data}=item
  const draft=normalize(d,{type:"article",fields:{},blocks:[],...data,state:2,scheduled:false,when:new Date(now).toISOString(),time:now})
  saveRevision(d,draft,null,actor,'restorePost')
  d.posts.unshift(draft)
  d.shelved=shelf.filter((p:any)=>p.id!==id)
  return {id}
 }
 if(b.op==='remove'&&item&&!item.trashedOn){
  requireRight(d,role,'drafts')
  item.trashedOn=now
  return {id}
 }
 if(b.op==='archivePost')requireRight(d,role,'drafts')
 const post=d.posts.find((p:any)=>p.id===id)
 if(!post||item)reject('Article not found',404)
 if(post.state!==2||post.published)requireRight(d,role,'publish')
 shelf.unshift({...post,shelvedAt:now,...(b.op==='remove'?{trashedOn:now}:{})})
 d.posts=d.posts.filter((p:any)=>p.id!==id)
 return {id}
}
export function purgeTrash(d:any,now=Date.now()){
 if(d.paused||d.trashedAt||!d.trashDays||!d.shelved?.length)return 0
 const expired=new Set<number>()
 d.shelved=d.shelved.filter((p:any)=>{
  const at=expiresAt(d,p)
  if(at===null||at>now)return true
  expired.add(p.id)
  delete d.versions[p.id]
  record(d,{actor:'worker',role:'worker'},'purgePost',p.id,'worker')
  return false
 })
 if(expired.size)d.ver++
 return expired.size
}
