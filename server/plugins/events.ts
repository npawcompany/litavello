import {startRotations} from '../utils/rotations'
import {startBackups} from '../utils/backups'
import {sessionRedis} from '../utils/redisSessions'
import {startup} from '../utils/store'
export default defineNitroPlugin(async nitro=>{
 if(process.env.LITA_VALIDATE==='1'||process.env.LITA_PROJECTS||process.env.REDIS_URL||process.env.LITA_BACKUP_HOURS||process.env.LITA_ROTATION_TARGETS){
 try{await startup()}catch{console.error('Litavello startup failed. Check configuration, revision, database and Redis.');process.exit(1)}
 const stop=startBackups(),stopKeys=startRotations()
 nitro.hooks.hook('close',()=>{stop?.();stopKeys?.();sessionRedis()?.disconnect()})
 }
})
