export default defineEventHandler(async e=>{
 const c=useRuntimeConfig(e)
 const slug=getRouterParam(e,'slug')
 if(slug&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))throw createError({statusCode:404})
 if(!c.litavelloUrl||!c.litavelloProject||!c.litavelloKey)throw createError({statusCode:503})
 const format=getQuery(e).format??(slug?'html':'summary')
 if(!['json','html','summary'].includes(String(format)))throw createError({statusCode:400})
 const endpoint=c.litavelloUrl+'/api/v2/'+c.litavelloProject+'/content/posts'+(slug?'/'+slug:'')
 setHeader(e,'cache-control','no-store')
 try{
 return await $fetch(endpoint,{headers:{authorization:'Bearer '+c.litavelloKey},timeout:4500,redirect:'error',query:slug?{format}:{format,page:Number(getQuery(e).page)||1,limit:format==='summary'?10:5}})
 }catch(err:any){throw createError({statusCode:err.status===404?404:502})}
})
