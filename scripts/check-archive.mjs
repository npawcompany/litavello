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
