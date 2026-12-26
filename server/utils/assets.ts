import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {normalize,uses} from '../../shared/content'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {GetObjectCommand,PutObjectCommand,S3Client} from '@aws-sdk/client-s3'
import {newId,requireRight} from '../../shared/policy'
import {pack,merge,bundle,restore,subset} from '../../shared/transfer'
import {fail,parsePost,enqueue} from './store'
const client=()=>new S3Client({endpoint:process.env.S3_ENDPOINT||undefined,region:process.env.AWS_REGION||'us-east-1',forcePathStyle:!!process.env.S3_ENDPOINT})
const local=()=>process.env.MEDIA_DIR||'.data/media'
export function decodeImage(src:string){
 const m=/^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(src)
 if(!m)fail(422,'Нужны PNG, WebP или JPEG')
 const buf=Buffer.from(m[2]!,'base64')
 const mime='image/'+m[1],hex=buf.subarray(0,12).toString('hex')
 if(buf.length>1000000||!(m[1]==='png'?hex.startsWith('89504e470d0a1a0a'):m[1]==='jpeg'?hex.startsWith('ffd8ff'):hex.startsWith('52494646')&&hex.endsWith('57454250')))fail(422,'Неверный формат или размер файла')
 return {buf,mime}
}
export async function uploadAsset(d:any,src:string,name:string){
 const {buf,mime}=decodeImage(src)
 const hash=createHash('sha256').update(buf).digest('hex')
 const duplicate=d.files.find((x:any)=>x.hash===hash&&x.storage===d.storage)
 if(duplicate){const {key,hash,...publicFile}=duplicate;return {...publicFile,duplicate:true}}
 const info=await sharp(buf,{limitInputPixels:40000000}).metadata().catch(()=>fail(422,'Изображение повреждено'))
 if(info.format!==mime.slice(6))fail(422,'Формат не совпадает')
 const id=newId(),key=d.id+'/'+id,url='/api/v1/'+d.id+'/media/'+id
 if(d.storage==='s3'){
 if(!process.env.S3_BUCKET)fail(503,'Хранилище S3 не подключено')
 await client().send(new PutObjectCommand({Bucket:process.env.S3_BUCKET,Key:key,Body:buf,ContentType:mime}))
 }else{
 await mkdir(local()+'/'+d.id,{recursive:true})
 await writeFile(local()+'/'+key,buf,{flag:'wx',mode:0o600})
 }
 const f={id,key,url,hash,width:info.width,height:info.height,alt:'',folder:'',credit:'',storage:d.storage,mime,size:buf.length,name:String(name||'image').slice(0,160),created:Date.now()}
 d.files.unshift(f);d.media.unshift(url);enqueue(d,'media.added',{id,url})
 const {key:ignored,hash:unused,...response}=f
 return response
}
export async function bytes(f:any){
 if(f.storage==='s3'){
 const a=await client().send(new GetObjectCommand({Bucket:process.env.S3_BUCKET,Key:f.key}))
 return Buffer.from(await a.Body!.transformToByteArray())
 }
 return readFile(local()+'/'+f.key)
}
export async function transfer(d:any,b:any,role:string,actor="root"){
 if(b.op==='media'){requireRight(d,role,'media');return await uploadAsset(d,b.src,b.name)}
 if(b.op==='export'){
 requireRight(d,role,'export');d=subset(d,b.selection)
 const map:Record<string,string>={}
 if(d.files.reduce((s:number,f:any)=>s+f.size,0)>12000000)fail(413,'Объем медиа превышает лимит экспорта')
 for(const f of d.files)map[f.url]='data:'+f.mime+';base64,'+(await bytes(f)).toString('base64')
 const data=pack(d,map)
 if(Buffer.byteLength(JSON.stringify(data))>24000000)fail(413,'JSON превышает 24 МБ')
 return data
 }
 requireRight(d,role,'import');requireRight(d,role,'media')
 if(!['update','skip',undefined].includes(b.mode))fail(422,'Режим импорта')
 const doc=bundle.parse(b.data),files=new Map<string,string>()
 const insert=async (v:string)=>{
 if(!v.startsWith('data:'))return v
 if(!files.has(v))files.set(v,(await uploadAsset(d,v,'import')).url)
 return files.get(v)!
 }
 for(const t of doc.types||[])if(!d.types.some((x:any)=>x.id===t.id)){requireRight(d,role,'types');d.types.push(t)}
 for(const p of doc.posts)if(!d.types.some((t:any)=>t.id===p.type))fail(422,'Неизвестный тип')
 for(const [i,v] of doc.media.entries())doc.media[i]=await insert(v)
 for(const p of doc.posts){
 p.img=await insert(p.img)
 for(const m of p.body.matchAll(/src="(data:image\/[^"]+)"/g))p.body=p.body.replaceAll(m[1]!,await insert(m[1]!))
 }
 return merge(d,restore(doc),b.mode,parsePost,actor)
}

// Called only for freshly allocated, unpublished keys in a failed project import.
export async function discardAsset(f:any){
 if(f.storage==='s3'){
   const {DeleteObjectCommand}=await import('@aws-sdk/client-s3')
   await client().send(new DeleteObjectCommand({Bucket:process.env.S3_BUCKET,Key:f.key}))
 }else await (await import('node:fs/promises')).unlink(local()+'/'+f.key)
}
