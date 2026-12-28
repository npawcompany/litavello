import {z} from 'zod'
import {entry} from './feed'
import {catalog,enabled,release} from './registry'
import {saveRevision,snapshot} from '../shared/workflow'
import {slugify} from '../shared/model'
import {requireRight,reject} from '../shared/policy'
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function permit(d:any,role:string,id:string){
 const ext=catalog.find(m=>m.id===id)
 if(!ext||!enabled(d,id))reject('Extension disabled',403)
 requireRight(d,role,ext.right)
}
export function extensionChange(d:any,b:any,role:string,actor:string){
 if(b.op==='package'){
 requireRight(d,role,'manage')
 if(!d.suite.marketplace||!catalog.some(m=>m.id===b.id))reject('Unavailable package')
 const remove=b.action==='remove'
 d.uninstalled=d.uninstalled.filter((id:string)=>id!==b.id)
 if(remove){d.uninstalled.push(b.id);delete d.installed[b.id]}
 else {d.installed[b.id]=release;d.disabled=d.disabled.filter((id:string)=>id!==b.id)}
 return {id:b.id}
 }
 if(b.op==='module'){
 requireRight(d,role,'manage')
 if(!catalog.some(m=>m.id===b.id)||typeof b.active!=='boolean')reject('Unknown module')
 const disabled=new Set(d.disabled||[])
 if(b.active)disabled.delete(b.id);else disabled.add(b.id)
 d.disabled=[...disabled];return {id:b.id}
 }
 if(b.op==='plan'){
 permit(d,role,'calendar');requireRight(d,role,'write')
 const p=d.posts.find((p:any)=>p.id===b.id)
 if(!p||p.state===1&&Date.parse(p.when)<=Date.now()||p.stage==='pending'||p.stage==='approved')reject('Locked',409)
 if(p.state===1)requireRight(d,role,'publish')
 const when=z.string().datetime({offset:true}).parse(b.when)
 if(Date.parse(when)<=Date.now())reject('Choose a future time')
 if(!d.versions[p.id]?.length)snapshot(d,p,actor,'save')
 p.when=when;p.scheduled=true;p.time=Date.now()
 snapshot(d,p,actor,'plan')
 return {id:p.id}
 }
 permit(d,role,'feeds')
 if(!d.cats.includes(b.cat))reject('Invalid category')
 const items=z.array(entry).min(1).max(50).parse(b.items)
 d.importedLinks??=[]
 let saved=0,next=Math.max(Date.now(),...d.posts.concat(d.shelved||[]).map((x:any)=>x.id+1))
 for(const a of items){
 if(d.importedLinks.includes(a.link))continue
 const stem=slugify(a.title).slice(0,110).replace(/-+$/,'')||'rss-'+next
 let slug=stem,i=1
 while(d.posts.concat(d.shelved||[]).some((p:any)=>p.slug===slug||p.published?.slug===slug))slug=stem+'-'+(++i)
 const body='<p>'+escape(a.summary)+'</p><p><a href="'+escape(a.link)+'">'+escape(a.link)+'</a></p>'
 const p={id:next++,title:a.title,cat:b.cat,slug,body,author:d.author,state:2,when:new Date().toISOString(),time:Date.now(),type:'article',fields:{},profiles:{},social:{},blocks:[],tags:[],img:'',alt:'',meta:a.title.slice(0,65),desc:a.summary.slice(0,160),og:'',noindex:false,scheduled:false}
 d.posts.unshift(saveRevision(d,p,null,actor,'feedImport'))
 d.importedLinks.unshift(a.link);saved++
 }
 d.importedLinks=d.importedLinks.slice(0,10000)
 return {saved,skipped:items.length-saved}
}
