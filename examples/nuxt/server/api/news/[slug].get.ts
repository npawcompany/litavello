export default defineEventHandler(async e=>{
 const c=useRuntimeConfig(e)
 const slug=getRouterParam(e,'slug')
 if(slug&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))throw createError({statusCode:404})
 if(!c.litavelloUrl||!c.litavelloProject||!c.litavelloKey)throw createError({statusCode:503})
 const endpoint=c.litavelloUrl+'/api/v2/'+c.litavelloProject+'/content/posts'+(slug?'/'+slug:'')
 setHeader(e,'cache-control','no-store')
 try{
 return await $fetch(endpoint,{headers:{authorization:'Bearer '+c.litavelloKey},timeout:4500,redirect:'error',query:slug?{}:{page:Number(getQuery(e).page)||1,limit:10}})
 }catch(err:any){throw createError({statusCode:err.status===404?404:502})}
})
