import fs from 'node:fs'
import {dirname} from 'node:path'
import {files,phrase} from './phrases.mjs'
const en=JSON.parse(fs.readFileSync('i18n/en.json','utf8'))
const components=fs.readdirSync('app/components').filter(s=>s.endsWith('.vue')).map(s=>s.split('.')[0])
const packs={en:{}}
for(const file of fs.readdirSync('i18n/packs').filter(x=>x.endsWith('.json'))){
 const id=file.slice(0,-5),pack=JSON.parse(fs.readFileSync('i18n/packs/'+file))
 if(!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(id)||['en','ru'].includes(id)||!pack.name||!pack.messages)throw Error('Invalid language pack '+file)
 for(const text of Object.values(pack.messages))if(typeof text!=='string'||[34,39,60,62,92,96,123,125,10,13].some(n=>text.includes(String.fromCharCode(n))))throw Error('Unsafe literal in '+file)
 packs[id]=pack.messages
}
for(const [locale,dict] of Object.entries(packs)){
// Localize authored template text and constants only. Stored content is never scanned.
for(const f of files.filter(x=>!x.startsWith('server/'))){
 const target='.languages/'+locale+'/'+f
 let s=fs.readFileSync(f,'utf8').replace(phrase,key=>{
 if(key.length===1||key.startsWith('абвг'))return key
 if(!en[key])throw Error('Missing i18n/en.json key: '+key)
 return Object.hasOwn(dict,en[key])?dict[en[key]]:en[key]
 }).replaceAll("'ru'","'en'").replaceAll("'ru-RU'","'en-US'").replace('import {ru}', 'import {en as ru}').replaceAll('/agents/guide.md','/agents/guide.en.md').replaceAll('/openapi.json','/openapi.en.json').replaceAll("'Л'","'L'").replaceAll('id="ru"','id="en"')
 if(f.endsWith('.vue')){
 const imports=components.filter(n=>s.includes('<'+n)).map(n=>"import "+n+" from '"+(f.includes('components/')?'./':'./components/')+n+".vue'").join('\n')
 s=s.replace('<script setup lang="ts">','<script setup lang="ts">\n'+imports+'\n')
 }
 fs.mkdirSync(dirname(target),{recursive:true})
 fs.writeFileSync(target,s)
}
}
