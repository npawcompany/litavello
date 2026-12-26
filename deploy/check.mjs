import './load.mjs'
import {createJiti} from 'jiti'
const j=createJiti(import.meta.url,{alias:{'~~':process.cwd()},fsCache:false})
const {validate,providerList}=await j.import('./config.ts')
try{
 const p=validate()
 console.log('Configuration OK', {projects:p.length,providers:providerList().length,database:process.env.DATABASE_URL?'postgres':'sqlite',sessions:process.env.REDIS_URL?'redis':'database'})
}catch(err){
 console.error(err.issues?.map(x=>x.path.join('.')+' '+x.code)??(err.message.startsWith('Invalid configuration:')||err.statusCode?err.message:'Invalid deployment settings'))
 process.exitCode=1
}
