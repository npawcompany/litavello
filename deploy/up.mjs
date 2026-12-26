import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
if(!existsSync('.env'))throw Error('Missing .env. Run node deploy/init.mjs first.')
// Recreate the app and worker on a new invocation even when only a mounted file changed.
const env={...process.env,LITA_DEPLOY_ID:String(Date.now())}
for(const args of [['config','--quiet'],['run','--rm','--no-deps','--build','check'],['build'],['up','-d','--no-build','--wait']]){
 const result=spawnSync('docker',['compose',...args],{stdio:'inherit',env})
 if(result.error){console.error('Docker Compose v2 is required.');process.exit(1)}
 if(result.status!==0)process.exit(result.status||1)
}
