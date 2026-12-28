import {reading} from '../../shared/reading'
import {documentOf,exportText} from '../../shared/document.mjs'
import {sessionRedis} from './redisSessions'
import {createHash} from 'node:crypto'
import {gzip} from 'node:zlib'
import {promisify} from 'node:util'
import {z} from 'zod'
import {articleContent,articleFields} from '../../shared/article.mjs'
import {feed,plain,canonical} from '../../shared/model'
import {listPosts} from '../../shared/policy'
import {getHeader,getQuery,setHeader,setResponseStatus} from 'h3'

const zip = promisify(gzip)
const formats = z.enum(['summary','json','html','legacy','document','markdown','text'])
const failRead = (statusCode:number,message:string):never=>{ throw Object.assign(Error(message),{statusCode}) }
const budget = 1024 * 1024

export async function deliverPosts(e:any,d:any,id:string|undefined,role:string,site:boolean,seoAllowed=true) {
  const {format:requested,...query}=getQuery(e)
  const format=formats.parse(requested ?? (site ? (id?'html':'summary') : 'legacy'))
  if (id) Object.assign(query,{slug:id,limit:'1',page:'1'})
  else if (site || requested) {
    const max=format==='summary'?30:5
    query.limit=z.coerce.number().int().min(1).max(max).parse(query.limit??Math.min(max,10)).toString()
  }
  if(site)query.status='published'
  const cdn=site?(process.env.LITA_MEDIA_CDN_URL||'').replace(/\/+$/,''):''
  const redis=site?sessionRedis():undefined
  const ttl=Number(process.env.LITA_CACHE_SECONDS||0)
  // Only cache the bounded, unfiltered request shapes. Check access on every hit.
  const cacheable=redis&&ttl>0&&Object.keys(getQuery(e)).every(k=>k==='format')
  const now=Date.now()
  const due=cacheable?d.posts.filter((p:any)=>Date.parse(p.when)<=now).length:0
  const key=cacheable?(process.env.LITA_REDIS_PREFIX||'litavello')+':content:0.11:'+
    createHash('sha256').update(JSON.stringify([d.id,d.rev,role,id,format,due,seoAllowed,cdn])).digest('hex'):''
  if(site)setHeader(e,'x-litavello-cache',key?'miss':'off')
  if(key&&redis){
    const cached=await redis.getBuffer(key).catch(()=>null)
    if(cached){
      setHeader(e,'x-litavello-cache','hit')
      return sendContent(e,cached)
    }
  }
  let remaining=budget
  const project=(p:any)=>{
    if (format==='summary') {
      const cover=p.img?.startsWith('data:') ? '' : p.img?.replace('/api/v1/'+d.id+'/media/',cdn+'/api/litavello-media/')
      return {...reading(p.body),id:p.id,slug:p.slug,title:p.title,type:p.type||'article',locale:p.locale||d.suite.languages[0],
        category:p.cat,url:canonical(d,p),cover,alt:p.alt,
        ...(typeof query.fields==='string'&&query.fields.split(',').includes('tags')?{tags:p.tags||[]}:{}),
        publishedAt:p.when,updatedAt:new Date(p.time).toISOString(),
        ...(seoAllowed?{seo:{description:p.desc||plain(p.body.slice(0,2048)).slice(0,160)}}:{})}
    }
    const f:any=feed(d,p,cdn)
    if(!seoAllowed){delete f.seo;delete f.profiles;delete f.social;delete f.score}
    if (format==='legacy') return f
    if (format==='document') {
      // Use project media paths for management round trips and public paths for delivery.
      f.document=documentOf(p)
      if(site){
        f.document=structuredClone(f.document)
        const rewrite=(s:string)=>s.replaceAll('/api/v1/'+d.id+'/media/',cdn+'/api/litavello-media/')
        function visit(n:any){
          if(n.attrs?.src)n.attrs.src=rewrite(n.attrs.src)
          if(n.attrs?.href)n.attrs.href=rewrite(n.attrs.href)
          n.content?.forEach(visit)
          n.marks?.forEach(visit)
        }
        if(f.document.mode==='blocks')f.document.content.forEach((b:any,i:number)=>Object.assign(b,f.blocks[i]))
        else f.document.content.forEach(visit)
      }
      delete f.html
    }
    if(format==='markdown'||format==='text'){f[format]=exportText(f.html,format==='markdown');delete f.html}
    if (format==='json') {
      f.content=articleContent(f)
      if (Object.keys(f.fields).length) f.fields=articleFields(f.fields,d.types.find((t:any)=>t.id===f.type)?.fields)
      else delete f.fields
      delete f.html
    }
    delete f.blocks
    delete f.social
    return f
  }
  const result=listPosts(d,query,role, project, !id && format!=="summary" && (site||requested) ? (row:any)=>{
    remaining-=Buffer.byteLength(JSON.stringify(row))+1
    if(remaining<0)failRead(413,'Response too large. Request fewer articles or select fields.')
  }:undefined)
  const output=id ? result.items[0]||failRead(404,'Not found') : result
  if(!site)return output
  const body=Buffer.from(JSON.stringify(output))
  if(body.length>budget)failRead(413,'Response too large. Select fields.')
  if(key&&redis)await redis.set(key,body,'EX',ttl).catch(()=>{})
  return sendContent(e,body)
}

async function sendContent(e:any,body:Buffer){
  const etag='W/"'+createHash('sha256').update(body).digest('base64url')+'"'
  setHeader(e,'etag',etag)
  setHeader(e,'cache-control','private, no-cache')
  setHeader(e,'vary','Authorization, Accept-Encoding')
  if(getHeader(e,'if-none-match')?.split(',').some(t=>t.trim()===etag||t.trim()==='*')){
    setResponseStatus(e,304)
    return null
  }
  setHeader(e,'content-type','application/json; charset=utf-8')
  const supportsGzip=getHeader(e,'accept-encoding')?.split(',').some(v=>/^\s*gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0?\.\d*[1-9]\d*))?\s*$/i.test(v))
  if(body.length>=1024&&supportsGzip){
    const compressed=await zip(body,{level:4})
    if(compressed.length<body.length){setHeader(e,'content-encoding','gzip');return compressed}
  }
  return body
}
