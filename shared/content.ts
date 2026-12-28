import {extraShape} from './channels'
import {z} from 'zod'
export const kinds={paragraph:'Текст',heading:'Заголовок',quote:'Цитата',image:'Изображение',gallery:'Галерея',cta:'Кнопка',related:'Связанная статья',video:'Видео по ссылке',file:'Документ',form:'Ссылка на форму',faq:'Вопрос и ответ',accordion:'Раскрывающийся текст',columns:'Две колонки',code:'Код',table:'Таблица',list:'Список',divider:'Разделитель'}
export const formats={text:'Строка',textarea:'Текст',number:'Число',boolean:'Переключатель',select:'Список',date:'Дата',url:'Ссылка',image:'Изображение',relation:'Связанная статья',json:'JSON',gallery:'Галерея',repeater:'Список значений',map:'Координаты',file:'Ссылка на файл'}
const short=z.string().trim().min(1).max(80)
const key=z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/).refine(s=>!Object.hasOwn(Object.prototype,s))
const options=z.array(short).max(80)
const field=z.object({key,label:short,kind:z.enum(Object.keys(formats) as any),required:z.boolean().default(false),options:options.default([]),initial:z.any().optional()}).refine(f=>f.kind!=='select'||f.options.length>0)
export const typeSchema=z.object({id:key,name:short,layout:z.array(z.enum(Object.keys(kinds) as any)).max(40).default([]),fields:z.array(field).max(40)}).refine(t=>new Set(t.fields.map(x=>x.key)).size===t.fields.length)
export const blocksSchema=z.array(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).optional(),kind:z.enum(Object.keys(kinds) as any),text:z.string().max(100000).default(''),url:z.string().max(1500000).default(''),extra:z.string().max(10000).default(''),items:z.array(z.string().max(1500000)).max(30).default([])})).max(100)
export const contentShape={locale:z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/).optional(),translationGroup:z.string().regex(/^[a-zA-Z0-9-]{1,90}$/).optional(),...extraShape,type:key.default('article'),fields:z.record(key,z.unknown()).default({}),blocks:blocksSchema.default([])}
export function invalid(message:string):never{throw Object.assign(Error(message),{statusCode:422})}
const html=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(s:any)=>typeof s==='string'&&/^(https:\/\/[^/]|\/(?!\/))[^\s"<>\\]*$/.test(s)
const picture=(s:any)=>link(s)||typeof s==='string'&&/^(?:[0-9]+\.jpg|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/.test(s)
export function renderBlocks(arr:any[],strict=false){
 return arr.map(b=>{
 const t=html(b.text||''),e=html(b.extra||''),u=html(b.url||'')
 const img=(v:string)=>picture(v)?'<img src="'+html(v)+'" alt="'+t+'">':strict?invalid('Выберите изображение'):''
 switch(b.kind){
 case 'heading':return '<h2>'+t+'</h2>'
 case 'paragraph':return '<p>'+t.replaceAll('\n','<br>')+'</p>'
 case 'quote':return '<blockquote>'+t+'<cite>'+e+'</cite></blockquote>'
 case 'image':return '<figure>'+img(b.url)+'<figcaption>'+e+'</figcaption></figure>'
 case 'gallery':return '<figure>'+b.items.map(img).join('')+'</figure>'
 case 'code':return '<pre><code>'+t+'</code></pre>'
 case 'faq':case 'accordion':return '<details><summary>'+t+'</summary><p>'+e+'</p></details>'
 case 'list':return '<ul>'+t.split('\n').map(x=>'<li>'+x+'</li>').join('')+'</ul>'
 case 'table':return '<table><tbody>'+t.split('\n').map(row=>'<tr>'+row.split('|').map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 case 'columns':return '<div class="lv-columns"><p>'+t+'</p><p>'+e+'</p></div>'
 case 'divider':return '<hr>'
 default:return link(b.url)?'<p><a class="lv-'+b.kind+'" href="'+u+'">'+(t||u)+'</a></p>':strict?invalid('Проверьте адрес ссылки'):''
 }
 }).join('')
}
export function normalize(d:any,p:any){
 if(p.locale&&d.suite&&!d.suite.languages.includes(p.locale))invalid('Unknown language')
 if(p.translationGroup&&d.posts?.concat(d.shelved||[]).some((x:any)=>x.id!==p.id&&String(x.translationGroup||x.id)===p.translationGroup&&(x.locale||d.suite.languages[0])===(p.locale||d.suite.languages[0])))invalid('Edition exists')
 const extra=z.object(extraShape).parse(p)
 for(const c of Object.values(extra.social))if(c?.image&&!picture(c.image))invalid('Проверьте картинку карточки')
 if(d.profiles)for(const [id,data] of Object.entries(extra.profiles)){
 const schema=d.profiles.find((x:any)=>x.id===id)
 if(!schema||Object.keys(data).some(k=>!schema.fields.some((f:any)=>f.key===k)))invalid('Проверьте поля профиля '+id)
 }
 Object.assign(p,extra)
 const t=d.types.find((t:any)=>t.id===p.type)
 if(!t)invalid('Тип материала не найден')
 const out:any={}
 for(const k of Object.keys(p.fields))if(!t.fields.some((f:any)=>f.key===k))invalid('Неизвестное поле '+k)
 for(const f of t.fields){
 const v=p.fields[f.key]??f.initial
 if(v==null||v===''||Array.isArray(v)&&!v.length){if(f.required)invalid('Заполните поле «'+f.label+'»');continue}
 let ok=typeof v==='string'&&v.trim()&&v.length<=(f.kind==='text'?500:20000)
 switch(f.kind){
 case 'boolean':case 'number':ok=typeof v===f.kind;break
 case 'select':ok=f.options.includes(v);break
 case 'date':ok=typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v);break
 case 'file':case 'url':case 'relation':ok=link(v);break
 case 'image':ok=picture(v);break
 case 'gallery':case 'repeater':ok=Array.isArray(v)&&v.length<=50&&v.every(x=>f.kind==='gallery'?picture(x):typeof x==='string'&&x.length<=1000);break
 case 'map':ok=Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&Math.abs(v[0])<=90&&Math.abs(v[1])<=180;break
 case 'json':ok=JSON.stringify(v).length<=20000;break
 }
 if(!ok)invalid('Проверьте поле «'+f.label+'»')
 out[f.key]=v
 }
 p.fields=out
 if(p.blocks.length)p.body=renderBlocks(p.blocks,true)
 return p
}
export function mapRefs(p:any,fn:(s:string)=>string){
 const fields=Object.fromEntries(Object.entries(p.fields||{}).map(([k,v])=>[k,typeof v==='string'?fn(v):Array.isArray(v)?v.map(x=>typeof x==='string'?fn(x):x):v]))
 const blocks=(p.blocks||[]).map((b:any)=>({...b,url:fn(b.url||''),items:(b.items||[]).map(fn)}))
 const social=Object.fromEntries(Object.entries(p.social||{}).map(([k,v]:any)=>[k,{...v,image:fn(v.image||'')}]))
 return {fields,blocks,social,profiles:p.profiles||{}}
}
export function uses(p:any,url:string){
 let used=p.img===url||p.body.includes('src="'+url+'"')
 mapRefs(p,s=>{if(s===url)used=true;return s})
 return used
}
export function manageContent(d:any,b:any){
 if(b.op==='asset'){
 const f=d.files.find((x:any)=>x.id===b.id)
 if(!f)invalid('Файл не найден')
 Object.assign(f,z.object({name:z.string().trim().min(1).max(160),alt:z.string().max(400),folder:z.string().max(80),credit:z.string().max(200)}).partial().parse(b.value))
 return {id:f.id}
 }
 const id=b.id||b.value?.id,idx=d.types.findIndex((x:any)=>x.id===id)
 if(id==='article'||b.id&&idx<0||!b.id&&idx>=0)invalid('Код типа занят или недоступен')
 const existing=d.posts.concat(d.shelved||[]).filter((p:any)=>p.type===id||p.published?.type===id)
 if(b.remove){if(!b.id||existing.length)invalid('Тип используется');d.types.splice(idx,1);return {id}}
 const t=typeSchema.parse({...b.value,id})
 const types=d.types.filter((x:any)=>x.id!==id).concat(t)
 for(const row of existing)for(const p of [row,row.published])if(p?.type===id)normalize({types},{...p})
 d.types=types;return {id}
}
