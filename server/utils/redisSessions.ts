import {Redis} from 'ioredis'
let client:Redis|undefined
const prefix=()=> (process.env.LITA_REDIS_PREFIX||'litavello')+':session:'
export function sessionRedis(){
 if(!process.env.REDIS_URL)return
 if(!client){
 client=new Redis(process.env.REDIS_URL,{connectTimeout:4000,commandTimeout:5000,maxRetriesPerRequest:1,retryStrategy:n=>Math.min(n*400,5000)})
 client.on('error',()=>console.warn('Redis session store unavailable'))
 }
 return client
}
export const sessionKey=(sid:string)=>prefix()+sid
export async function redisList(redis:Redis){
 const rows=[],seen=new Set<string>()
 let cursor='0'
 do{
 const [next,keys]=await redis.scan(cursor,'MATCH',prefix()+'*','COUNT',100)
 cursor=next
 const fresh=keys.filter(k=>!seen.has(k))
 if(fresh.length){
 for(const k of fresh)seen.add(k)
 for(const raw of await redis.mget(...fresh))if(raw)rows.push(JSON.parse(raw))
 }
 }while(cursor!=='0')
 return rows
}
