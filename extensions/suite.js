import {z} from 'zod'
export const locale=z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/)
export const suiteSchema=z.object({
 languages:z.array(locale).min(1).max(40).refine(a=>new Set(a).size===a.length).default(['en','ru']),
 monitor:z.array(z.object({source:z.string().min(1),category:z.string().min(1),minutes:z.number().int().min(5).max(43200),limit:z.number().int().min(1).max(50).default(10)}).strict()).max(25).default([]),
 notices:z.array(z.enum(['review','scheduled','failure','rss','release'])).default(['review','scheduled','failure','rss','release']),
 channels:z.array(z.string().regex(/^[a-z0-9_-]{1,25}$/)).min(1).max(20).default(['website','telegram','vk','rss']),
 retention:z.number().int().min(1).max(365).default(90),
 marketplace:z.boolean().default(true)
}).strict()
export function track(d,b,post){
 const {event,channel}=z.object({event:z.enum(['view','click']),channel:z.string().refine(c=>d.suite.channels.includes(c))}).parse(b)
 const day=new Date().toISOString().slice(0,10)
 let row=d.metrics.find(r=>r.day===day&&r.id===post.id&&r.channel===channel)
 if(!row){row={day,id:post.id,channel,view:0,click:0};d.metrics.unshift(row)}
 row[event]++
 d.metrics=d.metrics.filter(r=>Date.parse(r.day)>=Date.parse(day)-(d.suite.retention-1)*86400000)
 return {recorded:true}
}
export function report(d){
 const out=[]
 const add=(type,id,title,at,post)=>{if(d.suite.notices.includes(type))out.push({type,id:type+'-'+id,title,at,post})}
 for(const p of d.posts){
 if(p.stage==='pending')add('review',p.id+'-'+p.time,p.title,p.time,p)
 if(p.state===1&&Date.parse(p.when)>Date.now())add('scheduled',p.id+'-'+p.when,p.title,p.when,p)
 if(p.state===1&&Date.parse(p.when)<=Date.now())add('release',p.id+'-'+p.when,p.title,p.when,p)
 }
 for(const j of d.pending||[])if(j.failed)add('failure',j.item.id,j.name||j.item.event,j.item.at)
 for(const [source,v] of Object.entries(d.polls||{}))add(v.error?'failure':'rss',source+v.at,source+(v.error?'':' · +'+v.saved),v.at)
 return out.sort((a,b)=>+new Date(b.at)-+new Date(a.at))
}
