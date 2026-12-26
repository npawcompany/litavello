export default defineEventHandler(async e=>{
 const c=useRuntimeConfig(e)
 const xml=await $fetch(c.litavelloUrl+'/api/v2/'+c.litavelloProject+'/content/rss.xml',{headers:{authorization:'Bearer '+c.litavelloKey},responseType:'text',redirect:'error',timeout:4500})
 setHeader(e,'content-type','application/rss+xml; charset=utf-8')
 return xml
})
