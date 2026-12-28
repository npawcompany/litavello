import {management} from './management.mjs'
import {mapArticle} from './content.mjs'
export {mapArticle,mapContent,renderDocument} from './content.mjs'

export function litavello({url,project,token,client,trustedHttpOrigin,mediaPath='/api/litavello-media/',format='json',pageSize=10,content={},cacheEntries=0}) {
  if(typeof window!=='undefined')throw Error('Use a server proxy')
  const origin=new URL(url)
  const loopback=['localhost','127.0.0.1','[::1]'].includes(origin.hostname)
  // Opt in to a single Compose service and port. Never infer trust from the request.
  const internal=origin.origin===trustedHttpOrigin&&/^[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(origin.hostname)
  if(origin.username||origin.password||!(origin.protocol==='https:'||origin.protocol==='http:'&&(loopback||internal))||(!token&&!client)||!!token&&!!client||!/^[a-z0-9-]+$/.test(project))throw Error('Invalid connection')
  if(!Number.isInteger(cacheEntries)||cacheEntries<0||cacheEntries>32)throw RangeError('cacheEntries must be 0–32')
  let grant,exchange
  async function getCredential(){
    if(!client)return typeof token==='function'?await token():token
    if(grant&&Date.now()<grant.refresh)return grant.access_token
    if(!exchange)exchange=(async()=>{
      const secret=typeof client.secret==='function'?await client.secret():client.secret
      const body=new URLSearchParams({grant_type:'client_credentials'})
      if(client.scopes)body.set('scope',client.scopes.join(' '))
      const response=await fetch(origin.origin+'/api/oauth-token',{method:'POST',cache:'no-store',redirect:'error',
        signal:AbortSignal.timeout(10000),body,headers:{authorization:'Basic '+Buffer.from(project+'.'+client.service+':'+secret).toString('base64')}})
      if(!response.ok)throw Object.assign(Error('OAuth HTTP '+response.status),{status:response.status})
      const result=await response.json()
      grant={...result,refresh:Date.now()+Math.max(0,result.expires_in-30)*1000}
      return grant.access_token
    })().finally(()=>{exchange=undefined})
    return exchange
  }
  if(!/^\/(?:[a-z0-9_-]+\/)+$/i.test(mediaPath))throw Error('Invalid media path')
  const mediaValue=v=>typeof v==='string'&&/^\/api\/litavello-media\/[a-z0-9-]+$/.test(v)?mediaPath+v.slice(v.lastIndexOf('/')+1):v
  function rewrite(value){
    if(mediaPath==='/api/litavello-media/'||!value||typeof value!=='object')return
    for(const [k,v] of Object.entries(value)){
      if(['cover','image','src','url','href'].includes(k))value[k]=mediaValue(v)
      if(k==='items'&&Array.isArray(v))value[k]=v.map(mediaValue)
      if(k==='html'&&typeof v==='string')value[k]=v.replaceAll('src="/api/litavello-media/','src="'+mediaPath)
      if(v&&typeof v==='object')rewrite(v)
    }
  }
  const cache=new Map()
  async function request(path,query={},body,method='GET'){
    const target=origin.origin+'/api/v2/'+project+'/'+path+'?'+new URLSearchParams(query)
    const useCache=cacheEntries>0&&method==='GET'&&path.startsWith('content/posts')
    const cached=useCache&&cache.get(target)
    const res=await fetch(target,{method:method==='UPDATE'?'POST':method,headers:{
      ...(method==='UPDATE'?{'X-HTTP-Method-Override':'UPDATE'}:{}),
      ...(cached?{'If-None-Match':cached.tag}:{}),
      authorization:'Bearer '+await getCredential(),'content-type':'application/json'
    },redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify(body)})
    if(cached&&res.status===304)return structuredClone(cached.data)
    if(!res.ok){if([401,403].includes(res.status))grant=undefined;cache.delete(target);throw Object.assign(Error('Litavello HTTP '+res.status),{status:res.status})}
    if(path.endsWith('.xml'))return res.text()
    const data=await res.json()
    if(path.startsWith('content/posts'))rewrite(data)
    const tag=res.headers.get('etag')
    if(useCache&&tag){
      cache.delete(target)
      if(cache.size>=cacheEntries)cache.delete(cache.keys().next().value)
      cache.set(target,{tag,data:structuredClone(data)})
    }
    return data
  }
  const safe=s=>{if(typeof s!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))throw Error('Invalid slug');return s}
  const api={
    manage:management(request,safe),
    async media(id){
      const res=await fetch(origin.origin+'/api/v2/'+project+'/content/media/'+safe(id),{
        redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),
        headers:{authorization:'Bearer '+await getCredential()}
      })
      if(!res.ok)throw Object.assign(Error('Media HTTP '+res.status),{status:res.status})
      return res
    },
    track:(slug,event,channel)=>request('manage/analytics',{},{slug,event,channel},'POST'),
    analytics:()=>request('manage/analytics'),
    async posts(q={}){
      const {format:mode='summary',limit=mode==='summary'?pageSize:Math.min(5,pageSize),...query}=q
      const result=await request('content/posts',{format:mode,limit,...query})
      if(mode==='json')result.items=result.items.map(item=>mapArticle(item,content))
      return result
    },
    async *pages(q={}){
      let page=q.page??1
      if(!Number.isSafeInteger(page)||page<1)throw RangeError('Invalid page')
      let end=Infinity
      while(page<=end){
        const result=await api.posts({...q,page})
        if(result.page!==page||!(result.limit>0)||!Number.isSafeInteger(result.total))throw Error('Invalid page response')
        end=Math.min(end,Math.ceil(result.total/result.limit))
        if(!result.items.length)return
        yield result
        page++
      }
    },
    async post(slug,query={}){
      return mapArticle(await request('content/posts/'+safe(slug),{format,...query}),content)
    },
    document:async slug=>(await request('content/posts/'+safe(slug),{format:'document',fields:'document'})).document,
    editable:async slug=>(await request('manage/posts/'+safe(slug),{format:'document',status:'all',fields:'document'})).document,
    saveDocument:(slug,document,metadata={})=>request('manage/posts/'+safe(slug),{},{...metadata,document},'UPDATE'),
    rss:q=>request('content/rss.xml',q),
    categories:()=>request('content/categories'),
    profiles:()=>request('manage/profiles'),
    draft:(data,slug)=>request('manage/posts'+(slug?'/'+safe(slug):''),{},{...data,state:2},slug?'UPDATE':'POST')
  }
  return api
}
