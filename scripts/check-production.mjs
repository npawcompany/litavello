// Exercise the built server in a disposable directory with fresh credentials.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {renameSync,writeFileSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {loopbackPorts} from './loopback-ports.mjs'
const [port]=await loopbackPorts()
const cwd=mkdtempSync('/tmp/litavello-check-')
const redis=process.env.LITA_TEST_REDIS
const password=randomBytes(32).toString('hex')
const env={PATH:process.env.PATH,HOST:'127.0.0.1',PORT:port,LITA_VALIDATE:'1',
  LITA_WORKER:'off',LITA_ADMIN:password,NUXT_APP_SECRET:randomBytes(32).toString('hex'),
  REDIS_URL:redis||'',LITA_REDIS_PREFIX:randomBytes(16).toString('hex'),
  LITA_CACHE_SECONDS:'30',LITA_BACKUP_HOURS:'1',LITA_BACKUP_KEEP:'2'}
const host='http://127.0.0.1:'+port
const boot=()=>spawn(process.execPath,[process.cwd()+'/.output/server/index.mjs'],{cwd,env,stdio:'inherit'})
let app=boot(),cookie='',rev=0
async function stop(){
  if(app.exitCode===null&&app.signalCode===null){const done=once(app,'exit');app.kill();await done}
}
async function ready(){
  for(let i=0;i<120;i++){
    const r=await fetch(host+'/api/ready').catch(()=>null)
    if(r?.ok){assert.deepEqual(await r.json(),{ready:true});return}
    await wait(120)
  }
  throw Error('Readiness timed out')
}
async function send(path,data,code=200,session=cookie){
  const binary=Buffer.isBuffer(data)
  const r=await fetch(host+'/api/'+path,{method:'POST',headers:{cookie:session,
    'x-litavello':'console','content-type':binary?'application/gzip':'application/json'},
    body:binary?data:JSON.stringify(data)})
  assert.equal(r.status,code,path+' returned '+r.status)
  if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  const result=await r.json()
  rev=result.projects?.find(x=>x.id==='alpha')?.rev??rev
  return result
}
const run=(op,b={},code)=>send('console',{op,project:'alpha',rev,...b},code)
try{
  await ready()
  await send('console',null,422)
  await send('operations',{action:'backup',id:'alpha'},403,'')
  await run('login',{login:'admin',password})
  await run('create',{id:'invalid',name:42,domain:'alpha.example'},422)
  await run('create',{id:'alpha',name:'Alpha',domain:'alpha.example'})
  const previous=rev
  await run('reviewMode',{value:false})
  await run('reviewMode',{value:true,rev:previous},409)
  const {token,projects}=await run('issue',{name:'Test',owner:'root',days:1})
  const key=projects[0].keys[0].id
  const api=host+'/api/v2/alpha/'
  const headers={authorization:'Bearer '+token}
  const titles={first:'🌍'.repeat(400),second:'Ф'.repeat(73)}
  const write=async (slug,title=titles[slug],status=200)=>{
    const r=await fetch(api+'manage/posts',{method:'POST',headers:{...headers,'content-type':'application/json'},
      body:JSON.stringify({slug,title,body:'<p>Release check</p>',state:1})})
    assert.equal(r.status,status)
    await r.json()
  }
  await write('oversize','🌍'.repeat(401),422)
  await write('blank','   ',422)
  await write('first')
  const url=api+'content/posts'
  const get=(suffix='',extra={})=>fetch(url+suffix,{headers:{...headers,...extra}})
  const first=await get()
  assert.equal((await first.json()).items.length,1)
  const etag=first.headers.get('etag')
  const repeat=await get('',{'if-none-match':etag})
  assert.equal(repeat.status,304)
  assert.equal(repeat.headers.get('x-litavello-cache'),redis?'hit':'off')
  await write('second')
  const next=await get('',{'if-none-match':etag})
  assert.equal(next.status,200)
  assert.equal((await next.json()).items.length,2)
  const {litavello}=await import('../sdk/index.mjs')
  const sdk=litavello({url:host,project:'alpha',token})
  const article=await sdk.manage.read('second')
  assert.equal(article.title,titles.second)
  assert.ok(article.document&&article.version)
  const managed=await sdk.manage.list({limit:1})
  assert.equal(managed.total,2)
  assert.equal(managed.items.length,1)
  assert.equal(managed.items[0].title,titles[managed.items[0].slug])
  assert.equal((await sdk.manage.versions(article.id)).length,1)
  assert.ok(Array.isArray(await sdk.manage.users.list()))
  assert.ok(Array.isArray(await sdk.manage.roles.list()))
  const compact=(await run('load',{compact:true})).projects[0]
  assert.equal(compact.stats.total,2)
  assert(!compact.posts[0].body&&!compact.posts[0].document)
  const query={tab:0,page:3,size:10,q:'second',cat:'',sort:'new'}
  const rows=await run('browse',{query})
  assert.equal(rows.total,1)
  assert.equal(rows.page,1)
  assert.equal(rows.items.length,1)
  assert.equal(rows.items[0].slug,'second')
  assert(!rows.items[0].document)
  await run('browse',{query:{...query,size:-1}},422)
  if(process.env.CHECK_NEXT==='1'){
    const [webPort]=await loopbackPorts()
    const web=spawn(process.execPath,[process.cwd()+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(webPort)],{
      cwd:process.cwd()+'/examples/next',env:{PATH:env.PATH,LITAVELLO_URL:host,LITAVELLO_PROJECT:'alpha',LITAVELLO_TOKEN:token,NEXT_TELEMETRY_DISABLED:'1'}
    })
    try{
      const site='http://127.0.0.1:'+webPort+'/news'
      for(let i=0;i<60;i++){if((await fetch(site).catch(()=>null))?.ok)break;await wait(150)}
      const home=await (await fetch(site)).text()
      const detail=await (await fetch(site+'/second')).text()
      const {parseDocument,DomUtils}=await import('htmlparser2')
      const elements=(html,name)=>DomUtils.getElementsByTagName(name,parseDocument(html).children)
      assert(elements(home,'a').some(node=>node.attribs.href==='/news/second'))
      const canonical=elements(detail,'link').find(node=>node.attribs.rel==='canonical')
      assert(canonical?.attribs.href)
      assert.equal(canonical?.attribs.href,(await sdk.post('second')).seo.canonical)
      assert(elements(detail,'p').some(node=>DomUtils.textContent(node).includes('Release check')))
      assert(!home.includes(token)&&!detail.includes(token))
      assert.equal((await fetch(site+'/no-article')).status,404)
      console.log('OK: Next SSR, canonical, missing article and server credential isolation')
    }finally{web.kill()}
  }
  const durations=[]
  const started=performance.now()
  await Promise.all(Array.from({length:10},async()=>{
    for(let n=0;n<30;n++){
      const start=performance.now()
      const r=await get(n%2?'/first?format=json':'')
      assert.equal(r.status,200)
      const data=await r.json()
      if(n%2)assert.ok(data.content)
      else assert.equal(data.items.length,2)
      durations.push(performance.now()-start)
    }
  }))
  durations.sort((a,b)=>a-b)
  console.log('300 requests, 10 clients, Redis '+!!redis+', p95 '+durations[284].toFixed(1)+' ms, '+Math.round(300000/(performance.now()-started))+' req/s')
  const download=await fetch(host+'/api/project-archive?action=export&id=alpha',{
    method:'POST',headers:{cookie,'x-litavello':'console'}
  })
  assert.equal(download.status,200)
  const verifyTitles=doc=>{
    assert.equal(doc.posts.length,2)
    for(const [slug,title] of Object.entries(titles))assert.equal(doc.posts.find(p=>p.slug===slug)?.title,title)
  }
  verifyTitles(JSON.parse(gunzipSync(Buffer.from(await download.arrayBuffer()))))
  // Startup must create a new portable archive even without an active user session.
  await stop()
  app=boot()
  await ready()
  const dir=cwd+'/.backups/alpha'
  for(let i=0;i<50;i++){
    try{if(readdirSync(dir).some(f=>f.endsWith('.gz')))break}catch{}
    await wait(100)
  }
  assert.equal(readdirSync(dir).filter(f=>f.endsWith('.gz')).length,1)
  verifyTitles(JSON.parse(gunzipSync(readFileSync(dir+'/'+readdirSync(dir).find(f=>f.endsWith('.gz'))))))
  await run('load')
  for(let i=0;i<3;i++)await send('operations',{id:'alpha',action:'backup'})
  const files=readdirSync(dir).sort()
  assert.equal(files.length,2)
  // A full or unavailable volume must surface an error without rotating old copies.
  renameSync(dir,dir+'-saved')
  writeFileSync(dir,'unavailable')
  await send('operations',{id:'alpha',action:'backup'},503)
  rmSync(dir)
  renameSync(dir+'-saved',dir)
  assert.equal((await send('operations',{id:'alpha',action:'status'})).backup.failed,true)
  assert.deepEqual(readdirSync(dir).sort(),files)
  const bytes=readFileSync(dir+'/'+files.at(-1))
  const json=gunzipSync(bytes).toString()
  assert.ok(!json.includes(token)&&!json.includes(password))
  verifyTitles(JSON.parse(json))
  await send('project-archive?action=import&id=restored',bytes)
  const restored=(await run('load')).projects.find(p=>p.id==='restored')
  verifyTitles(restored)
  assert.equal(restored.keys.length,0)
  await (await get()).json()
  const active=(await run('load')).projects.find(x=>x.id==='alpha')
  const id=active.posts.find(x=>x.slug==='first').id
  const alpha=result=>result.projects.find(x=>x.id==='alpha')
  const shelf=alpha(await run('archivePost',{id}))
  assert.equal(shelf.shelf.length,1)
  assert(!shelf.versions[id]&&!shelf.shelved&&!shelf.shelf[0].body)
  assert.equal((await (await get()).json()).items.length,1)
  await write('first',titles.first,409)
  await run('trashPolicy',{days:3651},422)
  await run('trashPolicy',{days:7})
  const trash=alpha(await run('remove',{id}))
  assert.equal(trash.shelf[0].expiresAt-trash.shelf[0].trashedOn,7*86400000)
  const held=await fetch(host+'/api/project-archive?action=export&id=alpha',{
    method:'POST',headers:{cookie,'x-litavello':'console'}
  })
  assert.equal(held.status,200)
  await send('project-archive?action=import&id=emptytest',Buffer.from(await held.arrayBuffer()))
  const imported=(await run('load')).projects.find(x=>x.id==='emptytest')
  assert.equal(imported.shelf.length,1)
  assert.equal(imported.posts.length,1)
  const draft=alpha(await run('restorePost',{id}))
  assert.equal(draft.posts[0].state,2)
  assert.equal(draft.posts[0].title,titles.first)
  assert.equal(draft.shelf.length,0)
  assert(draft.versions[id].length>=2)
  assert.equal((await (await get()).json()).items.length,1)
  const removed=await fetch(api+'manage/posts/first',{method:'DELETE',headers})
  assert.equal(removed.status,200)
  assert.equal(alpha(await run('load')).shelf.length,1)
  await run('drop',{id:key})
  assert.equal((await get()).status,403)
  await run('logout')
  await run('reviewMode',{value:true},401)
  // Simulate database maintenance inside this test's throwaway SQLite instance.
  const db=new DatabaseSync(cwd+'/.data/news.db')
  try{
    db.exec('ALTER TABLE litavello RENAME TO maintenance')
    const down=await fetch(host+'/api/ready')
    assert.equal(down.status,503)
    assert.deepEqual(await down.json(),{ready:false})
    db.exec('ALTER TABLE maintenance RENAME TO litavello')
    await ready()
  }finally{db.close()}
  console.log('OK: stale edit, restart, backups, rotation, restore, access after revocation')
}finally{await stop();rmSync(cwd,{recursive:true,force:true})}
