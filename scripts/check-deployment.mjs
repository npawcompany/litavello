import {loopbackPorts} from './loopback-ports.mjs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const [port]=await loopbackPorts()
const cwd=mkdtempSync(join(tmpdir(),'litavello-deploy-')),root=process.cwd(),rand=()=>randomBytes(32).toString('hex')
const projects=JSON.parse(readFileSync('deploy/projects.full.example.json'))
const env={PATH:process.env.PATH,HOST:'127.0.0.1',PORT:port,LITA_VALIDATE:'1',LITA_WORKER:'off',LITA_ADMIN_FILE:join(cwd,'pass'),LITA_ADMIN_NAME:'Operator',LITA_ADMIN_EMAIL:'admin@example.org',NUXT_APP_SECRET:rand(),LITA_AUTH_MODE:'mixed',LITA_PROVIDERS:'oidc',NUXT_OAUTH_OIDC_CLIENT_ID:'test',NUXT_OAUTH_OIDC_CLIENT_SECRET:rand(),NUXT_OAUTH_OIDC_OPENID_CONFIG:'https://auth.example.org/config',LITA_PROJECTS_FILE:join(cwd,'projects.json'),LITA_SECRET_FEED:'svc_'+rand(),LITA_SECRET_HOOK:rand(),S3_BUCKET:'test',LITA_LOCAL_HOSTS:'ollama',LITA_EXTENSIONS_FILE:root+'/deploy/extensions.example.json',LITA_CHANNELS:JSON.stringify({alpha:{vk:{group:'123',token:rand(),version:'5.199'},telegram:{chat:'test',token:rand()}}}),WEBHOOK_URLS:'https://example.org/revalidate',LITA_API_WRITE:'off',LITA_API_V1:'off',REDIS_URL:process.env.LITA_TEST_REDIS||'',LITA_REDIS_PREFIX:'test-'+rand(),DATABASE_URL:process.env.LITA_TEST_PG||''}
const password=rand(),url='http://127.0.0.1:'+env.PORT
let proc,cookie=''
const check=(changes={})=>spawnSync(process.execPath,['deploy/check.mjs'],{env:{...env,...changes},encoding:'utf8'})
const call=async b=>{
 const r=await fetch(url+'/api/console',{method:'POST',headers:{cookie,'content-type':'application/json','x-litavello':'console'},body:JSON.stringify(b)})
 assert.equal(r.status,200)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
async function boot(probe=false){
 proc=spawn(process.execPath,['--import',root+'/deploy/load.mjs',root+'/.output/server/index.mjs'],{cwd,env,stdio:'inherit'})
 for(let i=0;i<100;i++){if(proc.exitCode!==null)throw Error('startup failed')
 try{await fetch(url);break}catch{await wait(100)}}
 if(probe)return call({op:'load'})
 await call({op:'login',login:'admin',password})
 const state=await call({op:'load'})
 assert.ok(state.root)
 const raw=JSON.stringify(state)
 for(const s of [env.LITA_SECRET_FEED,env.LITA_SECRET_HOOK,password,env.NUXT_APP_SECRET,'http://ollama:11434'])assert.ok(!raw.includes(s))
 return state.projects[0]
}
async function stop(){if(proc&&proc.exitCode===null&&!proc.signalCode){const done=once(proc,'exit');proc.kill();await done}}
try{
 writeFileSync(env.LITA_ADMIN_FILE,password+'\n',{mode:0o600})
 const save=()=>writeFileSync(env.LITA_PROJECTS_FILE,JSON.stringify(projects))
 save()
 const valid=check()
 assert.equal(valid.status,0,valid.stderr)
 assert.equal(check({LITA_AUTH_MODE:'providers',LITA_ROOT_PROVIDER:'oidc',LITA_ROOT_SUB:'subject'}).status,0)
 for(const bad of [{LITA_AUTH_MODE:'providers'},{LITA_AUTH_MODE:'bad'},{LITA_AUTH_MODE:'single',LITA_PAT_LOGIN:'on'},{LITA_SECRET_FEED:'bad'},{LITA_LOCAL_HOSTS:''},{LITA_PROVIDERS:'bogus'},{LITA_ADMIN:'conflict'},{WEBHOOK_URLS:''},{REDIS_URL:'http://redis'},{LITA_API_WRITE:'yes'}])assert.notEqual(check(bad).status,0)
 let d=await boot()
 assert.equal(d.owner.name,'Operator');assert.equal(d.configRevision,1)
 assert.equal(d.members.length,1);assert.equal(d.services.length,1);assert.equal(d.keys.length,1);assert.equal(d.flows.length,1);assert.equal(d.hooks.length,1)
 assert.deepEqual(d.capabilities.agents,['editor','seo'])
 const api=(path,method='GET')=>fetch(url+'/api/'+path,{method,headers:{authorization:'Bearer '+env.LITA_SECRET_FEED}})
 assert.equal((await api('v2/alpha/content/posts')).status,200)
 assert.equal((await api('v2/alpha/manage/posts','POST')).status,403)
 assert.equal((await api('v1/alpha/posts')).status,404)
 await call({op:'settings',project:'alpha',rev:d.rev,cfg:{name:'Edited',domain:d.domain,path:d.path,author:d.author}})
 await stop()
 assert.ok((await boot(true)).root,'session survives a restart with the same credentials')
 await stop()
 writeFileSync(env.LITA_ADMIN_FILE,rand()+'\n')
 assert.ok(!(await boot(true)).root,'rotating the local password invalidates the old session')
 await stop()
 writeFileSync(env.LITA_ADMIN_FILE,password+'\n')
 d=await boot();assert.equal(d.name,'Edited')
 await stop()
 projects[0].revision=2;projects[0].name='Updated';projects[0].modules=['calendar'];save()
 d=await boot();assert.equal(d.name,'Updated');assert.equal(d.keys.length,1);assert.equal(d.roles.length,1)
 assert.equal(d.flows.length,1);assert.ok(d.disabled.includes('flows'))
 await stop()
 projects[0].revision=3;projects[0].tokens=[];projects[0].revokeTokens=['site-token'];save()
 d=await boot();assert.equal(d.keys.length,0);assert.equal((await api('v2/alpha/content/posts')).status,403)
 await stop()
 const tryLogin=login=>fetch(url+'/api/console',{method:'POST',headers:{'x-litavello':'console','content-type':'application/json'},body:JSON.stringify({op:'login',login,password})})
 Object.assign(env,{LITA_AUTH_MODE:'providers',LITA_ROOT_PROVIDER:'oidc',LITA_ROOT_SUB:'subject'})
 const sso=await boot(true)
 assert.deepEqual(sso.providers,['oidc'])
 assert.ok(!sso.local&&!sso.pat&&!sso.projects)
 assert.equal((await tryLogin('admin')).status,401)
 await stop()
 projects.length=0;save()
 delete env.LITA_ROOT_PROVIDER;delete env.LITA_ROOT_SUB
 Object.assign(env,{LITA_AUTH_MODE:'single',LITA_ADMIN_LOGIN:'publisher'})
 const single=await boot(true)
 assert.deepEqual(single.providers,[])
 assert.ok(single.local&&!single.pat)
 assert.equal((await tryLogin('admin')).status,401)
 assert.equal((await tryLogin('publisher')).status,200)
 assert.equal((await fetch(url+'/auth/oidc',{redirect:'manual'})).status,404)
 console.log('OK: single, providers, mixed, session policy and disabled provider routes')
 console.log('OK: preflight, file secrets, bootstrap, API credentials, revision replay, upgrades, agents and module flags')
}finally{await stop();rmSync(cwd,{recursive:true,force:true})}
