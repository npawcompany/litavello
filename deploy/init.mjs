import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const hex=()=>randomBytes(32).toString('hex')
if(existsSync('.env')||existsSync('.deploy/projects.json'))throw Error('Existing configuration. No changes made.')
mkdirSync('.deploy',{recursive:true,mode:0o700})
const write=(p,v)=>writeFileSync(p,v,{flag:'wx',mode:0o600})
const bundled=process.argv.includes('--infra')
let env=readFileSync('example.env','utf8').replace('LITA_GATEWAY_SECRET=','LITA_GATEWAY_SECRET='+hex()).replace('NUXT_APP_SECRET=','NUXT_APP_SECRET='+hex()).replace('LITA_ADMIN=','LITA_ADMIN='+hex()).replace('# LITA_PROJECTS_FILE=','LITA_PROJECTS_FILE=')
if(bundled)env=env.replace('# POSTGRES_PASSWORD=','POSTGRES_PASSWORD='+hex()).replace('# REDIS_PASSWORD=','REDIS_PASSWORD='+hex())+'\nCOMPOSE_FILE=compose.yaml'+(process.platform==='win32'?';':':')+'compose.infra.yaml\n'
write('.deploy/projects.json','[]\n')
write('.env',env)
console.log('Created .env and .deploy/projects.json. Create your first project after signing in or configure it before building. Ensure container UID 1000 can read the mounted files.')
