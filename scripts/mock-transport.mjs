// Test-only capture of the outgoing webhook. No network request is sent.
import {appendFileSync,writeFileSync} from 'node:fs'
const original=globalThis.fetch
globalThis.fetch=async (url,options)=>{
 if(url==='https://mail.example/send'){
  const message=JSON.parse(options.body)
  if(options.headers.authorization!=='Bearer fixture'||options.redirect!=='error')throw Error('Invalid mail request')
  if(message.to[0]==='failed@example.org')return new Response(null,{status:503})
  writeFileSync('invite.json',options.body)
  return new Response(null,{status:202})
 }
 if(url==='https://destination.example/test'){writeFileSync('outbound.json',options.body);return new Response(null,{status:204})}
 if(url==='https://feeds.example/news')return new Response('<rss version="2.0"><channel><item><title>News &amp; facts</title><link>https://example.org/story?utm_source=test</link><description><![CDATA[<b>First</b>]]></description></item></channel></rss>')
 if(url==='https://ai.example/chat')return Response.json({choices:[{message:{content:'Editorial suggestion'}}]})
 if(url==='https://hooks.example/notify'){appendFileSync('delivery-ids.txt',JSON.parse(options.body).id+'\n');writeFileSync('delivery.json',JSON.stringify({body:options.body,headers:options.headers}));if(JSON.parse(options.body).event==="test")await new Promise(r=>setTimeout(r,850));return new Response(null,{status:204})}
 if(String(url).startsWith('https://api.telegram.org/')||String(url).startsWith('https://api.vk.com/')){
 const tg=String(url).includes('telegram')
 writeFileSync(tg?'tg.txt':'vk.txt',String(options.body))
 return Response.json(tg?{ok:true}:{response:{post_id:12}})
 }
 return original(url,options)
}
