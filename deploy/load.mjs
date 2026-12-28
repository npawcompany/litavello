// Preload before Nitro/nuxt-auth-utils reads the runtime environment.
import {readFileSync} from 'node:fs'
const env=process.env
for(const [k,file] of Object.entries(env)){
 if(!file||!k.endsWith('_FILE'))continue
 const name=k.slice(0,-5)
 if(!/^(LITA_(ADMIN|OIDC_POLICY|BACKUP_KEY|BACKUP_ALERT_URL|JWT_ISSUERS|JWT_BINDINGS|ROTATION_TARGETS|CHANNELS|EXTENSIONS|PROJECTS|SECRET_[A-Z0-9_]+)|NUXT_(APP_SECRET|OAUTH_[A-Z0-9_]+)|DATABASE_URL|REDIS_URL|AWS_(SECRET_ACCESS_KEY|ACCESS_KEY_ID|SESSION_TOKEN))$/.test(name))continue
 if(env[name])throw Error('Set only one of '+name+' and '+k)
 try{env[name]=readFileSync(file,'utf8').trimEnd();if(!env[name])throw Error()}catch{throw Error('Missing or empty '+k)}
}
