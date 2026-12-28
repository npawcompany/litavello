import {articleTitle, slugLimit, shortLabel} from '~~/shared/validation.mjs'
import {profileSchema} from './channels'
import {contentShape,mapRefs,normalize,typeSchema,uses} from './content'
import {saveRevision} from './workflow'
import {z} from 'zod'
import {validSlug} from './model'
export const FORMAT='litavello.content/1'
const safeImage=z.string().max(16000032).refine(s=>!s||/^https:\/\/[^\s]+$/.test(s)||/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s))
const str=z.string().max(400).default('')
export const bundle=z.object({profiles:z.array(profileSchema).optional(),types:z.array(typeSchema).optional(),format:z.literal(FORMAT),categories:z.array(shortLabel).min(1).max(500),media:z.array(safeImage).max(500),posts:z.array(z.object({
 ...contentShape,slug:z.string().max(slugLimit).refine(validSlug),title:articleTitle,author:str,cat:shortLabel,state:z.union([z.literal(1),z.literal(2)]),when:z.string().datetime({offset:true}),body:z.string().max(400000),img:safeImage,alt:str,desc:str,og:str,meta:str,noindex:z.boolean().default(false),scheduled:z.boolean().default(false),tags:z.array(z.string().max(60)).max(32).default([])
})).max(1000)}).refine(x=>new Set(x.posts.map(p=>p.slug)).size===x.posts.length&&x.posts.every(p=>p.title.trim()&&x.categories.includes(p.cat)))
export function pack(d:any,replace:Record<string,string>={}){
 const url=(v:string)=>Object.hasOwn(replace,v)?replace[v]:v
 const types=d.types.filter((t:any)=>t.id!=='article'&&d.posts.some((p:any)=>p.type===t.id))
 const profiles=(d.profiles||[]).filter((x:any)=>d.posts.some((p:any)=>p.profiles?.[x.id]))
 return bundle.parse({...(profiles.length?{profiles}:{}),...(types.length?{types}:{}),format:FORMAT,categories:d.cats,media:d.media.map(url),posts:d.posts.map((p:any)=>({...p,...mapRefs(p,(s:string)=>d.media.includes(s)?'litavello:media:'+d.media.indexOf(s):s),state:p.state===2?2:1,img:url(p.img),body:p.body.replace(/src="([^"]+)"/g,(_:string,u:string)=>'src="'+(d.media.includes(u)?'litavello:media:'+d.media.indexOf(u):url(u))+'"')}))})
}
export function restore(doc:any){
 for(const p of doc.posts)Object.assign(p,mapRefs(p,s=>/^litavello:media:\d+$/.test(s)?doc.media[Number(s.split(':')[2])]||'':s))
 for(const p of doc.posts)p.body=p.body.replace(/src="litavello:media:(\d+)"/g,(_:string,i:string)=>'src="'+(doc.media[Number(i)]||'')+'"')
 return doc
}
export function merge(d:any,doc:any,mode='skip',parse=(p:any,id:number)=>({...p,id,time:Date.now()}),actor='root'){
 if(!['skip','update'].includes(mode))throw Error('Неизвестный режим')

 let saved=0,skipped=0,next=Math.max(Date.now(),...d.posts.concat(d.shelved||[]).map((x:any)=>x.id+1))
 for(const t of doc.profiles||[])if(!d.profiles.some((x:any)=>x.id===t.id))d.profiles.push(t)
 for(const t of doc.types||[])if(!d.types.some((x:any)=>x.id===t.id))d.types.push(t)
 const rows=[...d.posts]
 for(const p of doc.posts){
 const idx=rows.findIndex((v:any)=>v.slug===p.slug)
 if(d.shelved?.some((x:any)=>x.slug===p.slug||x.published?.slug===p.slug)){skipped++;continue}
 if(idx>=0&&mode==='skip'){skipped++;continue}
 const row=normalize(d,parse({...p,state:2},idx<0?next++:rows[idx].id))
 saveRevision(d,row,rows[idx],actor,'import')
 if(idx<0)rows.push(row);else rows[idx]=row
 saved++
 }
 d.posts=rows;d.cats=[...new Set([...d.cats,...doc.categories])];d.media=[...new Set([...d.media,...doc.media])]
 return {saved,skipped}
}

export function subset(d:any,selection:any={}){
 const {id,cat,only}=selection
 if(!id&&!cat&&!only)return d
 const posts=only==='categories'?[]:d.posts.filter((p:any)=>(!id||p.id===Number(id))&&(!cat||p.cat===cat))
 const cats=cat?d.cats.filter((v:string)=>v===cat):id?[...new Set(posts.map((p:any)=>p.cat))]:d.cats
 if(!cats.length||id&&!posts.length)throw Object.assign(Error('Выборка не найдена'),{statusCode:404})
 const media=d.media.filter((v:string)=>posts.some((p:any)=>uses(p,v)))
 return {...d,cats,media,posts,files:d.files.filter((f:any)=>media.includes(f.url))}
}
