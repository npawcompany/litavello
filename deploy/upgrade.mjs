// Use the Compose files and checker shipped with the target release.
import {readFileSync,existsSync} from 'node:fs'
import {delimiter} from 'node:path'
import {parseEnv} from 'node:util'
import {spawnSync} from 'node:child_process'

const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version
const args=process.argv.slice(2)
if(args.length!==1||!['--plan','--apply'].includes(args[0])||!/^\d+\.\d+\.\d+$/.test(version))
  throw Error('Run node deploy/upgrade.mjs --plan or --apply from the target release')
const settings=existsSync('.env')?parseEnv(readFileSync('.env','utf8')):{}
const separator=process.env.COMPOSE_PATH_SEPARATOR||settings.COMPOSE_PATH_SEPARATOR||delimiter
const files=(process.env.COMPOSE_FILE||settings.COMPOSE_FILE||'compose.yaml').split(separator)
  .filter(f=>f&&f!=='compose.registry.yaml')
files.push('compose.registry.yaml')
const env={...process.env,COMPOSE_FILE:files.join(separator),LITA_VERSION:version,LITA_DEPLOY_ID:String(Date.now())}
const steps=[['config','--quiet'],['run','--rm','--no-deps','--build','check'],
  ['pull','--ignore-buildable'],['up','-d','--no-build','--wait'],['ps']]
console.log('Litavello '+version+' · '+files.join(' + '))
if(args[0]==='--apply'){
  if(!existsSync('.env'))throw Error('Missing .env')
  if((process.env.LITA_VERSION||settings.LITA_VERSION||version)!==version)
    throw Error('Set LITA_VERSION to the target release or remove the override')
}
for(const step of steps){
  console.log('docker compose '+step.join(' '))
  if(args[0]==='--plan')continue
  const result=spawnSync('docker',['compose',...step],{stdio:'inherit',env})
  if(result.error||result.status!==0){
    console.error('Stopped. Inspect docker compose ps and logs before retrying. Data was not rolled back.')
    process.exit(result.status||1)
  }
}
