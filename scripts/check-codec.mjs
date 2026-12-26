import assert from 'node:assert/strict'
import {formats,decodeFile,parseFile,encodeJson,encode,filename} from '../codec/files.js'
const data={title:'Ёж • Ереван — Москва, №1 ₽',body:'Հայերեն, 中文, 日本語, café, e\u0301, 😀🚀',image:'data:image/png;base64,ABCD==',escape:'\\u1234',tags:['àá','русский','🌎']}
for(const k of Object.keys(formats)){
 const bytes=encodeJson(data,k)
 assert.deepEqual(parseFile(bytes,'auto',filename('Тест','json',k)).value,data)
 assert.deepEqual(parseFile(bytes,k).value,data)
 assert.equal(decodeFile(encode('Test',k),k).text,'Test')
 if(!k.startsWith('utf-'))assert.throws(()=>encode(data.body,k),/unrepresentable/)
}
assert.equal(Buffer.from(encode('Привет','windows-1251')).toString('hex'),'cff0e8e2e5f2')
assert.equal(decodeFile(encode('Привет','windows-1251')).guessed,true)
assert.equal(decodeFile(encode('🤝','utf-8-bom')).text,'🤝')
assert.equal(decodeFile(encode('{"a":1}','utf-16le').slice(2)).encoding,'utf-16le')
assert.throws(()=>decodeFile(Uint8Array.of(255),'utf-8'))
assert.throws(()=>decodeFile(encode('text','utf-16be'),'windows-1251'),/conflict/)
assert.throws(()=>parseFile(Uint8Array.of(255,254,0)))
assert.equal(filename('CON','json','utf-8'),'_CON.json')
assert.equal(filename('A/B:В','md','utf-8'),'A_B_В.md')
console.log('OK: 8 encodings, multilingual round trips, BOM, legacy bytes, invalid files, filenames')
