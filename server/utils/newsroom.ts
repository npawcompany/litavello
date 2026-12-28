import {reading} from '../../shared/reading'
import {z} from 'zod'
import {live,score} from '../../shared/model'
import {allowed,requireRight} from '../../shared/policy'
import {shelfIndex} from '../../shared/lifecycle'

const query=z.object({
 tab:z.number().int().min(0).max(5),page:z.number().int().positive(),
 size:z.union([z.literal(10),z.literal(20),z.literal(50),z.literal(100)]),
 q:z.string().max(400),cat:z.string().max(60),sort:z.enum(['new','old','seo'])
})
function card(p:any){
 const {id,slug,title,cat,state,stage,when,time,alt,meta,desc}=p
 return {...reading(p.body),id,slug,title,cat,state,stage,when,time,alt,meta,desc,
  img:p.img?.startsWith('data:')?'':p.img,published:!!p.published,
  hasHeading:/<h2[ >]/i.test(p.body),hasCover:!!p.img,summary:true}
}
const state=(p:any,now:number)=>p.state===2?2:Date.parse(p.when)>now?3:1
export function browse(d:any,role:string,input:any){
 requireRight(d,role,'read')
 const {tab,size,page,q,cat,sort}=query.parse(input)
 const drafts=allowed(d,role,'drafts'),held=tab>=4
 if(held){requireRight(d,role,'drafts');requireRight(d,role,'delete')}
 const now=Date.now(),active=drafts?d.posts:live(d,now)
 const counts=[active.length,0,0,0,0,0]
 for(const p of active)counts[state(p,now)]++
 const shelf=drafts&&allowed(d,role,'delete')?shelfIndex(d):[]
 for(const p of shelf)counts[p.trashedOn?5:4]++
 const text=q.trim().toLowerCase()
 const rows=(held?shelf:active).filter((p:any)=>
   (!tab||(held?(tab===5)===!!p.trashedOn:state(p,now)===tab))&&(!cat||p.cat===cat)
   &&(!text||[p.title,p.slug,p.cat].join(' ').toLowerCase().includes(text)))
 const rank=(p:any)=>held?p.trashedOn||p.shelvedAt:sort==='seo'?score(p):sort==='old'?-p.time:p.time
 const ordered=rows.map((p:any)=>({p,n:rank(p)})).sort((a:any,b:any)=>b.n-a.n||b.p.id-a.p.id)
 const current=Math.min(page,Math.max(1,Math.ceil(rows.length/size)))
 const items=ordered.slice((current-1)*size,current*size).map(({p}:any)=>held?p:card(p))
 return {items,counts,total:rows.length,page:current,rev:d.ver}
}
export function overview(d:any){
 const now=Date.now(),posts=d.posts
 let sum=0,low=0,review=0,planned=0,next:any
 const categories=new Map<string,number>()
 for(const p of posts){
  const value=score(p)
  sum+=value
  if(value<80)low++
  if(p.stage==='pending')review++
  if(state(p,now)===3){planned++;if(!next||Date.parse(p.when)<Date.parse(next.when))next=p}
  categories.set(p.cat,(categories.get(p.cat)||0)+1)
 }
 const stats={total:posts.length,live:live(d,now).length,review,planned,next:next&&card(next),
  seo:Math.round(sum/(posts.length||1)),low,breakdown:d.cats.map((c:string)=>({c,n:categories.get(c)||0})).sort((a:any,b:any)=>b.n-a.n).slice(0,5)}
 return {...d,stats,posts:[...posts].sort((a,b)=>b.time-a.time).slice(0,5).map(card),versions:{},shelf:[],media:[],files:[]}
}
