// Local protocol and migration tests. No provider credentials or outbound calls.
import {strict as assert} from 'node:assert'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {litavello,renderDocument} from '../sdk/index.mjs'
import {loopbackPorts} from './loopback-ports.mjs'
import {fromHTML,richHTML,validateDocument,editedDocument} from '../shared/document.mjs'
const sample=validateDocument(fromHTML('<h2>Title</h2><p>See <strong>our</strong> <a href="/page">site</a></p>'))
const moved=editedDocument([...sample.content].reverse(),sample)
assert.equal(moved.content[0].id,sample.content[1].id)
assert.match(richHTML(sample),/<strong>our<\/strong>/)
const [port]=await loopbackPorts(),host='http://127.0.0.1:'+port
const issuer='https://id.example.org',audience='litavello-api'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const {n,e}=await exportJWK(publicKey)
const sign=(sub='reader',aud=audience,exp='5m')=>new SignJWT({scope:'posts:read'})
  .setProtectedHeader({alg:'RS256',kid:'fixture',typ:'at+jwt'}).setSubject(sub)
  .setIssuedAt().setIssuer(issuer).setAudience(aud).setExpirationTime(exp).sign(privateKey)
const secret=()=>randomBytes(32).toString('hex')
const project='alpha',service='cfg-web'
const env={PATH:process.env.PATH,HOST:'127.0.0.1',PORT:port,LITA_ADMIN:secret(),NUXT_APP_SECRET:secret(),LITA_VALIDATE:'1',
 LITA_API_AUTH_MODE:'hybrid',LITA_JWT_ENABLED:'true',LITA_OAUTH_CLIENT_CREDENTIALS:'true',
 LITA_TOKEN_CACHE_ENABLED:'true',LITA_CACHE_SECONDS:'30',LITA_TOKEN_ALLOW_PERMANENT:'false',
 LITA_REDIS_PREFIX:'qa'+secret(),REDIS_URL:process.env.LITA_TEST_REDIS||'',
 LITA_JWT_ISSUERS:JSON.stringify([{issuer,audience,jwks:{keys:[{kid:'fixture',kty:'RSA',alg:'RS256',n,e}]},bindings:[{project,sub:'reader',service,scopes:['posts:read']}]}]),
 LITA_PROJECTS:JSON.stringify([{id:project,revision:1,name:'QA',domain:'qa.example.org',requireReview:false,services:[{id:'web',name:'Website',role:'reader',active:true,days:null}]}]),
 LITA_ROTATION_TARGETS:JSON.stringify([{name:'website',project,service,scopes:['posts:read']}])}
for(const cfg of [{LITA_API_AUTH_MODE:'bad'},{LITA_API_AUTH_MODE:'jwt',LITA_JWT_ENABLED:'false'},{LITA_JWT_ISSUERS:'[]'}]){
 const check=spawnSync(process.execPath,['deploy/check.mjs'],{env:{...env,...cfg},encoding:'utf8'})
 assert.equal(check.status,1)
 assert.match(check.stderr,/Invalid configuration: API authentication/)
}
const cwd=mkdtempSync('/tmp/release-check-')
let app,cookie='',rev=0
async function boot(){
 app=spawn(process.execPath,[process.cwd()+'/.output/server/index.mjs'],{cwd,env,stdio:'inherit'})
 for(let n=0;n<120;n++){
   if(app.exitCode!==null)throw Error('Startup failed')
   if(await fetch(host+'/api/ready').then(r=>r.ok).catch(()=>false))return
   await wait(120)
 }
 throw Error('Startup timed out')
}
async function stop(){
 if(app?.exitCode===null&&app.signalCode===null){const end=once(app,'exit');app.kill();await end}
}
async function request(path,options,code=200){
 const r=await fetch(host+'/api/'+path,options)
 const body=await r.json()
 assert.equal(r.status,code,path+' returned '+r.status+' '+(body.message||''))
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 rev=body.projects?.[0]?.rev??rev
 return body
}
const run=(op,args={},code)=>request('console',{method:'POST',headers:{cookie,'x-litavello':'console','content-type':'application/json'},body:JSON.stringify({op,rev,project,...args})},code)
const api=(token,path='content/posts',code=200,body)=>request('v2/alpha/'+path,{headers:{authorization:'Bearer '+token,'content-type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)},code)
const login=async()=>{await run('login',{login:'admin',password:env.LITA_ADMIN});return run('load')}
const issue=async(name,args={})=>run('issue',{owner:service,days:30,name,...args})
try{
 await boot()
 const file=cwd+'/.rotations/website.token'
 for(let i=0;i<50&&!existsSync(file);i++)await wait(100)
 const auto=readFileSync(file,'utf8')
 await api(auto)
 await login()
 const {token}=await issue('Admin',{owner:'root'})
 await run('issue',{name:'Disabled',owner:service,days:null},422)
 await run('issue',{name:'Network',owner:service,networks:['invalid']},422)
 const story={title:'Новости',slug:'first',state:1,document:sample}
 await api(token,'manage/posts',200,story)
 const detail='content/posts/first?format='
 const doc=await api(token,detail+'document')
 assert.deepEqual(doc.document,sample)
 const reader=litavello({url:host,project,token})
 assert.deepEqual(await reader.document('first'),sample)
 assert.deepEqual(await reader.editable('first'),sample)
 assert.equal(renderDocument(sample,(type,props,children)=>({type,children}),{heading:'NewsHeading'})[0].type,'NewsHeading')
 assert.ok(!doc.html)
 assert.match((await api(token,detail+'html')).html,/<strong>our/)
 assert.match((await api(token,detail+'markdown')).markdown,/\*\*our\*\*/)
 assert.match((await api(token,detail+'text')).text,/See our site/)
 const invalid={...sample,content:[sample.content[0],sample.content[0]]}
 await api(token,'manage/posts',422,{...story,document:invalid})
 await api(token,'manage/posts',422,{...story,body:'ambiguous'})
 await api(token,'manage/posts',422,{...story,document:{...sample,format:'future/2'}})
 await run('load')
 const {token:limited}=await issue('Limited',{scopes:['posts:read'],networks:['127.0.0.0/8'],rateLimit:{requests:1,window:86400}})
 assert.ok(!(await api(limited)).items[0].seo)
 await api(limited,'content/posts',429)
 await api((await issue('IP',{networks:['192.0.2.0/24']})).token,'content/posts',403)
 const {token:scoped}=await issue('Scoped',{scopes:['posts:read','seo:read']})
 assert.ok((await api(scoped)).items[0].seo)
 await api(scoped,'content/categories',403)
 await api(scoped,'manage/posts',403)
 const good=await sign()
 await api(good)
 await api(good,'content/categories',403)
 await api(await sign('unmapped'),'content/posts',401)
 await api(await sign('reader','another-api'),'content/posts',401)
 await api(await sign('reader',audience,1),'content/posts',401)
 const {token:client,projects}=await issue('Client',{clientOnly:true,scopes:['posts:read']})
 const id=projects[0].keys.find(k=>k.name==='Client').id
 await api(client,'content/posts',403)
 const exchange=(scope,code)=>request('oauth-token',{method:'POST',headers:{authorization:'Basic '+Buffer.from('alpha.'+service+':'+client).toString('base64'),'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope})},code)
 await exchange('posts:write',400)
 const grant=await exchange('posts:read',200)
 await api(grant.access_token)
 const viaClient=litavello({url:host,project,client:{service,secret:client,scopes:['posts:read']}})
 assert.equal((await viaClient.posts()).items[0].slug,'first')
 await run('drop',{id})
 await api(grant.access_token,'content/posts',403)
 await assert.rejects(viaClient.posts(),{status:403})
 const {token:old,projects:ps}=await issue('Rotate')
 const oldID=ps[0].keys.find(k=>k.name==='Rotate').id
 const {token:next}=await run('rotateToken',{id:oldID})
 await api(old);await api(next)
 await run('drop',{id:oldID})
 await api(old,'content/posts',403)
 assert.ok((await api(token,'manage/access-log')).some(x=>x.status===429))
 await stop()
 const db=new DatabaseSync(cwd+'/.data/news.db')
 const row=JSON.parse(db.prepare('SELECT data FROM litavello WHERE id=?').get(project).data)
 assert.ok(!row.keys&&!row.posts[0].body&&row.posts[0].document.format===sample.format)
 assert.equal(row.versions[row.posts[0].id][0].data.document.format,sample.format)
 // Restore the previous storage layout, then boot twice to check a repeatable migration.
 row.keys=db.prepare('SELECT data FROM litavello_keys ORDER BY position').all().map(r=>JSON.parse(r.data))
 row.keys.find(k=>k.managed==='website').created-=32*86400000
 row.posts[0].body=richHTML(sample);row.posts[0].blocks=[];delete row.posts[0].document
 db.prepare('UPDATE litavello SET data=? WHERE id=?').run(JSON.stringify(row),project)
 db.exec('DELETE FROM litavello_keys')
 db.close()
 await boot()
 assert.match((await api(token,detail+'html')).html,/our/)
 for(let i=0;i<50&&readFileSync(file,'utf8')===auto;i++)await wait(100)
 const renewed=readFileSync(file,'utf8')
 assert.notEqual(renewed,auto)
 await api(auto);await api(renewed)
 await stop()
 env.LITA_ROTATION_TARGETS='[]'
 await boot()
 await api(auto,'content/posts',403);await api(renewed,'content/posts',403)
 await api(next);await api(old,'content/posts',403)
 console.log('OK: document round trip, SQL upgrade, JWT, scopes, CIDRs, quota, OAuth, rotation, audit and revocation')
}finally{await stop();rmSync(cwd,{recursive:true,force:true})}
