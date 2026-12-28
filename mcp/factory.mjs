import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'

import {z} from 'zod'
const {LITAVELLO_URL:base,LITAVELLO_PROJECT:project,LITAVELLO_TOKEN:token,LITAVELLO_WRITE:write}=process.env
if(!base||!project||!token||!(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(project)))throw Error('Set LITAVELLO_URL, LITAVELLO_PROJECT and LITAVELLO_TOKEN')
const url=new URL(base)
if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||base==='http://gateway:3000'&&process.env.MCP_BIND==='0.0.0.0'||url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))throw Error('Use HTTPS or localhost')
export function createServer(){
const server=new McpServer({name:'litavello',version:'0.12.0'})
const call=async(path,method='GET',body)=>{
 const r=await fetch(base.replace(/\/$/,'')+'/api/v2/'+project+'/manage/'+path,{method:method==="UPDATE"?"POST":method,redirect:'error',signal:AbortSignal.timeout(20000),headers:{...(method==="UPDATE"?{"X-HTTP-Method-Override":"UPDATE"}:{}),authorization:'Bearer '+token,'content-type':'application/json'},body:body?JSON.stringify(body):undefined})
 if(!r.ok)throw Error('HTTP '+r.status+' — check rights, current revision and request format')
 return r.json()
}
function tool(name,description,inputSchema,fn,readonly=true){
 server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint:readonly,destructiveHint:false,openWorldHint:false}},async args=>{
 try{return {content:[{type:'text',text:JSON.stringify(await fn(args))}]}}catch(e){return {isError:true,content:[{type:'text',text:e.message.startsWith('HTTP ')?e.message:'Litavello request failed'}]}}
 })
}
const slug=z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),id=z.number().int().positive()
for(const [path,label] of Object.entries({profiles:'Metadata profiles',me:'Current account rights',categories:'Available categories',types:'Field definitions and block layouts',media:'Media metadata and private paths'}))tool('list_'+path,label,{},()=>call(path))
tool('list_posts','Find posts. Defaults to published.',{filters:z.record(z.string(),z.string()).optional()},({filters})=>call('posts?'+new URLSearchParams(filters)))
tool('get_post','Read a post by slug. working=true includes drafts.',{slug,working:z.boolean().optional()},a=>call('posts/'+a.slug+(a.working?'?status=all':'')))
tool('list_versions','Read saved revisions',{id},a=>call('versions/'+a.id))
if(write==='1'){
 const post=z.object({profiles:z.record(z.string(),z.record(z.string(),z.string())),social:z.record(z.string(),z.record(z.string(),z.string())),title:z.string(),slug,cat:z.string(),body:z.string(),type:z.string(),fields:z.record(z.string(),z.unknown()),blocks:z.array(z.record(z.string(),z.unknown())),img:z.string(),alt:z.string(),author:z.string(),tags:z.array(z.string()),meta:z.string(),desc:z.string(),og:z.string(),noindex:z.boolean(),when:z.string().datetime({offset:true}),scheduled:z.boolean()}).partial().strict()
 tool('create_draft','Create a draft only',{post:post.required({title:true,slug:true,cat:true})},a=>call('posts','POST',{...a.post,state:2}),false)
 tool('update_draft','Save a working copy. Pass current version if present.',{slug,post,version:z.string().optional()},a=>call('posts/'+a.slug,'UPDATE',{...a.post,state:2,ifVersion:a.version}),false)
 tool('upload_image','Store a JPEG, PNG or WebP data URL up to 1 MB',{name:z.string(),src:z.string().max(1400000)},a=>call('media','POST',a),false)
 tool('submit_review','Send the specified draft to a second reviewer',{id,version:z.string(),note:z.string().optional()},a=>call('workflow','POST',{...a,op:'submit'}),false)
}
return server
}
