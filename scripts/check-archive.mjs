// Exercise the same schemas used by the UI, API and backup scheduler.
import assert from 'node:assert/strict'
import { gzipSync, gunzipSync } from 'node:zlib'
import { createJiti } from 'jiti'
import { articleTitle, roleName, shortLabel } from '../shared/validation.mjs'

const jiti = createJiti(import.meta.url, { alias: { '~~': process.cwd() }, fsCache: false })
const { snapshotProject, readArchive, restoreProject } = await jiti.import('../shared/archive.ts')
const { empty, articleSlug, translatedSlug, validSlug } = await jiti.import('../shared/model.ts')
const { prepare, control } = await jiti.import('../shared/policy.ts')
const { pack } = await jiti.import('../shared/transfer.ts')
assert.equal(articleSlug('Новости дня'), 'novosti-dnya')
assert.equal(articleSlug('a'.repeat(399) + ' b'), 'a'.repeat(399))
assert.equal(articleSlug('Я'.repeat(400)).length, 400)
assert.ok(validSlug(articleSlug('Я'.repeat(400))))
const translated = translatedSlug('a'.repeat(393) + '-abcdef', 'pt-BR')
assert.equal(translated, 'a'.repeat(393) + '-pt-br')
assert.ok(validSlug(translated) && translated.length <= 400)
assert.equal(translatedSlug('old-link', 'FR'), 'old-link-fr')
assert.equal(articleTitle.parse('🌍'.repeat(400)), '🌍'.repeat(400))
assert.equal(articleTitle.safeParse('🌍'.repeat(401)).success, false)
const now = new Date().toISOString()
const make = n => 'Я'.repeat(n)
for (const length of [1, 60, 61, 68, 73, 200, 201, 400]) {
  const d = prepare(empty('source', 'Demo', 'example.org'))
  const p = { id: 1, slug: 'item', title: make(length), cat: d.cats[0], time: Date.now(),
    body: '<p>Content</p>', state: 2, when: now, img: '' }
  d.posts = [{ ...p, published: { ...p, state: 1, title: make(68) } }]
  d.versions[1] = [{ number: 1, at: now, data: { ...p, title: make(73) } }]
  control(d, { op: 'role', value: { name: make(100), rights: ['read'] } }, 'admin', 'root', {})
  assert.equal(pack(d).posts[0].title, p.title)
  const data = gzipSync(JSON.stringify(snapshotProject(d)))
  const doc = readArchive(JSON.parse(gunzipSync(data)))
  const restored = await restoreProject(doc, 'copy', { parse: row => row })
  assert.equal(restored.posts[0].title, p.title)
  assert.equal(restored.posts[0].published.title, make(68))
  assert.equal(restored.versions[1][0].data.title, make(73))
  assert.equal(restored.roles[0].name, make(100))
  for (const field of [doc.posts[0], doc.posts[0].published, doc.posts[0].versions[0].data]) {
    const original = field.title
    field.title = make(401)
    assert.throws(() => readArchive(doc), /title/)
    field.title = original
  }
  doc.settings.roles[0].name = make(101)
  assert.throws(() => readArchive(doc), /roles/)
}
for (const [schema, max] of [[articleTitle, 400], [roleName, 100], [shortLabel, 60]]) {
  assert.equal(schema.parse(make(max)), make(max))
  for (const bad of [' ', make(max + 1)]) assert.equal(schema.safeParse(bad).success, false)
}
console.log('OK: title, role, category limits, published snapshot and historical versions')

const {moveStory,purgeTrash,shelfIndex}=await jiti.import('../shared/lifecycle.ts')
const {live}=await jiti.import('../shared/model.ts')
const d=prepare(empty('shelf','Shelf','example.org'))
const t=Date.now(),day=86400000
const original={id:5,slug:'held',title:make(400),cat:d.cats[0],time:t,body:'<p>Example</p>',state:1,when:now,img:''}
d.posts=[{...original,state:2,published:original,stage:'approved',scheduled:true}]
d.versions[5]=[{number:1,at:now,data:original}]
const move=(op,role='editor',time=t)=>moveStory(d,{op,id:5},role,'fixture',time)
const policy=(days,time=t)=>moveStory(d,{op:'trashPolicy',days},'admin','fixture',time)
for(const days of [-1,'1',0.5,3651])assert.throws(()=>policy(days))
assert.throws(()=>move('trashPolicy'),{statusCode:403})
assert.throws(()=>move('archivePost','author'),{statusCode:403})
d.roles.push({id:'limited',name:'Limited',rights:['read','delete','drafts']})
assert.throws(()=>move('remove','limited'),{statusCode:403})
assert.equal(live(d).length,1)
move('archivePost')
assert.equal(live(d).length,0)
assert.equal(pack(d).posts.length,0)
assert.equal(shelfIndex(d)[0].body,undefined)
policy(2)
assert.equal(purgeTrash(d,t+50*day),0)
const doc=snapshotProject(d)
assert.equal(doc.format,'litavello.project/2')
assert.throws(()=>readArchive({...doc,posts:doc.shelved}))
const copy=await restoreProject(doc,'isolated',{parse:p=>p})
assert.equal(copy.posts.length,0)
assert.equal(copy.shelved[0].published.title,original.title)
assert.equal(copy.trashDays,2)
assert.throws(()=>move('restorePost','limited'),{statusCode:403})
move('restorePost')
assert.equal(live(d).length,0)
assert.equal(d.posts[0].state,2)
assert.equal(d.posts[0].stage,'draft')
assert.equal(d.posts[0].scheduled,false)
assert.equal(d.posts[0].published,undefined)
assert.equal(d.versions[5].length,2)
move('remove')
assert.throws(()=>move('remove'),{statusCode:404})
policy(0)
assert.equal(purgeTrash(d,t+500*day),0)
policy(1,t+10*day)
assert.equal(purgeTrash(d,t+11*day-1),0)
d.paused=true
assert.equal(purgeTrash(d,t+11*day),0)
d.paused=false
assert.equal(purgeTrash(d,t+11*day),1)
assert.equal(purgeTrash(d,t+11*day),0)
assert.equal(d.versions[5],undefined)
assert.equal(d.audit[0].op,'purgePost')
console.log('OK: archive, permissions, trash, grace period, worker and restore')
