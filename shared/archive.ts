import {storageDriver} from './storage'
import {articleTitle, roleName, shortLabel as label} from '~~/shared/validation.mjs'
// Explicit export schema. Never serialize a project, account, review or log wholesale.
import {z} from 'zod'
import {suiteSchema} from '~~/extensions/suite'
import {flowSchema,profileSchema} from './channels'
import {contentShape,typeSchema,normalize,mapRefs} from './content'
import {empty,validSlug} from './model'
import {control,prepare,hook,newId,reject} from './policy'

export const archiveVersion='litavello.project/1'
export const maxPacked=24000000,maxExpanded=64000000
const code=z.string().max(50).refine(validSlug)
const picture=(max:number)=>z.string().max(max).refine(s=>!s||/^(?:https:\/\/[^\s]+|[1-8]\.jpg|\/api\/v1\/[a-z0-9-]+\/media\/[a-z0-9-]+|data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+)$/.test(s))
const image=picture(1500000)
const text=z.string().max(400).default('')
const article=z.object({...contentShape,id:z.number().int().positive(),time:z.number().int().nonnegative(),slug:z.string().refine(validSlug),
 title:articleTitle,cat:label,state:z.union([z.literal(1),z.literal(2)]),when:z.string().datetime({offset:true}),tags:z.array(label).max(32).default([]),
 img:image.default(''),alt:text,meta:text,desc:text,og:text,body:z.string().max(400000),noindex:z.boolean().default(false),scheduled:z.boolean().default(false)})
const settings=z.object({
 id:code,name:label,domain:z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
 path:z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/),cats:z.array(label).min(1),rss:z.boolean(),storage:storageDriver,
 paused:z.boolean(),requireReview:z.boolean(),suite:suiteSchema,disabled:z.array(code),uninstalled:z.array(code),
 installed:z.record(code,z.string().max(50)),profiles:z.array(profileSchema),types:z.array(typeSchema),
 roles:z.array(z.object({name:roleName,rights:z.array(z.string())})),flows:z.array(flowSchema),
 hooks:z.array(hook.omit({url:true})),importedLinks:z.array(z.string().max(4096)).default([])
})
const item=z.object({url:image,name:z.string().max(160),alt:text,credit:text,folder:text,src:picture(26666700),created:z.number().optional()})
const heldVersion='litavello.project/2'
const stored=article.extend({published:article.optional(),stage:z.enum(['draft','pending','approved','returned','released']).optional(),
 versions:z.array(z.object({number:z.number().int().positive(),at:z.string().datetime(),data:article})).max(30)})
const schema=z.object({format:z.enum([archiveVersion,heldVersion]),settings,media:z.array(item),
 posts:z.array(stored),shelved:z.array(stored.extend({shelvedAt:z.number().int().positive(),trashedOn:z.number().int().positive().optional()})).optional(),
 trashDays:z.number().int().min(0).max(3650).optional()
})
export function snapshotProject(d:any){
 const media=d.media.map((url:string)=>{
   const f=d.files.find((x:any)=>x.url===url)
   return {url,name:f?.name||'image',alt:f?.alt,credit:f?.credit,folder:f?.folder,created:f?.created,src:url}
 })
 const story=(p:any)=>p.state===3?{...p,state:1,scheduled:true}:p
 const withHistory=(p:any)=>({...story(p),published:p.published?story(p.published):undefined,versions:(d.versions[p.id]||[]).map((v:any)=>({...v,data:story(v.data)}))})
 const posts=d.posts.map(withHistory)
 if(d.shelved?.length||d.trashDays)return schema.parse({format:heldVersion,settings:d,posts,media,shelved:(d.shelved||[]).map(withHistory),trashDays:d.trashDays||0})
 return schema.parse({format:archiveVersion,settings:d,posts,media})
}
export function readArchive(raw:any){
 const doc=schema.parse(raw)
 if(doc.format===heldVersion&&!doc.shelved)reject('Missing article archive')
 const all=[...doc.posts,...(doc.shelved||[])]
 for(const list of [all.map(p=>p.id),all.map(p=>p.slug),doc.media.map(m=>m.url),doc.settings.types.map(t=>t.id),doc.settings.profiles.map(p=>p.id)]){
   if(new Set(list).size!==list.length)reject('Duplicate archive entry')
 }
 if(!doc.settings.types.some(t=>t.id==='article'))reject('Missing article type')
 return doc
}

export async function restoreProject(input:any,target:string,options:any){
 const {settings:s,posts,media,shelved=[],trashDays=0}=readArchive(input)
 const id=code.parse(target)
 const d:any=prepare({...empty(id,s.name,s.domain),...s,id,known:{},author:'Editorial team',providers:options.providers||[],
   hooks:[],roles:[],flows:[],storage:options.storage||s.storage})
 for(const role of s.roles)control(d,{op:'role',value:role},'admin','root',{})
 d.hooks=s.hooks.map(h=>({...h,id:newId(),active:false,url:'https://example.invalid/reconnect',secret:options.secret()}))
 d.flows=s.flows.map(f=>({...f,id:newId(),active:false}))
 const refs=new Map<string,string>()
 for(const file of media){
   if(!file.src||file.src.startsWith('/'))reject('Missing archive media')
   const url=await options.asset(d,file)
   refs.set(file.url,url)
 }
 const replace=(u:string)=>refs.get(u)||u
 const restore=(p:any)=>{
   const data={...p,...mapRefs(p,replace),img:replace(p.img),author:'',
     body:p.body.replace(/(src|href)="([^"]+)"/g,(_:string,key:string,url:string)=>key+'="'+replace(url)+'"')}
   const row=options.parse(article.parse(data),p.id)
   return {...row,time:p.time,writer:'archive',stage:p.state===1?'released':'draft',review:null}
 }
 d.shelved=[]
 d.trashDays=trashDays
 d.trashChangedAt=Date.now()
 for(const p of [...posts,...shelved]){
   const row=normalize(d,restore(p))
   if(p.published)row.published=restore(p.published)
   if(p.state===2&&p.stage==='pending'){row.stage='pending';row.review={by:'archive',note:'',at:p.time}}
   d.versions[row.id]=p.versions.map(v=>({id:newId(),number:v.number,at:v.at,actor:'archive',name:'Import',op:'import',data:restore(v.data)}))
   if('shelvedAt' in p)d.shelved.push({...row,shelvedAt:p.shelvedAt,trashedOn:p.trashedOn})
   else d.posts.push(row)
 }
 d.logs=[];d.pending=[]
 return d
}
