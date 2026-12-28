// No database connection or outbound requests. The default is a restore drill.
import {readFileSync,writeFileSync,statSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createJiti} from 'jiti'
import {fileURLToPath} from 'node:url'
import {backupKey,openBackup} from '../shared/backup.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const loader=createJiti(import.meta.url,{alias:{'~~':root},fsCache:false})
const {readArchive,maxPacked,maxExpanded,restoreProject}=await loader.import('../shared/archive.ts')
const {parsePost}=await loader.import('../server/utils/store.ts')
const {decodeImage}=await loader.import('../server/utils/assets.ts')
const [project,file,target]=process.argv.slice(2)
if(!project||!file||statSync(file).size>maxPacked+100)throw Error('Usage: node scripts/recover-backup.mjs PROJECT FILE [NEW_OUTPUT.litavello.gz]')
const raw=readFileSync(file)
const encrypted=file.endsWith('.enc')
const data=encrypted?openBackup(project,raw,backupKey(process.env.LITA_BACKUP_KEY_FILE?
 readFileSync(process.env.LITA_BACKUP_KEY_FILE,'utf8').trim():process.env.LITA_BACKUP_KEY)):raw
const doc=readArchive(JSON.parse(gunzipSync(data,{maxOutputLength:maxExpanded})))
if(doc.settings.id!==project)throw Error('Wrong project')
const restored=await restoreProject(doc,'drill',{parse:parsePost,secret:()=>'',asset:async(d,f)=>{
 if(!f.src.startsWith('https://'))decodeImage(f.src)
 return f.url
}})
if(restored.posts.length!==doc.posts.length||restored.shelved.length!==(doc.shelved?.length||0))throw Error('Restore count mismatch')
if(target)writeFileSync(target,data,{flag:'wx',mode:0o600,flush:true})
console.log(JSON.stringify({project,encrypted,posts:restored.posts.length,held:restored.shelved.length,media:doc.media.length,verified:true}))
