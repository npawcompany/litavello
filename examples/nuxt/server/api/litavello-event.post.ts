import {createHmac,timingSafeEqual} from 'node:crypto'
export default defineEventHandler(async e=>{
 const config=useRuntimeConfig(e),secret=config.litavelloSecret
 const ts=getHeader(e,'x-litavello-timestamp')||'',raw=await readRawBody(e,'utf8')||''
 const sig=getHeader(e,'x-litavello-signature')||''
 if(!secret||!/^\d{13}$/.test(ts)||Math.abs(Date.now()-Number(ts))>300000||!/^[0-9a-f]{64}$/.test(sig))throw createError({statusCode:403})
 const expected=createHmac('sha256',secret).update(ts+'.'+raw).digest()
 if(!timingSafeEqual(Buffer.from(sig,'hex'),expected))throw createError({statusCode:403})
 const b=JSON.parse(raw)
 if(b.project!==config.litavelloProject||b.id!==getHeader(e,'x-litavello-id'))throw createError({statusCode:403})
 // This example always fetches fresh data. Connect an idempotent cache purge here if needed.
 return {received:b.id,event:b.event}
})
