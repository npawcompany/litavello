import {reading} from './reading'
import {slugLimit} from '~~/shared/validation.mjs'
import {plain,score} from './scoring'
export * from './scoring'
import {cards} from './channels'
import {mapRefs} from './content'
export const toLocal=(t:any)=>{const d=new Date(t);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
export const slugify=(s:string)=>s.toLowerCase().split('').map(c=>'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'.includes(c)?'a b v g d e e zh z i y k l m n o p r s t u f h ts ch sh sch - y - e yu ya'.split(' ')['абвгдеёжзийклмнопрстуфхцчшщъыьэюя'.indexOf(c)]:c).join('').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
// Transliteration can expand one Cyrillic letter into multiple ASCII characters.
export const articleSlug=(title:string)=>slugify(title).slice(0,slugLimit).replace(/-+$/,'')
export function translatedSlug(slug:string,locale:string){
 const suffix='-'+locale.toLowerCase()
 return slug.slice(0,slugLimit-suffix.length).replace(/-+$/,'')+suffix
}
export const status=(p:any,now=Date.now())=>p.state===2?'Черновик':Date.parse(p.when)>now?'Запланировано':'Опубликовано'
export const canonical=(d:any,p:any)=>'https://'+d.domain+d.path+p.slug
export function feed(d:any,p:any,cdn=''){
 const rewrite=(v:string)=>v?.replaceAll('/api/v1/'+d.id+'/media/',cdn+'/api/litavello-media/')
 const publicCover=rewrite(p.img),social=publicCover?.startsWith('https://')?publicCover:publicCover?.startsWith('/api/litavello-media/')?'https://'+d.domain+publicCover:undefined
 const url=canonical(d,p), title=p.meta||p.title,description=p.desc||plain(p.body).slice(0,160)
 const locale=p.locale||d.suite?.languages?.[0]||'en',translationGroup=String(p.translationGroup||p.id)
 const hreflang=Object.fromEntries(live(d).filter((x:any)=>String(x.translationGroup||x.id)===translationGroup&&!x.noindex).map((x:any)=>[x.locale||d.suite?.languages?.[0]||'en',canonical(d,x)]))
 return {...reading(p.body),locale,translationGroup,type:p.type||'article',...mapRefs(p,rewrite),id:p.id,slug:p.slug,title:p.title,url,category:p.cat,author:p.author||d.author,tags:p.tags||[],status:p.state===2?'draft':Date.parse(p.when)>Date.now()?'scheduled':'published',score:score(p),html:rewrite(p.body),cover:publicCover,alt:p.alt,publishedAt:p.when,updatedAt:new Date(p.time).toISOString(),seo:{hreflang,title,description,canonical:url,robots:p.noindex?'noindex,follow':'index,follow',og:cards(d,p,cdn).og,cards:cards(d,p,cdn),jsonLd:{'@context':'https://schema.org','@type':'NewsArticle',inLanguage:locale,headline:p.title,datePublished:p.when,dateModified:new Date(p.time).toISOString(),mainEntityOfPage:url,author:{'@type':'Person',name:p.author||d.author},image:social}}}
}
export const live=(d:any,now=Date.now())=>d.posts.map((p:any)=>p.published&&(p.state===2||Date.parse(p.when)>now)?p.published:p).filter((p:any)=>status(p,now)==='Опубликовано').sort((a:any,b:any)=>Date.parse(b.when)-Date.parse(a.when))
export const empty=(id:string,name:string,domain:string)=>({id,name,domain,disabled:['analytics'],path:'/news/',author:'Редакция',cats:['Новости'],media:[],posts:[],keys:[],members:[],providers:[],hook:'',events:['post.published','post.updated','post.unpublished'],logs:[],rev:0})
