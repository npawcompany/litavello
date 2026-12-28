// The server supplies environment variables. Only the non-secret projection goes to the UI.
import {z} from 'zod'
export const storageDriver=z.enum(['local','s3','gcs','azure'])
const mb=z.coerce.number().int().min(1).max(20)
const quality=z.coerce.number().int().min(1).max(100)
export function storageConfig(env:NodeJS.ProcessEnv, fallback='local'){
 const driver=storageDriver.parse(env.LITA_STORAGE_DRIVER||fallback)
 const cdn=(env.LITA_MEDIA_CDN_URL||'').replace(/\/+$/,'')
 if(cdn){
   const u=new URL(cdn)
   if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.origin+u.pathname.replace(/\/$/,'')!==cdn||!/^[\w./-]*$/.test(u.pathname))throw Error('Invalid LITA_MEDIA_CDN_URL')
 }
 if(driver==='s3'&&!env.S3_BUCKET)throw Error('Missing S3_BUCKET')
 if(driver==='gcs'&&(!/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/.test(env.LITA_GCS_BUCKET||'')||!env.LITA_GCS_TOKEN_FILE))throw Error('Invalid GCS configuration')
 if(driver==='azure'&&(!/^[a-z0-9]{3,24}$/.test(env.LITA_AZURE_ACCOUNT||'')||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.LITA_AZURE_CONTAINER||'')||!env.LITA_AZURE_TOKEN_FILE))throw Error('Invalid Azure configuration')
 return {driver,cdn,maxMB:mb.parse(env.LITA_MEDIA_MAX_SIZE_MB||1),
   optimize:z.enum(['true','false']).parse(env.LITA_MEDIA_AUTO_OPTIMIZE||'false')==='true',
   format:z.enum(['jpeg','webp','png']).parse(env.LITA_MEDIA_FORMAT||'webp'),quality:quality.parse(env.LITA_MEDIA_QUALITY||85)}
}
