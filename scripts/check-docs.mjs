import { execFileSync } from 'node:child_process'
import { dirname, join, normalize } from 'node:path'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

execFileSync(process.execPath, ["scripts/github-readme.mjs", "--check"], { stdio: "inherit" })

const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean))
const folders = new Set([...tracked].map(dirname))
for (const dir of folders) {
  assert(tracked.has(join(dir, 'README.md')), 'Missing README in ' + dir)
}
const guides = [...tracked].filter(path => /(^|\/)(README|GUIDE)(\.(ru|en))?\.md$/.test(path))
const skill = '.agents/skills/litavello-integration/SKILL.md'
const instructions = ['AGENTS.md', skill, 'CONTRIBUTING.md']
for (const file of instructions) assert(tracked.has(file), 'Missing ' + file)
const header = readFileSync(skill, 'utf8').split(/\r?\n---\r?\n/)[0]
assert.match(header, /^---\r?\nname: litavello-integration\r?\ndescription: [^\r\n]+$/)
for (const file of [...guides, ...instructions]) {
  const body = readFileSync(file, 'utf8')
  assert(!body.includes('\uFFFD'), 'Invalid UTF-8 in ' + file)
  if (guides.includes(file)) assert(body.includes('<img '), 'Missing logo in ' + file)
  for (const [, link] of body.matchAll(/(?:\]\(|(?:src|srcset|href)=")([^"\s)]+)/g)) {
    if (/^(https?:|#|mailto:)/.test(link)) continue
    const path = normalize(join(dirname(file), decodeURIComponent(link.split('#')[0]))).replace(/\/$/, '')
    assert(tracked.has(path) || tracked.has(join(path, 'README.md')), file + ' → ' + path)
  }
}
console.log('Documentation OK', guides.length, 'guides in', folders.size, 'directories')
