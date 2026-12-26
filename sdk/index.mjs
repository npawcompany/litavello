export function litavello({url,project,token}){
 if(typeof window!=='undefined')throw Error('Use a server proxy')
 const origin=new URL(url)
 if(!(origin.protocol==='https:'||origin.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(origin.hostname))||!token||!/^[a-z0-9-]+$/.test(project))throw Error('Invalid connection')
 async function request(path,query={},body,method='GET'){
 const res=await fetch(origin.origin+'/api/v2/'+project+'/'+path+'?'+new URLSearchParams(query),{method:method==="UPDATE"?"POST":method,headers:{...(method==="UPDATE"?{"X-HTTP-Method-Override":"UPDATE"}:{}),authorization:'Bearer '+token,'content-type':'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify(body)})
 if(!res.ok)throw Object.assign(Error('Litavello HTTP '+res.status),{status:res.status})
 return path.endsWith('.xml')?res.text():res.json()
 }
 const safe=s=>{if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))throw Error('Invalid slug');return s}
 return {track:(slug,event,channel)=>request('manage/analytics',{},{slug,event,channel},'POST'),analytics:()=>request('manage/analytics'),posts:q=>request('content/posts',q),post:s=>request('content/posts/'+safe(s)),rss:q=>request('content/rss.xml',q),categories:()=>request('content/categories'),profiles:()=>request('manage/profiles'),draft:(data,slug)=>request('manage/posts'+(slug?'/'+safe(slug):''),{},{...data,state:2},slug?'UPDATE':'POST')}
}
