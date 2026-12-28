#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {litavello} from '../sdk/index.mjs'
import {createJiti} from 'jiti'
const [command,...args]=process.argv.slice(2)
const env=process.env
const api=()=>litavello({project:env.LITAVELLO_PROJECT,url:env.LITAVELLO_URL,
 token:env.LITAVELLO_TOKEN,trustedHttpOrigin:env.LITAVELLO_TRUSTED_HTTP_ORIGIN})
async function run(){
 if(command==='init'){
  writeFileSync('.env.litavello','LITAVELLO_URL=https://cms.example.org\nLITAVELLO_PROJECT=news\nLITAVELLO_TOKEN=\n',{mode:0o600,flag:'wx'})
  return {created:'.env.litavello'}
 }
 if(command==='doctor'||command==='connect'){
  const page=await api().posts({limit:1,fields:'id'})
  return {read:true,articles:page.total,project:env.LITAVELLO_PROJECT}
 }
 if(command==='migrate'){
  const result=spawnSync('python3',[fileURLToPath(new URL('migrate-news.py',import.meta.url)),...args],{stdio:'inherit',env:{PATH:process.env.PATH}})
  if(result.status!==0)throw Error('Conversion failed')
  return
 }
 if(command==='verify'||command==='import'){
  const root=fileURLToPath(new URL('../',import.meta.url))
  const loader=createJiti(import.meta.url,{alias:{'~~':root}})
  const {bundle}=await loader.import('../shared/transfer.ts')
  const {parsePost}=await loader.import('../server/utils/store.ts')
  const data=bundle.parse(JSON.parse(readFileSync(args[0],'utf8')))
  data.posts.forEach((p,i)=>parsePost({...p,state:2},i+1))
  if(command==='verify')return {valid:true,drafts:data.posts.length}
  if(args[1]!=='--apply')throw Error('Use verify first, then pass --apply')
  return api().manage.importDrafts(data)
 }
 throw Error('Use init, doctor, connect, migrate, verify or import')
}
try{
 const result=await run()
 if(result)console.log(JSON.stringify(result))
}catch(err){
 console.error('Litavello command failed',err.status||err.issues?.[0]?.path||err.code||'Check input and configuration')
 process.exitCode=1
}
