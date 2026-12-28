import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {readObject,writeObject,removeObject,mediaSettings} from './objects'
import {newId,requireRight} from '../../shared/policy'
import {pack,merge,bundle,restore,subset} from '../../shared/transfer'
import {fail,parsePost,enqueue} from './store'
export const bytes=readObject,discardAsset=removeObject
export function decodeImage(src:string,limit=1000000){
 const m=/^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(src)
 if(!m)fail(422,'Нужны PNG, WebP или JPEG')
 const buf=Buffer.from(m[2]!,'base64')
 const mime='image/'+m[1],hex=buf.subarray(0,12).toString('hex')
 if(buf.length>limit||!(m[1]==='png'?hex.startsWith('89504e470d0a1a0a'):m[1]==='jpeg'?hex.startsWith('ffd8ff'):hex.startsWith('52494646')&&hex.endsWith('57454250')))fail(422,'Неверный формат или размер файла')
 return {buf,mime}
}
export async function uploadAsset(d:any,src:string,name:string,restoreExact=false){
 const config=mediaSettings(d)
 let {buf,mime}=decodeImage(src,restoreExact?20000000:config.maxMB*1000000)
 const image=sharp(buf,{limitInputPixels:40000000})
 const info=await image.metadata().catch(()=>fail(422,'Изображение повреждено'))
 if(info.format!==mime.slice(6))fail(422,'Формат не совпадает')
 let width=info.width,height=info.height
 if(config.optimize&&!restoreExact&&!(info.pages&&info.pages>1)){
   const output=await image.rotate().toFormat(config.format,{quality:config.quality}).toBuffer({resolveWithObject:true}).catch(()=>fail(422,'Изображение повреждено'))
   if(output.data.length>config.maxMB*1000000)fail(413,'Optimized image exceeds file limit')
   buf=output.data;mime='image/'+config.format;width=output.info.width;height=output.info.height
   name=String(name||'image').replace(/\.[^.]+$/,'').slice(0,154)+'.'+config.format
 }
 const hash=createHash('sha256').update(buf).digest('hex')
 // Identical archive bytes can belong to separate records with distinct alt text and links.
 const duplicate=!restoreExact&&d.files.find((x:any)=>x.hash===hash&&x.storage===config.driver)
 if(duplicate){const {key,hash,...publicFile}=duplicate;return {...publicFile,duplicate:true}}
 const id=newId(),key=d.id+'/'+id,url='/api/v1/'+d.id+'/media/'+id
 await writeObject({storage:config.driver,key,mime},buf).catch(()=>fail(503,'Media storage unavailable'))
 const f={id,key,url,hash,width,height,alt:'',folder:'',credit:'',storage:config.driver,mime,size:buf.length,name:String(name||'image').slice(0,160),created:Date.now()}
 d.files.unshift(f);d.media.unshift(url);enqueue(d,'media.added',{id,url})
 const {key:ignored,hash:unused,...response}=f
 return response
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
