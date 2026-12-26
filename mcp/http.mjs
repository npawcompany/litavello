import {createServer} from './factory.mjs'
import {createServer as listen} from 'node:http'
import {timingSafeEqual} from 'node:crypto'
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js'
const {MCP_ACCESS_TOKEN:key,MCP_PORT:port='3100',MCP_HOST:host='127.0.0.1:'+port,MCP_ORIGIN:origin}=process.env
if(!key||key.length<32||key===process.env.LITAVELLO_TOKEN)throw Error('Set separate MCP_ACCESS_TOKEN')
const expected=Buffer.from('Bearer '+key)
listen(async(req,res)=>{
 const end=code=>res.writeHead(code).end()
 if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==origin)return end(403)
 if(req.url!=='/mcp')return end(404)
 const auth=Buffer.from(req.headers.authorization||'')
 if(auth.length!==expected.length||!timingSafeEqual(auth,expected))return end(401)
 if(req.method!=='POST'){res.setHeader('Allow','POST');return end(405)}
 const server=createServer(),transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true})
 res.on('close',()=>server.close().catch(()=>{}))
 try{await server.connect(transport);await transport.handleRequest(req,res)}catch{if(!res.headersSent)end(500);else res.end()}
}).listen(Number(port),process.env.MCP_BIND||'127.0.0.1')
