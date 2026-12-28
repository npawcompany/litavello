import {graphSchema,trace} from '~~/extensions/graph'
import {z} from 'zod'
import {score,plain} from "./scoring"
export const initialProfiles=()=>[{id:'geo',name:'GEO · Генеративный поиск',fields:[{key:'summary',label:'Короткий ответ'},{key:'entities',label:'Ключевые сущности'},{key:'sources',label:'Источники и ссылки'}]},
 {id:'aio',name:'AIO · Оптимизация для ИИ',fields:[{key:'summary',label:'Суть статьи'},{key:'context',label:'Контекст'},{key:'facts',label:'Факты и данные'}]},
 {id:'aeo',name:'AEO · Поиск ответов',fields:[{key:'question',label:'Вопрос читателя'},{key:'answer',label:'Прямой ответ'},{key:'steps',label:'Порядок действий'}]}]
const key=z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/).refine(s=>!Object.hasOwn(Object.prototype,s))
const name=z.string().trim().min(1).max(80)
export const profileSchema=z.object({id:key,name,fields:z.array(z.object({key,label:name})).min(1).max(20)}).refine(p=>new Set(p.fields.map(f=>f.key)).size===p.fields.length)
const card=z.object({title:z.string().max(200).optional(),description:z.string().max(500).optional(),image:z.string().max(1500000).optional(),alt:z.string().max(400).optional()})
export const extraShape={profiles:z.record(key,z.record(key,z.string().max(4000))).default({}),social:z.object({og:card.optional(),vk:card.optional(),telegram:card.optional(),twitter:card.optional()}).strict().default({})}
export function cards(d:any,p:any,cdn=''){
 const url='https://'+d.domain+d.path+p.slug
 const make=(k:string)=>{
 const c=p.social?.[k]||{},g=p.social?.og||{}
 let image=(c.image||g.image||p.img||'').replace('/api/v1/'+d.id+'/media/',cdn+'/api/litavello-media/')
 if(image.startsWith('/api/litavello-media/'))image='https://'+d.domain+image
 return {title:c.title||g.title||p.og||p.meta||p.title,description:c.description||g.description||p.desc||plain(p.body).slice(0,160),image:image.startsWith('https://')?image:undefined,alt:c.alt||g.alt||p.alt,url:k==='vk'||k==='telegram'?url+'?card='+k:url,type:'article'}
 }
 return {og:make('og'),twitter:make('twitter'),telegram:make('telegram'),vk:make('vk')}
}
const basic=z.object({name,active:z.boolean(),event:z.enum(['post.published','post.updated']),mode:z.enum(['all','any']),conditions:z.array(z.object({field:z.enum(['cat','tag','type','title','score','author']),value:name})).max(12),targets:z.array(z.enum(['vk','telegram'])).min(1).max(2).transform(x=>[...new Set(x)])})
export const flowSchema=z.union([
 z.object({name,active:z.boolean(),event:z.enum(['post.published','post.updated','cron']),graph:graphSchema}).refine(v=>v.event!=='cron'||!!v.graph.nodes.find(n=>n.kind==='start')?.schedule).transform(f=>({...f,targets:f.graph.nodes.map(n=>n.kind).filter(k=>['telegram','vk','log','http'].includes(k))})),
 basic.extend({graph:z.never().optional()})
])
export function routeTime(f:any,p:any){return f.graph?trace(f.graph,p,score(p)).outputs[f.url]:undefined}
export function fits(f:any,p:any){
 if(f.graph)return routeTime(f,p)!==undefined
 const results=f.conditions.map((c:any)=>c.field==='tag'?p.tags?.includes(c.value):c.field==='score'?score(p)>=Number(c.value):c.field==='title'?p.title.toLowerCase().includes(c.value.toLowerCase()):c.field==='type'?(p.type||'article')===c.value:p[c.field]===c.value)
 return !results.length||(f.mode==='all'?results.every(Boolean):results.some(Boolean))
}
export function routes(d:any){
 return d.flows.flatMap((f:any)=>f.targets.map((k:string)=>({...f,id:f.id+':'+k,name:f.name+' · '+k,url:k,tries:4,delay:30})))
}
