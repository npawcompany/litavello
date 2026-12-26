import {cards} from '../../shared/channels'
function config(project:string){
 try{return JSON.parse(process.env.LITA_CHANNELS||'{}')[project]||{}}catch{return {}}
}
export function connected(project:string){
 const {telegram:t,vk:v}=config(project)
 return [...(t?.token&&t.chat?['telegram']:[]),...(v?.token&&/^[1-9]\d*$/.test(v.group)&&v.version?['vk']:[])]
}
export async function deliver(d:any,job:any,p:any,payload?:any){
 const k=job.url,c=config(d.id)[k],card=cards(d,p)[k as 'telegram'|'vk']
 const message=payload?.message||payload?.ai||card.title+'\n\n'+card.description
 const tg=k==='telegram'
 const url=tg?'https://api.telegram.org/bot'+c.token+'/sendMessage':'https://api.vk.com/method/wall.post'
 const body=tg?JSON.stringify({chat_id:c.chat,text:message+'\n'+card.url,link_preview_options:{url:card.url,prefer_large_media:true}}):new URLSearchParams({owner_id:'-'+c.group,from_group:'1',message,attachments:card.url,access_token:c.token,v:c.version,guid:job.item.id})
 const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':tg?'application/json':'application/x-www-form-urlencoded'},body})
 const data=await r.json()
 return r.ok&&(tg?data.ok===true:!!data.response?.post_id)
}
export function syndicate(d:any,items:any[]){
 const x=(s:string)=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>'+x(d.name)+'</title><link>https://'+d.domain+d.path+'</link><description>'+x(d.name)+' · Новости</description>'+items.map(p=>'<item><guid isPermaLink="false">'+d.id+'-'+p.id+'</guid><title>'+x(p.title)+'</title><link>'+x(p.url)+'</link><pubDate>'+new Date(p.publishedAt).toUTCString()+'</pubDate><category>'+x(p.category)+'</category><description>'+x(p.seo.description)+'</description>'+(p.seo.og.image?'<media:thumbnail url="'+x(p.seo.og.image).replaceAll('"','&quot;')+'"/>':'')+'</item>').join('')+'</channel></rss>'
}
