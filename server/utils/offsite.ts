import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3'
import {createHash} from 'node:crypto'
const env=process.env
const checksum=(b:Buffer)=>createHash('sha256').update(b).digest('base64')
export async function replicate(project:string,file:string,body:Buffer){
 const Bucket=env.LITA_BACKUP_BUCKET
 if(!Bucket)return
 const Key='litavello/'+project+'/'+file
 const s3=new S3Client({endpoint:env.LITA_BACKUP_ENDPOINT||undefined,region:env.LITA_BACKUP_REGION||env.AWS_REGION||'us-east-1',forcePathStyle:!!env.LITA_BACKUP_ENDPOINT})
 try{
  const expected=checksum(body)
  await s3.send(new PutObjectCommand({Bucket,Key,Body:body,ContentType:'application/octet-stream',ChecksumSHA256:expected}),{abortSignal:AbortSignal.timeout(60000)})
  const result=await s3.send(new GetObjectCommand({Bucket,Key}),{abortSignal:AbortSignal.timeout(60000)})
  const stream=result.Body as any
  if(!stream)throw Error('Missing backup')
  const hash=createHash('sha256')
  let bytes=0
  for await(const chunk of stream){
   bytes+=chunk.length
   if(bytes>body.length)throw Error('Backup oversized')
   hash.update(chunk)
  }
  if(bytes!==body.length||hash.digest('base64')!==expected)throw Error('Backup mismatch')
 }finally{s3.destroy()}
}
const last=new Map<string,number>()
const retries=new Map<string,ReturnType<typeof setTimeout>>()
export async function backupAlert(project:string,recovered=false){
 const url=env.LITA_BACKUP_ALERT_URL
 const old=retries.get(project)
 if(old)clearTimeout(old)
 retries.delete(project)
 if(!url||!recovered&&Date.now()-(last.get(project)||0)<3600000)return
 if(recovered)last.delete(project)
 try{
  const response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
   headers:{'content-type':'application/json'},
   body:JSON.stringify({event:recovered?'backup.recovered':'backup.failed',project,at:new Date().toISOString()})})
  await response.body?.cancel()
  if(!response.ok)throw Error()
   if(!recovered)last.set(project,Date.now())
 }catch{
   console.warn('Backup notification failed')
   // Retry the latest state without delaying the backup loop or shutdown.
   if(!retries.has(project))retries.set(project,setTimeout(()=>backupAlert(project,recovered),60000).unref())
 }
}
