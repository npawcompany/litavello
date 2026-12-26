import {SaxesParser} from 'saxes'
import {z} from 'zod'
export const entry=z.object({title:z.string().trim().min(1).max(300),link:z.string().max(1500).refine(v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password}catch{return false}}),summary:z.string().max(8000),date:z.string().max(100)})
export function feedItems(xml){
 if(typeof xml!=='string'||xml.length>2000000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('XML')
 const parser=new SaxesParser(),stack=[],items=[],seen=new Set()
 let item,at=0,root=''
 const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
 parser.on('opentag',tag=>{
 const name=tag.name.toLowerCase().split(':').pop()
 if(!stack.length)root=name
 if(stack.length>48)throw Error('depth')
 stack.push(name)
 if(!item&&['item','entry'].includes(name)){item={};at=stack.length}
 else if(item&&stack.length===at+1&&name==='link'&&tag.attributes.href&&(!tag.attributes.rel||tag.attributes.rel==='alternate'))item.link=tag.attributes.href
 })
 function text(s){if(item&&stack.length>at&&['title','summary','description','encoded','content','pubdate','published','updated','link'].includes(stack[at]))item[stack[at]]=(item[stack[at]]||'')+s}
 parser.on('text',text);parser.on('cdata',text);parser.on('closetag',()=>{
 if(item&&stack.length===at){
 const a=item;item=null
 if(items.length<100)try{
 const url=new URL(a.link.trim());url.hash=''
 for(const k of [...url.searchParams.keys()])if(/^utm_/i.test(k))url.searchParams.delete(k)
 const result=entry.safeParse({title:strip(a.title).slice(0,300),summary:strip(a.description||a.summary||a.encoded||a.content).slice(0,8000),date:strip(a.pubdate||a.published||a.updated).slice(0,100),link:url.href})
 if(result.success&&!seen.has(url.href)){seen.add(url.href);items.push(result.data)}
 }catch{}
 }
 stack.pop()
 })
 parser.write(xml).close()
 if(!['rss','feed','rdf'].includes(root))throw Error('feed')
 return items
}
