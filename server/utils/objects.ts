import {mkdir,writeFile,readFile,unlink} from 'node:fs/promises'
import {GetObjectCommand,PutObjectCommand,DeleteObjectCommand,S3Client} from '@aws-sdk/client-s3'
import {storageConfig,storageDriver} from '../../shared/storage'

const env=process.env
export function mediaSettings(d:any){
 const preset=JSON.parse(env.LITA_PROJECTS||'[]').find((p:any)=>p.id===d.id)
 return storageConfig(env,preset?.storage||d.storage)
}
const local=()=>env.MEDIA_DIR||'.data/media'
let client:S3Client
function s3(){
 if(!env.S3_BUCKET)throw Error('Missing S3_BUCKET')
 return client??=new S3Client({endpoint:env.S3_ENDPOINT||undefined,region:env.AWS_REGION||'us-east-1',forcePathStyle:!!env.S3_ENDPOINT})
}
type ObjectRef={storage:string,key:string,mime?:string}
async function cloud(f:ObjectRef,op:'read'|'create'|'delete',body?:Buffer){
 const google=f.storage==='gcs'
 // Recheck old drivers when reading objects written before a configuration change.
 storageConfig({...env,LITA_STORAGE_DRIVER:f.storage})
 const file=google?env.LITA_GCS_TOKEN_FILE:env.LITA_AZURE_TOKEN_FILE
 const token=(await readFile(file!,'utf8')).trim()
 if(!token)throw Error('Missing token')
 const headers:Record<string,string>={Authorization:'Bearer '+token}
 let url:string
 if(google){
   const path='/storage/v1/b/'+env.LITA_GCS_BUCKET+'/o'
   url='https://storage.googleapis.com'+(body?'/upload'+path+'?uploadType=media&ifGenerationMatch=0&name='+encodeURIComponent(f.key):
     path+'/'+encodeURIComponent(f.key)+(op==='read'?'?alt=media':''))
 }else{
   url='https://'+env.LITA_AZURE_ACCOUNT+'.blob.core.windows.net/'+env.LITA_AZURE_CONTAINER+'/'+f.key
   headers['x-ms-version']='2023-11-03'
   headers['x-ms-date']=new Date().toUTCString()
   if(body){headers['x-ms-blob-type']='BlockBlob';headers['If-None-Match']='*'}
 }
 if(body)headers['Content-Type']=f.mime||'application/octet-stream'
 const result=await fetch(url,{method:body?(google?'POST':'PUT'):op==='delete'?'DELETE':'GET',headers,
   body:body?new Uint8Array(body):undefined,redirect:'error',signal:AbortSignal.timeout(30000)})
 if(!result.ok){await result.body?.cancel();throw Error('Object storage request failed')}
 if(op!=='read'){await result.body?.cancel();return Buffer.alloc(0)}
 return Buffer.from(await result.arrayBuffer())
}
function check(f:ObjectRef){
 storageDriver.parse(f.storage)
 if(!/^[\w-]+\/[\w-]+$/.test(f.key))throw Error('Invalid media key')
}
export async function writeObject(f:ObjectRef,body:Buffer){
 check(f)
 if(f.storage==='local'){
   await mkdir(local()+'/'+f.key.split('/')[0],{recursive:true})
   await writeFile(local()+'/'+f.key,body,{flag:'wx',mode:0o600})
 }else if(f.storage==='s3'){
   await s3().send(new PutObjectCommand({Bucket:env.S3_BUCKET,Key:f.key,Body:body,ContentType:f.mime,IfNoneMatch:'*'}))
 }else await cloud(f,'create',body)
}
export async function readObject(f:ObjectRef){
 check(f)
 if(f.storage==='local')return readFile(local()+'/'+f.key)
 if(f.storage==='s3'){
   const a=await s3().send(new GetObjectCommand({Bucket:env.S3_BUCKET,Key:f.key}))
   return Buffer.from(await a.Body!.transformToByteArray())
 }
 return cloud(f,'read')
}
// Only uncommitted objects may be discarded.
export async function removeObject(f:ObjectRef){
 check(f)
 if(f.storage==='local')await unlink(local()+'/'+f.key)
 else if(f.storage==='s3')await s3().send(new DeleteObjectCommand({Bucket:env.S3_BUCKET,Key:f.key}))
 else await cloud(f,'delete')
}
