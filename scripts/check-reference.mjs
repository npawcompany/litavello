import fs from 'node:fs'
import assert from 'node:assert/strict'
const signatures=[]
for(const lang of ['ru','en']){
 const raw=fs.readFileSync(lang==='en'?'public/openapi.en.json':'public/openapi.json','utf8')
 assert.doesNotMatch(raw,/\bpatch\b/i)
 if(lang==='en')assert.doesNotMatch(raw,/[а-яё]/i)
 const doc=JSON.parse(raw),ids=new Set(),rows=[]
 for(const [path,defs] of Object.entries(doc.paths)){
 for(const [key,item] of Object.entries(defs)){
 const op=item.UPDATE||item
 assert.ok(doc.tags.some(t=>t.name===op.tags[0]))
 assert.ok(op.summary&&!/^(GET|POST|UPDATE|DELETE) /.test(op.summary))
 assert.ok(!ids.has(op.operationId))
 ids.add(op.operationId)
 rows.push([path,key,op.operationId,op.parameters.map(p=>p.name),Object.keys(op.requestBody?.content?.['application/json']?.schema?.properties||{})])
 }}
 assert.equal(rows.length,101)
 assert.equal(rows.filter(r=>r[1]==='additionalOperations').length,16)
 signatures.push(rows)
}
assert.deepEqual(...signatures)
console.log('OK bilingual reference')
