import {sessionRedis} from '../utils/redisSessions'
import {startup} from '../utils/store'
export default defineNitroPlugin(async nitro=>{
 if(process.env.LITA_VALIDATE==='1'||process.env.LITA_PROJECTS||process.env.REDIS_URL){
 try{await startup()}catch{console.error('Litavello startup failed. Check configuration, revision, database and Redis.');process.exit(1)}
 nitro.hooks.hook('close',()=>{sessionRedis()?.disconnect()})
 }
})
