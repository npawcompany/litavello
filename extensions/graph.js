import {Cron} from 'croner'
export function nextTime(pattern,from=new Date()){
 if(!pattern||pattern.trim().split(/\s+/).length!==5)throw Error('Cron')
 const run=new Cron(pattern,{timezone:'UTC',paused:true}).nextRun(from)
 if(!run)throw Error('Cron')
 return run.getTime()
}
export function projectJSON(template,vars){
 const spec=JSON.parse(template)
 if(!spec||Array.isArray(spec)||typeof spec!=='object')throw Error('Object required')
 return JSON.parse(JSON.stringify(spec,(_,v)=>typeof v==='string'?v.replace(/\{\{(\w+)\}\}/g,(_,k)=>{
 if(!Object.hasOwn(vars,k))throw Error('Variable')
 return String(vars[k])
 }):v))
}
import {z} from 'zod'
const id=z.string().regex(/^[a-z][a-z0-9-]{0,49}$/)
const node=z.object({
 id,kind:z.enum(['start','if','wait','ai','map','http','telegram','vk','log']),
 x:z.number().min(-20000).max(20000),y:z.number().min(-20000).max(20000),
 schedule:z.string().max(90).optional(),alias:z.string().max(60).optional(),template:z.string().max(3000).optional(),
 field:z.enum(['cat','tag','type','title','author','score']).optional(),
 value:z.string().trim().max(150).optional(),minutes:z.number().int().min(1).max(10080).optional()
})
export const graphSchema=z.object({nodes:z.array(node).min(2).max(32),edges:z.array(z.object({source:id,target:id,port:z.enum(['yes','no'])})).min(1).max(48)}).superRefine((g,ctx)=>{
 const nodes=new Map(g.nodes.map(n=>[n.id,n]))
 const bad=message=>ctx.addIssue({code:'custom',message})
 const start=g.nodes.filter(n=>n.kind==='start')
 if(nodes.size!==g.nodes.length||start.length!==1)return bad('start')
 const seen=new Set(),visiting=new Set(),actions=new Set()
 for(const e of g.edges)if(!nodes.has(e.source)||!nodes.has(e.target)||nodes.get(e.target).kind==='start')return bad('link')
 function visit(n){
  if(visiting.has(n.id))return bad('cycle')
  if(seen.has(n.id))return
  seen.add(n.id);visiting.add(n.id)
  const children=g.edges.filter(e=>e.source===n.id)
  if(n.kind==='if'&&(!n.field||!n.value||n.field==='score'&&(!/^\d+$/.test(n.value)||+n.value>100)))bad('condition')
  if(n.kind==='wait'&&!n.minutes)bad('delay')
  if(n.kind==='start'&&n.schedule!==undefined)try{nextTime(n.schedule)}catch{bad('schedule')}
  if(n.kind==='map')try{projectJSON(n.template,{title:'',url:'',slug:'',summary:'',category:'',id:'',event:'',ai:''})}catch{bad('template')}
  if(['http','ai'].includes(n.kind)&&!n.alias)bad('alias')
  if(['log','telegram','vk','http'].includes(n.kind)){
   if(children.length||actions.has(n.kind))bad('action')
   actions.add(n.kind)
  }else if(!children.length)bad('end')
  for(const e of children){
   if(n.kind!=='if'&&e.port==='no')bad('port')
   visit(nodes.get(e.target))
  }
  visiting.delete(n.id)
 }
 visit(start[0])
 if(seen.size!==nodes.size||!actions.size)bad('orphan')
 if(new Set(g.edges.map(e=>[e.source,e.target,e.port].join(':'))).size!==g.edges.length)bad('duplicate')
})
export function trace(g,p,seo){
 const visited=new Map(),outputs={},paths={},edges=[]
 const queue=[[g.nodes.find(n=>n.kind==='start'),0,[]]]
 while(queue.length){
  queue.sort((a,b)=>a[1]-b[1])
  const [n,time,path]=queue.shift()
  if(!n||visited.has(n.id))continue
  visited.set(n.id,time)
  if(['telegram','vk','log','http'].includes(n.kind)){paths[n.kind]=[...path,n];outputs[n.kind]=time;continue}
  const ok=n.kind!=='if'||(n.field==='score'?seo>=+n.value:n.field==='tag'?p.tags?.includes(n.value):n.field==='type'?(p.type||'article')===n.value:n.field==='title'?p.title.toLowerCase().includes(n.value.toLowerCase()):p[n.field]===n.value)
  for(const e of g.edges)if(e.source===n.id&&e.port===(ok?'yes':'no')){
   edges.push(e);queue.push([g.nodes.find(a=>a.id===e.target),time+(n.kind==='wait'?n.minutes:0),[...path,n]])
  }
 }
 return {steps:[...visited.keys()],edges,outputs,paths}
}
