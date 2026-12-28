import {loopbackPorts} from './loopback-ports.mjs'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs'
import {randomBytes,createHmac} from 'node:crypto'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const [gatewayPort,serverPort]=await loopbackPorts(2)
const cwd=mkdtempSync('/tmp/lita-'),host='http://127.0.0.1:'+gatewayPort
const password=randomBytes(22).toString('hex')
const objects=new Map()
const s3=(await import('node:http')).createServer(async(req,res)=>{
 if(!req.headers.authorization)return res.writeHead(403).end()
 if(req.method==='PUT'){
 const parts=[]
 for await(const chunk of req)parts.push(chunk)
 objects.set(req.url.split('?')[0],Buffer.concat(parts))
 return res.end()
 }
 if(req.method==='DELETE'){objects.delete(req.url.split('?')[0]);return res.end()}
 const data=objects.get(req.url.split('?')[0])
 if(!data)return res.writeHead(404).end()
 res.end(data)
})
await new Promise(ok=>s3.listen(0,'127.0.0.1',ok))
const LITA_CHANNELS=JSON.stringify({alpha:{telegram:{token:'fake',chat:'123'},vk:{token:'fake',group:'1',version:'5.199'}}})
let worker
const proc=spawn(process.execPath,['--import',process.cwd()+'/scripts/mock-transport.mjs',process.cwd()+'/.output/server/index.mjs'],{cwd,env:{...process.env,LITA_CHANNELS,LITA_EXTENSIONS:JSON.stringify({alpha:{ai:{url:'https://ai.example/chat',model:'test',key:'fake-api-secret'},feeds:{News:'https://feeds.example/news'}}}),LITA_WORKER:'off',LITA_STORAGE_DRIVER:'s3',S3_ENDPOINT:'http://127.0.0.1:'+s3.address().port,S3_BUCKET:'litatest',AWS_REGION:'us-east-1',AWS_ACCESS_KEY_ID:'test',AWS_SECRET_ACCESS_KEY:'test',WEBHOOK_URLS:'https://hooks.example/notify',DATABASE_URL:process.env.LITA_TEST_PG||'',LITA_INVITE_ORIGIN:'https://cms.example.org',LITA_INVITE_MAIL_URL:'https://mail.example/send',LITA_INVITE_MAIL_FROM:'news@example.org',LITA_SECRET_INVITE_MAIL:'fixture',LITA_LOGIN_ATTEMPTS:'17',LITA_AUTH_MODE:'mixed',LITA_PAT_LOGIN:'on',LITA_ADMIN:password,NUXT_APP_SECRET:randomBytes(32).toString('hex'),NUXT_OAUTH_GOOGLE_CLIENT_ID:'sample',NUXT_OAUTH_GOOGLE_CLIENT_SECRET:'sample',HOST:'127.0.0.1',PORT:serverPort},stdio:'inherit'})
const gateway=spawn('python',['-m','uvicorn','server:app','--port',gatewayPort,'--http','h11','--lifespan','off','--no-access-log'],{cwd:process.cwd()+'/gateway',env:{...process.env,LITA_UPSTREAM:'http://127.0.0.1:'+serverPort},stdio:'inherit'})
let cookie='',rev=0
async function call(path,method,body,code,token){
 const r=await fetch(host+path,{method,headers:{'x-litavello':'console','content-type':'application/json',cookie,authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined})
 const a=await r.text()
 assert.equal(r.status,code,a.slice(0,260))
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return JSON.parse(a)
}
const run=async(b,code=200)=>{
 const r=await call('/api/console','POST',{project:'alpha',rev,...b},code)
 rev=r.projects?.find(p=>p.id==='alpha')?.rev||rev
 return r
}
try{
 for(let i=0;i<100;i++){try{if((await fetch(host+"/api/ready")).ok)break}catch{}await wait(130)}
 assert.equal((await run({op:'load'})).projects,undefined)
 await run({op:'login',password},401)
 await run({op:'login',login:'incorrect',password},401)
 for(const wrong of [password+'\0',password.slice(1),password+'x','!'+password.slice(1)]){
   await run({op:'login',login:'admin',password:wrong},401)
 }
 await run({op:'login',login:'admin',password})
 for(const id of ['alpha','beta'])await run({op:'create',id,name:id,domain:id+'.example'})
 const issue=async(owner)=> (await run({op:'issue',owner,name:'test',days:10})).token
 const service=async(role)=>{
 const {projects}=await run({op:'service',value:{name:role,role}})
 return issue(projects.find(d=>d.id==='alpha').services.at(-1).id)
 }
 await run({op:'reviewMode',value:false})
 const read=await service('reader'),write=await service('editor'),admin=await issue('root'),dir=await service('directory')
 const base='/api/v1/alpha/'
 const {id}=await call(base+'users','POST',{name:'Writer',role:'author',provider:'token',sub:'u1'},200,dir)
 await call(base+'users/'+id,'UPDATE',{role:'admin'},403,dir)
 await run({op:'load'})
 const pat=await issue(id)
 await run({op:'login',login:'admin',password:read},401)
 await run({op:'login',login:'user@example.org',password:pat})
 assert.equal((await run({op:'load'})).projects.length,1)
 await run({op:'storage',value:'local'},403)
 await call('/api/operations','POST',{action:'system',id:'alpha'},403)
 await run({op:'removeProject',confirm:'alpha'},403)
 await run({op:'login',login:'admin',password})
 await call(base+'users/'+id,'UPDATE',{active:false},200,dir)
 await call(base+'me','GET',null,403,pat)
 // An isolated project user, no access to the owner session or other projects.
 {
 const ownerCookie=cookie,users='/api/v2/alpha/manage/users',email='Local@example.org'
 const person={provider:'email',name:'Local author',email,role:'author'}
 await call(users,'POST',person,403,read)
 await run({op:'load'})
 const restricted=(await run({op:'issue',name:'directory reader',owner:'root',scopes:['users:read'],days:1})).token
 await call(users,'POST',person,403,restricted)
 const sent=await run({op:'account',project:'beta',rev:(await run({op:'load'})).projects.find(p=>p.id==='beta').rev,value:person})
 assert.equal(sent.delivery,'accepted')
 assert.ok(!sent.temporaryPassword)
 const mail=JSON.parse(readFileSync(cwd+'/invite.json'))
 const activation=new URL(mail.text.split('\n').pop())
 assert.equal(activation.origin,'https://cms.example.org')
 assert.deepEqual(mail.to,[email.toLowerCase()])
 const other=new URLSearchParams(activation.hash.slice(1)).get('invite')
 const failed=await run({op:'account',project:'beta',rev:sent.projects.find(p=>p.id==='beta').rev,value:{...person,email:'failed@example.org'}})
 assert.equal(failed.delivery,'failed')
 assert.ok(failed.temporaryPassword)
 assert.ok(other)
 await call(users,'POST',{...person,role:'admin'},403,dir)
 await call(users,'POST',{...person,temporaryPassword:'short'},422,dir)
 const issuedAfter=Date.now()
 const invite=await call(users,'POST',person,200,dir)
 assert.ok(invite.temporaryPassword&&invite.expiresAt>=issuedAfter+86400000&&invite.expiresAt<=Date.now()+86400000)
 if(!process.env.LITA_TEST_PG){
   const {DatabaseSync}=await import('node:sqlite')
   const db=new DatabaseSync(cwd+'/.data/news.db',{readOnly:true})
   try{
     // The access logger may still be committing the invitation request.
     db.exec('PRAGMA busy_timeout=10000')
     const raw=db.prepare("SELECT data FROM litavello WHERE id='alpha'").get().data
     const records=JSON.parse(db.prepare("SELECT records FROM litavello_passwords WHERE project='alpha'").get().records)
     assert.ok(records[invite.id].hash&&!raw.includes(records[invite.id].hash)&&!raw.includes('passwordRecords'))
   }finally{db.close()}
 }
 await call(users,'POST',{...person,email:email.toLowerCase()},409,dir)
 const target=users+'/'+invite.id
 await run({op:'load'})
 await run({op:'issue',owner:invite.id,name:'pending',days:1},403)
 const publicMember=await call(target,'GET',null,200,dir)
 assert.equal(publicMember.email,email.toLowerCase())
 assert.equal(publicMember.loginStatus,'invited')
 assert.ok(!JSON.stringify(publicMember).includes(invite.temporaryPassword))
 await call(target,'UPDATE',{email:'changed@example.org'},422,dir)
 const login={op:'login',login:email,password:invite.temporaryPassword}
 cookie=''
 await run({...login,project:'beta'},401)
 await run({...login,project:''},401)
 await run({...login,password:other,project:'beta',newPassword:randomBytes(20).toString('hex')})
 assert.deepEqual((await run({op:'load'})).projects.map(p=>p.id),['beta'])
 await run({op:'logout'})
 cookie=''
 await run({...login,newPassword:login.password},422)
 await run({...login,newPassword:'short'},422)
 assert.equal((await run(login)).mustChangePassword,true)
 assert.equal((await run({op:'load'})).projects,undefined)
 const personalPassword=randomBytes(22).toString('hex')
 assert.equal((await run({...login,invitation:true})).mustChangePassword,true)
 await run({...login,invitation:true,newPassword:personalPassword})
 const mine=await run({op:'load'})
 assert.deepEqual(mine.projects.map(x=>x.id),['alpha'])
 assert.equal(mine.projects[0].actor,invite.id)
 assert.equal((await call(target,'GET',null,200,dir)).loginStatus,'active')
 assert.ok(!JSON.stringify(mine).includes('passwordRecords'))
 await run({op:'account',value:{...person,email:'new@example.org'}},403)
 const config={op:'issue',name:'Personal automation',days:30,scopes:['posts:read']}
 await run({...config,scopes:undefined},403)
 await run({...config,scopes:['posts:publish']},403)
 await run({...config,days:null},422)
 await run({...config,days:91},422)
 await run({...config,rateLimit:{requests:100,window:60}},422)
 const restrictedKey=(await run({...config,rateLimit:{requests:1,window:60}})).token
 await call('/api/v2/alpha/content/posts','GET',null,200,restrictedKey)
 await call('/api/v2/alpha/content/posts','GET',null,429,restrictedKey)
 const draftKey=(await run({...config,scopes:['posts:write','drafts:read','posts:read']})).token
 await call('/api/v2/alpha/manage/posts','POST',{title:'No',state:1,slug:'blocked',body:'<p>No</p>'},403,draftKey)
 await call(users,'GET',null,403,draftKey)
 await call(target,'UPDATE',{denied:['media']},403,dir)
 await call(target,'UPDATE',{denied:['media']},200,admin)
 await call('/api/v2/alpha/content/posts','GET',null,403,draftKey)
 await run({op:'load'})
 const personalToken=(await run({...config,scopes:['me:read']})).token
 const rights=(await call(base+'me','GET',null,200,personalToken)).rights
 assert.ok(rights.includes('write')&&!rights.includes('media'))
 await call(base+'me','GET',null,200,personalToken)
 const session=cookie
 cookie=''
 await run(login,401)
 await run({...login,password:personalPassword,invitation:true},401)
 const replacement=randomBytes(22).toString('hex')
 const obsolete=await call(target,'UPDATE',{resetPassword:true},200,dir)
 await call(target,'UPDATE',{temporaryPassword:obsolete.temporaryPassword},422,dir)
 const reset=await call(target,'UPDATE',{temporaryPassword:replacement},200,dir)
 assert.equal(reset.temporaryPassword,replacement)
 cookie=session
 assert.equal((await run({op:'load'})).projects,undefined)
 await call(base+'me','GET',null,403,personalToken)
 cookie=''
 await run({...login,password:obsolete.temporaryPassword},401)
 const next=randomBytes(22).toString('hex')
 await run({...login,password:replacement,newPassword:next})
 await run({op:'load'})
 await run({op:'changePassword',currentPassword:'incorrect',newPassword:personalPassword},403)
 await run({op:'changePassword',currentPassword:next,newPassword:personalPassword})
 assert.equal((await run({op:'load'})).projects,undefined)
 await run({...login,password:personalPassword})
 const oldSession=cookie
 await call(target,'UPDATE',{active:false},200,dir)
 assert.equal((await call(target,'GET',null,200,dir)).loginStatus,'disabled')
 assert.equal((await run({op:'load'})).projects,undefined)
 assert.ok((await call(target,'UPDATE',{active:true},200,dir)).temporaryPassword)
 cookie=oldSession
 assert.equal((await run({op:'load'})).projects,undefined)
 cookie=ownerCookie
 const state=JSON.stringify(await run({op:'load'}))
 for(const value of [invite.temporaryPassword,personalPassword,replacement,'passwordRecords'])assert.ok(!state.includes(value))
 console.log('OK: project email accounts, invitation, forced change, reset, revoked credentials and isolated sessions')
 }

 await call(base+'posts?status=all','GET',null,403,read)
 await call(base+'posts?typo=z','GET',null,422,read)
 const img='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2foAAAAASUVORK5CYII='
 const file=await call(base+'media','POST',{src:img},200,write)
 await call(file.url,'GET',null,404,read)
 const url='/api/v1/alpha/posts'
 await call(url,'GET',null,401)
 await call('/api/v1/beta/posts','GET',null,403,read)
 await call(url,'POST',{},403,read)
 await call(url,'POST',{slug:'hello',title:'Test',social:{vk:{title:'VK Specific'}},profiles:{geo:{summary:'Test Answer'},aio:{facts:'Evidence'},aeo:{question:'What?',answer:'This.'}},meta:'Test SEO',img:file.url,tags:['one'],body:'<p>News</p><script>alert(1)</script>'},200,write)
 await call(url+'/hello','GET',null,404,read)
 await call(url+'/hello','UPDATE',{state:1,when:new Date(Date.now()+60000).toISOString()},200,write)
 assert.equal((await call(url,'GET',null,200,read)).total,0)
 await call(url+'/hello','UPDATE',{when:new Date().toISOString()},200,write)
 await call(url+'/hello','PATCH',{title:'Old method'},405,write)
 const p=await call(url+'/hello','GET',null,200,read)
 assert.equal(p.seo.canonical,'https://alpha.example/news/hello')
 assert.equal(p.html,'<p>News</p>')
 assert.equal(p.seo.title,'Test SEO')
 const v2='/api/v2/alpha/'
 const cfg={url:host,project:'alpha',token:read}
 const cms=(await import('../sdk/next.mjs')).nextNews(cfg)
 const internal='http://newsroom:3000'
 const {litavello}=await import('../sdk/index.mjs')
 for(const url of [internal,'http://newsroom:4000','http://newsroom.example','http://user@newsroom:3000']){
   assert.throws(()=>litavello({...cfg,url}),/Invalid connection/)
   if(url!==internal)assert.throws(()=>litavello({...cfg,url,trustedHttpOrigin:internal}),/Invalid connection/)
 }
 assert.throws(()=>litavello({...cfg,url:'http://newsroom.example',trustedHttpOrigin:'http://newsroom.example'}))
 assert.ok(litavello({...cfg,url:internal,trustedHttpOrigin:internal}))
 const batches=await Array.fromAsync(cms.pages({limit:1,fields:'title,tags'}))
 assert.equal(batches.length,1)
 assert.deepEqual(Object.keys(batches[0].items[0]).sort(),['tags','title'])
 assert.deepEqual(await Array.fromAsync(cms.pages({q:'missing-post'})),[])
 const cardsPage=await cms.posts()
 assert.equal(cardsPage.limit,10)
 assert.ok(cardsPage.items.length&&cardsPage.items.every(row=>!row.html&&!row.blocks&&!row.content))
 assert.deepEqual((await cms.post('hello')).content,[{type:'paragraph',value:'News'}])
 assert.equal((await cms.post('hello',{format:'html'})).html,p.html)
 await call(v2+'content/posts?limit=31','GET',null,422,read)
 await call(v2+'content/posts?format=json&limit=6','GET',null,422,read)
 await call(v2+'content/posts?format=bad','GET',null,422,read)
 await call(v2+'content/rss.xml','GET',null,404,read)
 await call(v2+'content/posts?status=all','GET',null,403,admin)
 await call(v2+'content/posts','POST',{},404,write)
 await call(v2+'manage/usage','GET',null,403,read)
 assert.ok((await call(v2+'manage/usage','GET',null,200,admin)).some(x=>x.days[6].hits))
 assert.equal((await cms.metadata('hello','vk')).openGraph.title,'VK Specific')
 const detail=await cms.post('hello')
 assert.equal(detail.profiles.geo.summary,'Test Answer')
 assert.equal(detail.profiles.aio.facts,'Evidence')
 assert.equal(detail.profiles.aeo.answer,'This.')
 assert.equal(detail.readingMinutes,1)
 assert.ok(detail.wordCount>0)
 assert.equal((await call(v2+'content/posts/hello?format=summary','GET',null,200,read)).readingMinutes,1)
 await run({op:'load'})
 await run({op:'rss',value:true})
 assert.match(await cms.rss({tag:'one'}),/<item>/)
 assert.doesNotMatch(await cms.rss({tag:'missing'}),/<item>/)
 console.log('OK: SDK, Next metadata, GEO, usage, RSS, API v2 isolation')
 if(process.env.CHECK_SITE){
 const site=spawn(process.execPath,[process.cwd()+'/examples/nuxt/.output/server/index.mjs'],{cwd,env:{...process.env,NUXT_LITAVELLO_URL:host,NUXT_LITAVELLO_PROJECT:'alpha',NUXT_LITAVELLO_KEY:read,HOST:'127.0.0.1',PORT:'34880'},stdio:'inherit'})
 try{
 const link='http://127.0.0.1:34880/news'
 for(let i=0;i<40;i++){try{await fetch(link);break}catch{await wait(120)}}
 const list=await (await fetch(link)).text()
 assert.ok(list.includes('/news/hello'),'missing list')
 assert.equal((await fetch('http://127.0.0.1:34880/api/litavello-media/'+file.id)).status,200)
 assert.match(await (await fetch(link+'/hello?card=vk')).text(),/property="og:title" content="VK Specific"/)
 assert.match(await (await fetch('http://127.0.0.1:34880/api/rss.xml')).text(),/<rss /)
 const html=await (await fetch(link+'/hello')).text()
 for(const part of ['<title>Test SEO</title>','href="https://alpha.example/news/hello"','application/ld+json','<p>News</p>','property="og:title"'])assert.ok(html.includes(part),part)
 assert.equal(html.includes(read),false)
 console.log('OK: SSR news list, SEO, canonical, Open Graph, JSON-LD, private key')
 }finally{site.kill()}
 }
 assert.equal((await call(url+'?tag=one&hasImage=true&fields=slug','GET',null,200,read)).items[0].slug,'hello')
 assert.equal((await fetch(host+file.url,{headers:{authorization:'Bearer '+read}})).status,200)
 await run({op:'load'})
 await run({op:'storage',value:'local'},403)
 const system=await call('/api/operations','POST',{action:'system',id:'alpha'},200)
 assert.equal(system.storage.driver,'s3')
 assert.ok(!JSON.stringify(system).includes('litatest'))
 await call('/api/operations','POST',{action:'probe',id:'alpha'},200)
 await call('/api/operations','POST',{action:'migrate',id:'alpha'},409)
 const object=await call(base+'media','POST',{src:img},200,write)
 assert.equal(object.storage,'s3')
 assert.equal(objects.size,1)
 assert.equal((await fetch(host+object.url,{headers:{authorization:'Bearer '+write}})).status,200)
 console.log('OK: S3 mock upload and download')
 const dump=await call(base+'export','GET',null,200,admin)
 assert.equal(dump.posts[0].img,img)
 assert.deepEqual(Object.keys(dump).sort(),['categories','format','media','posts','profiles'])
 assert.equal((await call(base+'import','POST',dump,200,admin)).skipped,1)
 {
 const headers={authorization:'Bearer '+admin,'content-type':'application/json'}
 const {parseFile,formats}=await import('../codec/files.js')
 for(const key of Object.keys(formats)){
 const url=host+'/api/v2/alpha/manage/'
 const file=await fetch(url+'export?encoding='+key,{headers})
 assert.equal(file.status,200)
 assert.equal(file.headers.get('x-litavello-encoding'),key)
 assert.match(file.headers.get('content-disposition'),/attachment/)
 const body=Buffer.from(await file.arrayBuffer())
 assert.deepEqual(parseFile(body,key).value,dump)
 const restored=await fetch(url+'import?encoding='+key,{method:'POST',headers,body})
 assert.equal(restored.status,200)
 assert.equal((await restored.json()).skipped,1)
 }
 await call(base+'export?encoding=unknown','GET',null,422,admin)
 await call(base+'export?encoding=utf-8','GET',null,403,read)
 console.log('OK: binary exports and imports in all eight encodings')
 }
 const cloned=structuredClone(dump)
 cloned.posts[0].slug='imported'
 cloned.posts[0].body='<p>Test</p><img src="litavello:media:0" alt="test"><a href="/news/hello">Link</a>'
 assert.equal((await call(base+'import?mode=update','POST',cloned,200,admin)).saved,1)
 await call(url+'/imported','GET',null,404,read)
 const imported=await call(url+'/imported?status=all','GET',null,200,write)
 assert.ok(imported.html.includes('/api/litavello-media/')&&imported.html.includes('/news/hello'))
 const custom=await call(base+'roles','POST',{name:'Read only',rights:['read']},200,admin)
 await call(base+'roles/'+custom.id,'UPDATE',{name:'Read only',rights:['read','manage']},422,admin)
 const rolePath=base+'roles/'+custom.id
 await call(rolePath,'UPDATE',{name:'Contributor',rights:['read','media','tokens']},200,admin)
 const staff=await call(base+'users','POST',{name:'Test staff',provider:'token',sub:'temporary-staff',role:custom.id,denied:['media']},200,admin)
 const accountPath=base+'users/'+staff.id
 const staffLogin=(await call(base+'tokens','POST',{name:'Staff login',owner:staff.id,days:10},200,admin)).token
 const staffApi=(await call(base+'tokens','POST',{name:'Staff automation',scopes:['me:read'],days:1},200,staffLogin)).token
 await call(base+'me','GET',null,200,staffApi)
 await call(rolePath,'UPDATE',{name:'Contributor',rights:['read']},200,admin)
 await call(accountPath,'UPDATE',{position:'Reporter'},200,admin)
 await call(base+'me','GET',null,403,staffApi)
 assert.deepEqual((await call(base+'me','GET',null,200,staffLogin)).rights,['read'])
 await call(rolePath,'UPDATE',{name:'Contributor',rights:['read','media','tokens']},200,admin)
 assert.deepEqual((await call(base+'me','GET',null,200,staffLogin)).rights,['read','tokens'])
 await call(base+'me','GET',null,403,staffApi)
 await call(accountPath,'DELETE',null,200,admin)
 await call(base+'roles/'+custom.id,'DELETE',null,200,admin)
 console.log('OK: custom roles, protected privileges, JSON round trip, inline media and links')
 const c1=cookie
 cookie=''
 await run({op:'login',login:'admin',password})
 const c2=cookie
 const active=(await run({op:'load'})).projects.find(d=>d.id==='alpha').sessions
 await run({op:'terminate',id:active.find(v=>!v.current).id})
 cookie=c1
 assert.equal((await run({op:'load'})).projects,undefined)
 cookie=c2
 await run({op:'reviewMode',value:true})
 await call(url+'/hello','UPDATE',{title:'Forbidden',state:1},409,admin)
 const draft=await call(url+'/hello','UPDATE',{title:'Version 2',state:2},200,write)
 const versions=async()=>await call(base+'versions/'+draft.id,'GET',null,200,write)
 const action=async(op,key,code=200,extra={})=>call(base+'workflow','POST',{op,id:draft.id,version:(await versions())[0].id,...extra},code,key)
 await action('submit',write)
 await action('approve',write,403)
 await action('release',admin,409)
 await action('return',admin,200,{note:'Correct title'})
 await action('submit',write)
 await action('approve',admin)
 await action('release',write)
 assert.equal((await call(url+'/hello','GET',null,200,read)).title,'Version 2')
 await action('rollback',write,200,{revision:(await versions()).at(-1).id})
 assert.equal((await call(url+'/hello','GET',null,200,read)).title,'Version 2')
 assert.equal((await call(url+'/hello?status=draft','GET',null,200,write)).title,'Test')
 await call(base+'audit','GET',null,403,read)
 assert.ok((await call(base+'audit','GET',null,200,admin)).some(e=>e.op==='rollback'))
 assert.equal((await call(base+'export?only=categories','GET',null,200,admin)).posts.length,0)
 assert.equal((await call(base+'export?id='+draft.id,'GET',null,200,admin)).posts.length,1)
 console.log('OK: revoke session, review, publish, protected live copy, rollback, audit and scoped export')
 {
 const svc=(await call(base+'services','POST',{name:'Agent',role:'author',days:null},200,admin)).id
 const forever=(await call(base+'tokens','POST',{owner:svc,name:'test',days:null},200,admin)).token
 assert.equal((await call(base+'services/'+svc,'GET',null,200,admin)).expires,null)
 assert.equal((await call(base+'me','GET',null,200,forever)).role,'author')
 await call(base+'services/'+svc,'UPDATE',{days:7},200,admin)
 const expires=(await call(base+'services/'+svc,'GET',null,200,admin)).expires
 assert.ok(expires>Date.now()+6*86400000&&expires<=Date.now()+7*86400000)
 await call(base+'services/'+svc,'UPDATE',{days:null},200,admin)
 const permanent=(await call(base+'tokens','POST',{name:'permanent',days:null},200,admin)).token
 await call(base+'me','GET',null,200,permanent)
 await call(base+'tokens','POST',{name:'bad',days:0},422,admin)
 const type={id:'review',name:'Обзор',fields:[{key:'price',label:'Цена',kind:'number',required:true}]}
 await call(base+'types','POST',type,403,forever)
 await call(base+'types','POST',type,200,admin)
 const sample={type:'review',slug:'review',title:'Test',fields:{price:12},blocks:[{kind:'heading',text:'Hello'},{kind:'image',url:file.url,text:'Image'},{kind:'faq',text:'A',extra:'B'},{kind:'cta',url:'/news/hello',text:'Link'}]}
 await call(url,'POST',{...sample,fields:{price:'wrong'}},422,forever)
 await call(url,'POST',sample,200,forever)
 const feed=await call(url+'?status=all&type=review','GET',null,200,forever)
 assert.equal(feed.total,1)
 assert.ok(feed.items[0].html.includes('<details>')&&feed.items[0].blocks.length===4&&feed.items[0].fields.price===12)
 const structured=await call(v2+'manage/posts/review?status=all&format=json','GET',null,200,forever)
 assert.equal(structured.fields.price.value,12)
 assert.equal(structured.content[2].type,'faq')
 assert.match(structured.content[1].src,/litavello-media/)
 assert.ok(!structured.html&&!structured.blocks)
 const exchange=await call(base+'export?id='+feed.items[0].id,'GET',null,200,admin)
 assert.equal(exchange.types[0].id,'review')
 assert.equal((await call(base+'import?mode=update','POST',exchange,200,admin)).saved,1)
 const multipart=new FormData()
 const data=await (await import('sharp')).default({create:{width:24,height:24,channels:3,background:'red'}}).png().toBuffer()
 multipart.set('file',new Blob([data],{type:'image/png'}),'sample.png')
 const headers={authorization:'Bearer '+forever}
 const upload=async()=>await (await fetch(host+base+'media',{method:'POST',headers,body:multipart})).json()
 const media=await upload()
 assert.equal(media.width,24)
 assert.equal((await upload()).duplicate,true)
 await call(base+'media/'+media.id,'UPDATE',{alt:'red',folder:'test'},200,forever)
 for(const fmt of ['webp','avif']){
 const variant=await fetch(host+media.url+'?size=thumb&format='+fmt,{headers})
 assert.equal(variant.headers.get('content-type'),'image/'+fmt)
 assert.equal((await (await import('sharp')).default(Buffer.from(await variant.arrayBuffer())).metadata()).width,150)
 }
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StreamableHTTPClientTransport}=await import('@modelcontextprotocol/sdk/client/streamableHttp.js')
 const remoteKey=randomBytes(32).toString('hex')
 // The CI runner can already have a connection on any fixed high port.
 const probe=createServer()
 probe.listen(0,'127.0.0.1')
 await once(probe,'listening')
 const mcpPort=String(probe.address().port)
 await new Promise(resolve=>probe.close(resolve))
 const remote=spawn(process.execPath,['mcp/http.mjs'],{env:{...process.env,MCP_PORT:mcpPort,MCP_HOST:'127.0.0.1:'+mcpPort,MCP_BIND:'127.0.0.1',MCP_ACCESS_TOKEN:remoteKey,LITAVELLO_PROJECT:'alpha',LITAVELLO_TOKEN:read,LITAVELLO_URL:host},stdio:'inherit'})
 try{
 const endpoint=new URL('http://127.0.0.1:'+mcpPort+'/mcp')
 for(let i=0;i<60;i++){try{await fetch(endpoint);break}catch{await wait(100)}}
 assert.equal((await fetch(endpoint)).status,401)
 assert.equal((await fetch(endpoint,{headers:{origin:'https://example.org'}})).status,403)
 const client=new Client({name:'test-http',version:'1'})
 await client.connect(new StreamableHTTPClientTransport(endpoint,{requestInit:{headers:{authorization:'Bearer '+remoteKey}}}))
 assert.ok((await client.listTools()).tools.some(t=>t.name==='list_profiles'))
 assert.ok(!(await client.callTool({name:'list_posts',arguments:{}})).isError)
 await client.close()
 console.log('OK: MCP HTTP, auth and origin')
 }finally{remote.kill()}
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 for(const mode of ['0','1']){
 const cli=new Client({name:'litavello-test',version:'1'})
 await cli.connect(new StdioClientTransport({command:process.execPath,args:[process.cwd()+'/mcp/server.mjs'],env:{LITAVELLO_PROJECT:'alpha',LITAVELLO_TOKEN:forever,LITAVELLO_URL:host,LITAVELLO_WRITE:mode}}))
 try{
 const list=(await cli.listTools()).tools.map(t=>t.name)
 assert.equal(list.includes('create_draft'),mode==='1')
 assert.equal(list.includes('release'),false)
 const invoke=async(name,args={})=>{const r=await cli.callTool({name,arguments:args});assert.ok(!r.isError,r.content[0].text);return JSON.parse(r.content[0].text)}
 assert.equal((await invoke('list_me')).role,'author')
 if(mode==='1'){
 const m=await invoke('create_draft',{post:{slug:'mcp-news',title:'From MCP',cat:'Новости',body:'<p>Content</p>'}})
 const mget=()=>invoke('get_post',{slug:'mcp-news',working:true})
 await invoke('update_draft',{slug:'mcp-news',version:(await mget()).version,post:{title:'New title'}})
 await invoke('submit_review',{id:m.id,version:(await mget()).version})
 assert.equal((await mget()).stage,'pending')
 }
 }finally{await cli.close()}
 }
 await call(base+'services/'+svc,'UPDATE',{active:false},200,admin)
 await call(base+'me','GET',null,403,forever)
 console.log('OK: types, structured blocks, transfer, multipart, duplicates, WebP/AVIF, MCP stdio read/write, permanent credentials, service disable')
 }
 const proj=(await run({op:'load'})).projects.find(x=>x.id==='alpha')
 assert.ok(proj.traffic[6].hits>0)
 await run({op:'drop',id:proj.keys[0].id})
 await call(url,'GET',null,403,read)
 await run({op:'metadata',value:{name:'Custom answers',id:'custom_answers',fields:[{label:'Answer',key:'answer'}]}})
 await run({op:'reviewMode',value:false})
 const {sizeOfArticle}=await import('../shared/limits.mjs')
 assert.equal(sizeOfArticle({body:'<p title="a > b">🙂&amp;&#x41;</p><!--ignored-->'}).characters,3)
 assert.equal(sizeOfArticle({body:'2 < 3 &gt; 1'}).characters,9)
 assert.equal(sizeOfArticle({body:'🙂'.repeat(50000)}).over,false)
 assert.equal(sizeOfArticle({body:'Hi',fields:{a:'Я'.repeat(140000)}}).over,true)
 assert.equal(sizeOfArticle({blocks:Array(101).fill({kind:'divider'})}).over,true)
 const oversizedWrite=await fetch(host+v2+'manage/posts',{method:'POST',headers:{authorization:'Bearer '+admin},body:'x'.repeat(1048577)})
 assert.equal(oversizedWrite.status,413)
 const richStory={title:'Sample',slug:'test-rich',state:1}
 await call(v2+'manage/posts','POST',{...richStory,body:'Я'.repeat(50001)},422,admin)
 await call(v2+'manage/posts','POST',{...richStory,body:'<h2>Title</h2><p>See <strong>news</strong> <a href="/news/item">here</a></p><p>'+'a'.repeat(3000)+'</p>'},200,admin)
 const pathRich=v2+'content/posts/test-rich?format=json&fields=content,title'
 const richHeaders={authorization:'Bearer '+admin,'accept-encoding':'gzip'}
 const first=await fetch(host+pathRich,{headers:richHeaders})
 assert.equal(first.headers.get('content-encoding'),'gzip')
 const doc=await first.json()
 assert.deepEqual(Object.keys(doc).sort(),['content','title'])
 assert.deepEqual(doc.content[0],{type:'heading',value:'Title',level:2})
 assert.equal(doc.content[1].value[1].type,'bold')
 assert.equal(doc.content[1].value[3].href,'/news/item')
 const again=await fetch(host+pathRich,{headers:{...richHeaders,'if-none-match':first.headers.get('etag')}})
 assert.equal(again.status,304)
 assert.equal(await again.text(),'')
 const apiReader=(await import('../sdk/index.mjs')).litavello({...cfg,token:admin,cacheEntries:1,content:{classes:{heading:'headline'}}})
 const one=await apiReader.post('test-rich')
 assert.equal(one.content[0].className,'headline')
 one.content[0].value='modified'
 assert.equal((await apiReader.post('test-rich')).content[0].value,'Title')
 const publishVariant=async (slug,locale,translationGroup)=>call(v2+'manage/posts','POST',{title:slug,slug,locale,translationGroup,body:'<p>Article</p>',state:1},200,admin)
 const original=await publishVariant('source-en','en')
 await publishVariant('edition-ru','ru',String(original.id))
 const linked=await call(v2+'content/posts/source-en','GET',null,200,admin)
 assert.ok(linked.seo.hreflang.ru.endsWith('/edition-ru'))
 const localized=await call(v2+'content/posts?locale=ru','GET',null,200,admin)
 assert.ok(localized.items.some(x=>x.slug==='edition-ru'))
 await run({op:'load'})
 await call(v2+'manage/analytics','GET',null,404,admin)
 await run({op:'module',id:'analytics',active:true})
 await call(v2+'manage/analytics','POST',{slug:'source-en',channel:'website',event:'view'},403,write)
 await call(v2+'manage/analytics','POST',{slug:'source-en',channel:'website',event:'view'},200,admin)
 assert.ok((await call(v2+'manage/analytics','GET',null,200,admin)).some(x=>x.view===1))
 await run({op:'load'})
 await run({op:'package',id:'analytics',action:'remove'})
 await call(v2+'manage/analytics','GET',null,404,admin)
 await run({op:'package',id:'analytics',action:'install'})
 console.log('OK: localized posts, alternate links, metrics permissions, module reinstall')
 const demoInput={mode:'summary',title:'demo',text:'Demo',instruction:'',language:'en'}
 assert.equal((await run({op:'assist',input:demoInput})).text,'Editorial suggestion')
 await run({op:'module',id:'assistant',active:false})
 await run({op:'assist',input:demoInput},403)
 await run({op:'module',id:'assistant',active:true})
 await run({op:'feedRead',source:'bad'},403)
 const {items:news}=await run({op:'feedRead',source:'News'})
 assert.equal(news[0].summary,'First')
 assert.equal(news[0].link,'https://example.org/story')
 const ingest={op:'feedImport',cat:'Новости',items:news}
 const result=await run(ingest)
 assert.equal(result.saved,1)
 assert.ok(!JSON.stringify(result).includes('fake-api-secret'))
 const post=result.projects.find(p=>p.id==='alpha').posts[0]
 assert.equal(post.state,2)
 assert.equal((await run(ingest)).skipped,1)
 const when=new Date(Date.now()+86400000).toISOString()
 const moved=await run({op:'plan',id:post.id,when})
 assert.equal(moved.projects.find(p=>p.id==='alpha').posts[0].when,when)
 const graph={nodes:[{id:'start',kind:'start'},{id:'tag',kind:'if',field:'tag',value:'announce'},{id:'vk',kind:'vk'},{id:'tg',kind:'telegram'}].map((n,i)=>({...n,x:i*150,y:20})),edges:[['start','tag'],['tag','vk'],['tag','tg']].map(([source,target])=>({source,target,port:'yes'}))}
 const flow={name:'Both',graph,active:true,event:'post.published'}
 await run({op:'flow',value:{...flow,graph:{...graph,edges:[...graph.edges,{source:'tag',target:'tag',port:'no'}]}}},422)
 await run({op:'flow',value:flow})
 console.log('OK: extension toggles, AI mock, RSS mock, deduplication, draft calendar, graph validation')
 const resp=await run({op:'rule',value:{name:'test',url:'https://hooks.example/notify',events:['post.published'],active:true,tries:3,delay:10,timeout:5}})
 const wh=resp.token
 await run({op:'providers',value:[]},403)
 const archive=(action,id,body,auth=cookie)=>fetch(host+'/api/project-archive?action='+action+'&id='+id,{method:'POST',headers:{cookie:auth,'x-litavello':'console','content-type':'application/gzip'},body})
 assert.equal((await archive('export','alpha',undefined,'')).status,403)
 const download=await archive('export','alpha')
 assert.equal(download.status,200,download.ok?'':await download.text())
 const compressed=Buffer.from(await download.arrayBuffer())
 const {gunzipSync,gzipSync}=await import('node:zlib')
 const unzipped=gunzipSync(compressed).toString()
 for(const secret of [admin,read,wh,password,'hooks.example/notify','fake-api-secret','"members":','"sessions":','"keys":','"owner":','"writer":','"actor":','"review":{','"audit":','"services":','"providers":'])assert.ok(!unzipped.includes(secret),'Private data in archive')
 assert.ok(!unzipped.includes('passwordRecords'))
 const unpacked=JSON.parse(unzipped)
 assert.equal(unpacked.format,'litavello.project/1')
 assert.ok(unpacked.media.length&&unpacked.posts.some(p=>p.versions.length>1))
 assert.equal((await archive('import','alpha',compressed)).status,409)
 assert.equal((await archive('import','failed',Buffer.from('bad'))).status,422)
 assert.equal((await archive('import','failed',gzipSync('{"format":"other"}'))).status,422)
 const long=structuredClone(unpacked)
 const twin=long.media.find(f=>f.src.startsWith('data:'))
 long.media.push({...twin,url:'/api/v1/alpha/media/second-copy',name:'separate-copy.png',alt:'Separate description'})
 const story=long.posts.find(p=>p.versions.length)
 story.title='Я'.repeat(73)
 story.versions[0].data.title='Ж'.repeat(400)
 const tooLong=structuredClone(long)
 tooLong.posts[0].title='X'.repeat(401)
 assert.equal((await archive('import','overlong',gzipSync(JSON.stringify(tooLong)))).status,422)
 const importResponse=await archive('import','restored',gzipSync(JSON.stringify(long)))
 assert.equal(importResponse.status,200,importResponse.ok?'':await importResponse.text())
 const projectCopy=(await run({op:'load'})).projects.find(d=>d.id==='restored')
 assert.ok(projectCopy&&!projectCopy.members.length&&!projectCopy.services.length&&!projectCopy.keys.length&&!projectCopy.pending.length)
 assert.equal(projectCopy.posts.length,unpacked.posts.length)
 assert.ok(projectCopy.hooks.length&&projectCopy.hooks.every(x=>!x.active)&&projectCopy.flows.every(x=>!x.active))
 assert.equal(projectCopy.storage,'s3')
 assert.equal(projectCopy.files.length,long.media.filter(f=>f.src.startsWith('data:')).length)
 assert.equal(projectCopy.files.find(f=>f.name==='separate-copy.png').alt,'Separate description')
 assert.ok(projectCopy.files.length&&projectCopy.files.every(x=>x.url.startsWith('/api/v1/restored/media/')))
 assert.ok(projectCopy.posts.find(p=>p.slug==='review').blocks[1].url.startsWith('/api/v1/restored/media/'))
 {
 const again=await archive('export','restored')
 assert.equal(again.status,200)
 const copies=JSON.parse(gunzipSync(Buffer.from(await again.arrayBuffer())))
 assert.equal(copies.media.length,long.media.length)
 const copy=copies.posts.find(p=>p.slug===story.slug)
 assert.equal(copy.title,story.title)
 assert.equal(copy.versions[0].data.title,story.versions[0].data.title)
 }
 console.log('OK: private archive, media remapping, settings, history, duplicate and broken imports')
 await run({op:'pause'})
 await run({op:'simulate',id:resp.projects.find(d=>d.id==='alpha').hooks[0].id})
 const queue=await call(base+'queue','GET',null,200,admin)
 assert.ok(queue.paused&&queue.items.length===1)
 await run({op:'retryNow',id:queue.items[0].item.id})
 await run({op:'simulate',id:resp.projects.find(d=>d.id==='alpha').hooks[0].id})
 const second=(await call(base+'queue','GET',null,200,admin)).items[1]
 await run({op:'cancel',id:second.item.id})
 await call(v2+'manage/posts','POST',{title:'Show & Tell',slug:'announce',state:1,body:'<p>News</p>',tags:['announce'],profiles:{aeo:{answer:'OK'}}},200,admin)
 assert.equal((await call(base+'queue','GET',null,200,admin)).items.length,4)
 await run({op:'load'})
 await run({op:'resume'})
 worker=spawn(process.execPath,['--import',process.cwd()+'/scripts/mock-transport.mjs',process.cwd()+'/worker/index.mjs'],{cwd,env:{...process.env,LITA_CHANNELS,WEBHOOK_URLS:'https://hooks.example/notify',DATABASE_URL:process.env.LITA_TEST_PG||'',LITA_WORKER:'on',LITA_WORKER_MS:'500',NUXT_APP_SECRET:randomBytes(32).toString('hex'),HOST:'127.0.0.1',PORT:'34881'},stdio:'inherit'})
 for(let i=0;i<100&&!existsSync(cwd+'/delivery.json');i++)await wait(110)
 const {headers,body}=JSON.parse(readFileSync(cwd+'/delivery.json','utf8'))
 await run({op:'load'})
 await run({op:'reviewMode',value:true})
 await run({op:'retryNow',id:queue.items[0].item.id},409)
 assert.equal(headers['idempotency-key'],JSON.parse(body).id)
 assert.equal(headers['x-litavello-signature'],createHmac('sha256',wh).update(headers['x-litavello-timestamp']+'.'+body).digest('hex'))
 assert.equal(JSON.parse(body).event,'test');assert.equal(JSON.parse(body).id,queue.items[0].item.id)
 console.log('OK: webhook signature and dispatch')
 for(let i=0;i<180&&(!existsSync(cwd+'/vk.txt')||!existsSync(cwd+'/tg.txt'));i++)await wait(120)
 assert.match(readFileSync(cwd+'/tg.txt','utf8'),/card=telegram/)
 assert.match(new URLSearchParams(readFileSync(cwd+'/vk.txt','utf8')).get('attachments'),/card=vk/)
 console.log('OK: automation routes to mock VK and Telegram')
 assert.equal(readFileSync(cwd+'/delivery-ids.txt','utf8').split('\n').filter(x=>x===JSON.parse(body).id).length,1,'concurrent edits must not duplicate a delivery')
 assert.equal((await run({op:'load'})).projects.find(d=>d.id==='alpha').requireReview,true)
 const oauth=await fetch(host+'/auth/google',{redirect:'manual'})
 assert.equal(oauth.status,302)
 assert.equal(new URL(oauth.headers.get('location')).origin,'https://accounts.google.com')
 await run({op:'load'})
 const originalState=(await run({op:'load'})).projects.find(d=>d.id==='alpha')
 const trashOp={op:'removeProject',confirm:'alpha'}
 await run({...trashOp,confirm:'beta'},422)
 await run({...trashOp,rev:-1},409)
 const removed=await run(trashOp)
 const trashed=removed.trash.find(p=>p.id==='alpha')
 assert.ok(trashed&&!trashed.posts&&!removed.projects.some(p=>p.id==='alpha'))
 await call(v2+'content/posts','GET',null,403,admin)
 await run({op:'create',id:'alpha',name:'Collision',domain:'copy.example'},409)
 assert.equal((await archive('export','alpha')).status,404)
 const restoredAgain=await run({op:'restoreProject',confirm:'alpha',rev:trashed.rev})
 const activeAgain=restoredAgain.projects.find(p=>p.id==='alpha')
 assert.ok(activeAgain.paused&&activeAgain.posts.length===originalState.posts.length&&!restoredAgain.trash.length)
 await call(v2+'content/posts','GET',null,200,admin)
 console.log('OK: trash confirmation, conflict protection, API cutoff and recovery with paused delivery')
 const previousCookie=cookie
 await run({op:'logout'})
 assert.equal((await archive('export','alpha',undefined,previousCookie)).status,403)
 assert.equal((await run({op:'load'})).projects,undefined)
 console.log('OK: isolation, auth, scope, API, scheduling, SEO, events, revoke, OAuth redirect')
}finally{gateway.kill();worker?.kill();s3.close();proc.kill();rmSync(cwd,{recursive:true,force:true})}
