import {loopbackPorts} from './loopback-ports.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const [port]=await loopbackPorts()
const root=process.cwd(),cwd=mkdtempSync(join(tmpdir(),'litavello-flow-')),host='http://127.0.0.1:'+port
const project=JSON.parse(readFileSync('deploy/projects.example.json'))[0]
const flow=JSON.parse(readFileSync('deploy/workflow.example.json'))
flow.active=true;flow.event='post.published';delete flow.graph.nodes[0].schedule
project.flows=[flow];project.requireReview=false
project.suite.monitor=[{source:'News',category:'News',minutes:5,limit:5}]
const env={PATH:process.env.PATH,LITA_VALIDATE:'1',LITA_WORKER_MS:'500',PORT:port,HOST:'127.0.0.1',NUXT_APP_SECRET:randomBytes(32).toString('hex'),LITA_ADMIN:randomBytes(32).toString('hex'),LITA_PROJECTS:JSON.stringify([project]),LITA_EXTENSIONS:JSON.stringify({alpha:{feeds:{News:'https://feeds.example/news'},agents:{editor:{url:'https://ai.example/chat',model:'demo'}},destinations:{refresh:{url:'https://destination.example/test'}}}})}
const proc=spawn(process.execPath,['--import',root+'/scripts/mock-transport.mjs',root+'/.output/server/index.mjs'],{env,cwd,stdio:'inherit'})
let queue
let cookie=''
async function run(b){
 const r=await fetch(host+'/api/console',{method:'POST',headers:{'x-litavello':'console','content-type':'application/json',cookie},body:JSON.stringify({project:'alpha',...b})})
 assert.equal(r.status,200)
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
try{
 for(let i=0;i<100;i++){try{if((await fetch(host)).ok)break}catch{}await wait(100)}
 queue=spawn(process.execPath,['--import',root+'/scripts/mock-transport.mjs',root+'/worker/index.mjs'],{env,cwd,stdio:'inherit'})
 if(queue.exitCode!==null)throw Error('Worker failed')
 await run({op:'login',login:'admin',password:env.LITA_ADMIN})
 let d
 for(let i=0;i<120;i++){d=(await run({op:'load'})).projects[0];if(d.polls?.News?.saved)break;await wait(150)}
 assert.equal(d.polls.News.saved,1);assert.equal(d.posts[0].state,2)
 const post={...d.posts[0],title:'Test',slug:'test',state:1}
 await run({op:'save',rev:d.rev,post,id:post.id})
 for(let i=0;i<50&&!existsSync(cwd+'/outbound.json');i++)await wait(100)
 const result=JSON.parse(readFileSync(cwd+'/outbound.json'))
 assert.equal(result.message,'Test — Editorial suggestion')
 assert.ok(result.link.endsWith('/news/test'))
 console.log('OK: configured RSS → draft → publication → model → JSON projection → named HTTP POST')
}finally{if(queue?.exitCode===null){const done=once(queue,'exit');queue.kill();await done}if(proc.exitCode===null){const done=once(proc,'exit');proc.kill();await done}rmSync(cwd,{recursive:true,force:true})}
