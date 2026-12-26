// GitHub displays .github/README.md before the root README.
// Keep the folder's contribution notes below the generated project overview.
import { readFileSync, writeFileSync } from 'node:fs'

const target = '.github/README.md'
const marker = '<!-- folder-notes -->'
const current = readFileSync(target, 'utf8')
const notes = current.includes(marker) ? current.split(marker).at(-1).trim() : current.trim()
const overview = readFileSync('README.md', 'utf8')
  .replace(/(\]\(|(?:src|srcset|href)=")(?!https?:|#|mailto:)([^"\s)]+)/g, '$1../$2')
const expected = [
  '<!-- Generated from README.md with node scripts/github-readme.mjs -->',
  overview.trim(), '---', marker, notes
].join('\n\n') + '\n'
if (process.argv.includes('--check')) {
  if (current !== expected) throw new Error('Run node scripts/github-readme.mjs to refresh the GitHub overview')
} else {
  writeFileSync(target, expected)
}
