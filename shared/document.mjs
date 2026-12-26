import {parseDocument} from 'htmlparser2'
import {z} from 'zod'

export const documentFormat='litavello.document/1'
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const link=z.string().max(4096).regex(/^(?:https?:\/\/|mailto:|\/(?!\/)|#|[0-9]+\.jpg$)[^\s\\"<>]*$/i)
const attrs=z.object({
  level:z.number().int().min(1).max(6).optional(),textAlign:z.enum(['left','right','center','justify']).nullish(),
  src:link.optional(),href:link.optional(),alt:z.string().nullish(),title:z.string().nullish(),
  colspan:z.number().int().min(1).max(1000).optional(),rowspan:z.number().int().min(1).max(1000).optional(),
  start:z.number().int().min(1).optional(),language:z.string().max(50).nullish()
})
const tags={paragraph:'p',heading:'h2',blockquote:'blockquote',codeBlock:'pre',bulletList:'ul',orderedList:'ol',listItem:'li',horizontalRule:'hr',hardBreak:'br',image:'img',table:'table',tableRow:'tr',tableCell:'td',tableHeader:'th',text:''}
const marks={bold:'strong',italic:'em',underline:'u',strike:'s',code:'code',link:'a',highlight:'mark'}
const mark=z.object({type:z.enum(Object.keys(marks)),attrs:attrs.optional()})
const richNode=z.object({
  type:z.enum(Object.keys(tags)),id:id.optional(),attrs:attrs.optional(),
  text:z.string().optional(),marks:z.array(mark).max(10).optional(),
  get content(){return z.array(richNode).optional()}
})
export const blockModel=z.object({id:id.optional(),kind:z.enum(['paragraph','heading','quote','image','gallery','cta','related','video','file','form','faq','accordion','columns','code','table','list','divider']),text:z.string().max(100000).default(''),url:z.string().max(1500000).default(''),extra:z.string().max(10000).default(''),items:z.array(z.string().max(1500000)).max(30).default([])})
export const documentModel=z.discriminatedUnion('mode',[
 z.object({format:z.literal(documentFormat),mode:z.literal('rich'),content:z.array(richNode).max(6000)}).strict(),
 z.object({format:z.literal(documentFormat),mode:z.literal('blocks'),content:z.array(blockModel).max(100)}).strict()
])
const bad=()=>{throw Object.assign(Error('Invalid or oversized document'),{statusCode:422})}
export function validateDocument(input){
  const queue=[[input,0]]
  let count=0
  while(queue.length){
    const [node,depth]=queue.pop()
    if(depth>54||++count>60000)bad()
    if(node&&typeof node==='object')for(const child of Object.values(node))queue.push([child,depth+1])
  }
  if(new TextEncoder().encode(JSON.stringify(input)??'').length>262144)bad()
  const parsed=documentModel.safeParse(input)
  if(!parsed.success)bad()
  const doc=parsed.data
  const seen=new Set()
  let total=0
  function check(node,parent){
    if(++total>6000)bad()
    if(!parent){
      node.id??=crypto.randomUUID()
      if(seen.has(node.id))bad()
      seen.add(node.id)
    }
    if(doc.mode==='blocks')return
    const {type,attrs:a={},content=[]}=node
    const inline=['text','hardBreak','image']
    if(!parent&&['text','hardBreak','listItem','tableRow','tableCell','tableHeader'].includes(type))bad()
    if(parent){
      const required={bulletList:['listItem'],orderedList:['listItem'],table:['tableRow'],tableRow:['tableCell','tableHeader'],heading:inline,paragraph:inline,codeBlock:['text']}[parent]
      if(required?!required.includes(type):['text','hardBreak','listItem','tableRow','tableCell','tableHeader'].includes(type))bad()
    }
    if(type==='text'?!node.text:node.text!==undefined)bad()
    if(['text','horizontalRule','image','hardBreak'].includes(type)&&content.length)bad()
    if(type==='image'&&(!a.src||/^mailto:/i.test(a.src)))bad()
    if(type==='heading'&&!a.level)bad()
    if(node.marks?.some(m=>m.type==='link'&&!m.attrs?.href))bad()
    content.forEach(n=>check(n,type))
  }
  doc.content.forEach(n=>check(n))
  return doc
}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function render(n){
  const a=n.attrs||{},tag=n.type==='heading'?'h'+a.level:tags[n.type]
  const extra=a.textAlign?' style="text-align: '+a.textAlign+'"':''
  const span=['colspan','rowspan'].map(k=>a[k]>1?' '+k+'="'+a[k]+'"':'').join('')
  const inner=(n.content||[]).map(render).join('')
  let value=n.type==='text'?esc(n.text):n.type==='image'?'<img src="'+esc(a.src)+'" alt="'+esc(a.alt)+'"'+(a.title?' title="'+esc(a.title)+'"':'')+'>':
    ['hr','br'].includes(tag)?'<'+tag+'>':'<'+tag+extra+span+(tag==='ol'&&a.start?' start="'+a.start+'"':'')+'>'+inner+'</'+tag+'>'
  for(const m of [...(n.marks||[])].reverse()){
    const t=marks[m.type]
    value='<'+t+(t==='a'?' href="'+esc(m.attrs.href)+'"'+(m.attrs.title?' title="'+esc(m.attrs.title)+'"':''):'')+'>'+value+'</'+t+'>'
  }
  return value
}
export const richHTML=doc=>doc.content.map(render).join('')
const reverse=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[v,k]))
const names=reverse(tags),styles={...reverse(marks),b:'bold',i:'italic'}
function wrap(list){
  const result=[]
  let group
  for(const n of list){
    if(['text','hardBreak'].includes(n.type)){
      if(!group&&!n.text?.trim()&&n.type==='text')continue
      if(!group){group={type:'paragraph',content:[]};result.push(group)}
      group.content.push(n)
    }else{group=null;result.push(n)}
  }
  return result
}
export function fromHTML(html=''){
  function walk(nodes,active=[],depth=0,pre=false){
    if(depth>25)bad()
    const result=[]
    for(const n of nodes){
      if(n.type==='text'&&n.data){result.push({type:'text',text:n.data,...active.length?{marks:active}:{}});continue}
      if(n.type!=='tag')continue
      const tag=n.name,a=n.attribs||{},heading=/^h[1-6]$/.test(tag),kind=Object.hasOwn(styles,tag)&&styles[tag]
      if(kind){
        const style={type:kind}
        if(kind==='link'&&link.safeParse(a.href).success)style.attrs={href:a.href,...a.title?{title:a.title}:{}}
        result.push(...walk(n.children,pre||kind==='link'&&!style.attrs?active:[...active,style],depth+1,pre))
        continue
      }
      const type=heading?'heading':Object.hasOwn(names,tag)&&names[tag]
      let content=walk(n.children,active,depth+1,pre||tag==='pre')
      if(!type){result.push(...content);continue}
      const attrs={}
      if(heading)attrs.level=+tag[1]
      if(type==='image'){
        if(!link.safeParse(a.src).success)continue
        Object.assign(attrs,{src:a.src,alt:a.alt||'',...a.title?{title:a.title}:{}})
      }
      if(['td','th'].includes(tag))for(const k of ['colspan','rowspan'])if(+a[k]>1&&+a[k]<=1000)attrs[k]=+a[k]
      if(tag==='ol'&&+a.start>=1)attrs.start=+a.start
      const align=a.style?.match(/text-align:\s*(left|right|center|justify)/)?.[1]
      if(align)attrs.textAlign=align
      if(['td','th','li','blockquote'].includes(tag))content=wrap(content)
      if(['ul','ol','table','tr'].includes(tag))content=content.filter(c=>c.type!=='text'||c.text.trim())
      result.push({type,...Object.keys(attrs).length?{attrs}:{},...content.length?{content}:{}})
    }
    return result
  }
  return {format:documentFormat,mode:'rich',content:wrap(walk(parseDocument(html||'').children))}
}
export function documentOf(post){
  if(post.blocks?.length)return {format:documentFormat,mode:'blocks',content:post.blocks.map((b,i)=>({...b,id:b.id||('block-'+i)}))}
  if(post.document?.mode==='rich'&&richHTML(post.document)===post.body)return post.document
  const doc=fromHTML(post.body)
  doc.content.forEach((n,i)=>n.id=post.document?.content?.[i]?.id||('legacy-'+i))
  return doc
}
export function editedDocument(content,previous){
  const used=new Set()
  const old=previous?.mode==='rich'?previous.content:[]
  const nodes=content.map(n=>({...n}))
  const signature=({id,...rest})=>JSON.stringify(rest)
  const slots=new Map()
  for(const item of old){const k=signature(item);if(!slots.has(k))slots.set(k,[]);slots.get(k).push(item.id)}
  for(const n of nodes){n.id=slots.get(signature(n))?.shift();if(n.id)used.add(n.id)}
  nodes.forEach((n,i)=>{if(!n.id)n.id=old[i]?.id&&!used.has(old[i].id)?old[i].id:crypto.randomUUID()})
  return validateDocument({format:documentFormat,mode:'rich',content:nodes})
}
export function exportText(html,markdown){
  function walk(nodes){
    return nodes.map(n=>{
      if(n.type==='text')return n.data
      if(n.type!=='tag')return ''
      const s=walk(n.children),t=n.name,a=n.attribs
      if(t==='br')return '\n'
      if(t==='img')return markdown?'!['+(a.alt||'')+']('+a.src+')':a.alt||''
      if(markdown){
        if(/^h[1-6]$/.test(t))return '#'.repeat(+t[1])+' '+s+'\n\n'
        if(t==='a')return '['+s+']('+a.href+')'
        if(t==='strong')return '**'+s+'**'
        if(t==='em')return '*'+s+'*'
        if(t==='li')return '- '+s.trim()+'\n'
        if(t==='blockquote')return '> '+s.trim()+'\n\n'
        if(t==='code')return '\x60'+s+'\x60'
      }
      if(t==='td'||t==='th')return s+'\t'
      return s+(/^(p|li|tr|h[1-6]|blockquote|pre|figure|hr)$/.test(t)?'\n\n':'')
    }).join('')
  }
  return walk(parseDocument(html||'').children).trim()
}
