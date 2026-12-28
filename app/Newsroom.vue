<script setup lang="ts">
import {documentOf,richHTML,editedDocument,validateDocument,exportText} from '../shared/document.mjs'
import {initials,portrait} from '../shared/people'
import {reading} from '../shared/reading'
import ArticleLinks from '~~/extensions/ArticleLinks.vue'
import {shelfIndex,moveStory,lifecycleOps} from '../shared/lifecycle'
import ProjectTrash from '~~/extensions/ProjectTrash.vue'
import LoginPanel from '~~/extensions/LoginPanel.vue'
const SystemPanel=defineAsyncComponent(()=>import('~~/extensions/SystemPanel.vue'))
const OperationsStatus=defineAsyncComponent(()=>import('~~/extensions/OperationsStatus.vue'))
const recovery=ref('')
const ProjectArchive=defineAsyncComponent(()=>import('~~/extensions/ProjectArchive.vue'))
import Studio from '~~/extensions/Studio.vue'
import NewsroomFooter from '~~/extensions/NewsroomFooter.vue'
import {sizeOfArticle,maxCharacters,maxBytes as articleBytes} from '~~/shared/limits.mjs'
import {newsroomModules as catalog,enabled} from '~~/extensions/registry'
import {extensionChange} from '~~/extensions/operations'
import {preferences,formats,downloadFile,parseFile,maxBytes} from '~~/codec/files.js'
import {titleLimit,titleLength,withinTitleLimit} from '~~/shared/validation.mjs'
import {normalize,renderBlocks,contentShape} from '../shared/content'
import {ru} from '@nuxt/ui/locale'
import {initial} from './demo'
import {score,status,slugify,articleSlug,checks,canonical,feed,live,validSlug,empty,plain,toLocal} from '../shared/model'
const language='ru'
const ui=inject<any>('localization')
const repo=String(useRuntimeConfig().public.repository||'').match(/^https:\/\/[^\s]+$/)?.[0]
function switchLanguage(next:string){
 const u=new URL(location.href)
 u.searchParams.set('lang',next)
 sessionStorage.setItem('lita:page',String([...main,...admin,...people].findIndex(x=>x[0]===page.value)))
 location.assign(u.href)
}
const origin=import.meta.client?location.origin:''
const demo=useRuntimeConfig().public.demo===true
const toast=useToast()
function tell(title:string,bad=false){toast.add({title,color:bad?'error':'success',duration:3300})}
import {providerNames as providers,control,controlOps,allowed,prepare,roleTitle} from '../shared/policy'
import {workflow,actions04,record,saveRevision,operations,stages,identity,snapshot} from '../shared/workflow'
import {bundle,restore,merge,pack,subset} from '../shared/transfer'
import DOMPurify from 'dompurify'
import {TableKit} from '@tiptap/extension-table'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
const extensions=[TableKit,Highlight,TextAlign.configure({types:['heading','paragraph']})]
const inline=shallowRef<any>(),caption=ref(''),href=ref(''),anchor=ref('')
const main=[['Обзор','i-lucide-layout-dashboard'],['Типы контента','i-lucide-blocks','types'],['Публикации','i-lucide-newspaper'],['Согласование','i-lucide-list-checks','drafts'],['Медиатека','i-lucide-image','drafts'],['Рубрики','i-lucide-tags']]
const admin=[['Интеграции','i-lucide-workflow'],['Для ИИ-агентов','i-lucide-bot'],['Внутренний API','i-lucide-braces'],['Вебхуки','i-lucide-webhook','hooks'],['Очередь','i-lucide-layers','queue'],['Обмен JSON','i-lucide-file-json','transfer'],['Система','i-lucide-server','root']]
const people=[['Мой профиль','i-lucide-circle-user-round'],['Сессии','i-lucide-monitor'],['Аудит','i-lucide-history','audit'],['Пользователи','i-lucide-users','users'],['Сервисы','i-lucide-bot','manage'],['Роли','i-lucide-shield-check','manage'],['Настройки','i-lucide-settings-2','manage']]
const activation=ref(false)
const page=ref('Публикации'),store=ref<any>({}),project=ref(''),db=computed<any>(()=>store.value.projects?.find((x:any)=>x.id===project.value)),cfg=ref<any>({}),drawer=ref(false),modal=ref(''),post=ref<any>(),view=ref<any>(),busy=ref(false),ready=ref(false),error=ref(''),secret=ref(''),created=ref<any>({}),who=ref(''),provider=ref('oidc'),role=ref('viewer'),name=ref(''),scope=ref('read'),result=ref(''),image=ref(''),search=ref(''),tab=ref(0),category=ref('Все рубрики'),sort=ref('Сначала новые'),layout=ref('list'),now=ref(Date.now()),selected=ref<number[]>([]),newCat=ref(''),unsaved=ref(''),upload=ref<HTMLInputElement>()
const can=(k:string)=>!!db.value&&allowed(db.value,db.value.role,k)
const editor=computed(()=>can('write')),isAdmin=computed(()=>can('manage'))
const account=computed(()=>db.value?.actor==='root'?db.value.owner:db.value?.members.find((m:any)=>m.id===db.value.actor))
const modules=computed(()=>catalog.filter(m=>enabled(db.value,m.id)&&can(m.right)))
const moduleId=computed(()=>page.value==='Расширения'?'extensions':modules.value.find(m=>m[language]===page.value)?.id)
const assistantOpen=ref(false)
const moduleContext=computed(()=>({lang:language,ui:ui.translate,t:(ru:string,en:string)=>language==='en'?ui.translate(en):ru,db:db.value,demo,can,go,edit,show,run:mutate,tell,verify,post:post.value,
 openDraft:(p:any)=>{edit(p);return post.value},query:(b:any)=>request({...b,project:project.value}),closeAI:()=>assistantOpen.value=false,
 create:(when='',title='')=>{edit();post.value.when=when;post.value.title=title}
}))
const groups=computed(()=>[main,[...modules.value.map(m=>[m[language],m.icon]),['Расширения','i-lucide-puzzle','manage']],admin,people].map(g=>g.filter(([,ic,k])=>k==='root'?store.value.root:!k||can(k)||k==='transfer'&&(can('import')||can('export')))))
const settingsPages=computed(()=>[...groups.value[3].slice(1).reverse(),...groups.value[2].filter(x=>['Обмен JSON','Система'].includes(x[0]))])
const sidebar=computed(()=>[groups.value[0],groups.value[1],groups.value[2].filter(x=>!settingsPages.value.includes(x)),[groups.value[3][0],...(settingsPages.value.length?[[settingsPages.value[0][0],'i-lucide-settings-2']]:[])]])
const states=['','Опубликовано','Черновик','Запланировано']
const shelf=computed(()=>demo?shelfIndex(db.value||{}):db.value?.shelf||[])
const tabs=computed(()=>['Все','Опубликованные','Черновики','Запланированные',...(can('drafts')&&can('delete')?['Архив','Корзина']:[])])
const batch=shallowRef<any>(),listError=ref(false),loadingRows=ref(false)
const tabsCount=computed(()=>!demo?(batch.value?.counts||[0,0,0,0,0,0]):[...states.map(x=>db.value?.posts.filter((p:any)=>!x||status(p,now.value)===x).length),
 shelf.value.filter((p:any)=>!p.trashedOn).length,shelf.value.filter((p:any)=>p.trashedOn).length])
const filtered=computed(()=>{
 const held=tab.value>=4
 const rows=held?shelf.value:(db.value?.posts||[])
 return rows.filter((p:any)=>(held?!!p.trashedOn===(tab.value===5):!tab.value||status(p,now.value)===states[tab.value])
   &&(category.value==='Все рубрики'||p.cat===category.value)
   &&[p.title,p.slug,p.cat].join(' ').toLowerCase().includes(search.value.toLowerCase().trim()))
   .sort((a:any,b:any)=>held?(b.trashedOn||b.shelvedAt)-(a.trashedOn||a.shelvedAt):sort.value==='По SEO'?score(b)-score(a):sort.value==='Сначала старые'?a.time-b.time:b.time-a.time)
})
const currentPage=ref(1),pageSize=ref(10)
watch([project,tab,search,category,sort,pageSize],()=>currentPage.value=1)
const totalRows=computed(()=>demo?filtered.value.length:batch.value?.total||0)
watch(()=>demo?filtered.value.length:undefined,n=>n!==undefined&&(currentPage.value=Math.max(1,Math.min(currentPage.value,Math.ceil(n/pageSize.value)))))
const visibleRows=computed(()=>!demo?(batch.value?.items||[]):filtered.value.slice((currentPage.value-1)*pageSize.value,currentPage.value*pageSize.value))
let serial=0
const inList=computed(()=>!demo&&page.value==='Публикации'&&!post.value&&!!db.value)
const refreshRows=ref(0)
watch([inList,project,db,tab,currentPage,pageSize,search,category,sort,refreshRows],(_,old,cleanup)=>{
 const stamp=++serial
 if(!inList.value){batch.value=undefined;return}
 if(old?.[1]!==project.value||old?.[3]!==tab.value||old?.[2]!==db.value)batch.value=undefined
 loadingRows.value=true;listError.value=false
 const timer=setTimeout(async()=>{
  try{
   const query={page:currentPage.value,size:pageSize.value,q:search.value.slice(0,400),tab:tab.value,
    cat:category.value==='Все рубрики'?'':category.value,sort:sort.value==='По SEO'?'seo':sort.value==='Сначала старые'?'old':'new'}
   const data=await request({op:'browse',project:project.value,query})
   if(stamp!==serial)return
   batch.value=data;currentPage.value=data.page
  }catch{if(stamp===serial){batch.value=undefined;listError.value=true}}
  finally{if(stamp===serial)loadingRows.value=false}
 },old?.[6]!==search.value?160:0)
 cleanup(()=>clearTimeout(timer))
})
// Load the selected project only when a module actually needs full documents.
let navigation=0
async function expandProject(callback:()=>void){
 const code=project.value,seq=++navigation
 try{
  const response=await request({op:'load',compact:true,expand:code})
  if(seq!==navigation||code!==project.value)return
  if(!response.projects?.some((p:any)=>p.id===code)){store.value=response;choose('');return}
  store.value=response
  callback()
 }catch{tell('Не удалось открыть редакцию. Проверьте подключение.',true)}
}
function withStory(item:any,callback:(p:any)=>void){
 if(demo||!db.value?.stats&&!item?.summary)return callback(item)
 expandProject(()=>{
  const p=item&&db.value.posts.find((x:any)=>x.id===item.id)
  if(item&&!p)return tell('Статья не найдена',true)
  callback(p)
 })
}
const url=computed(()=>'/api/v1/'+project.value+'/posts')
const date=(t:any)=>new Date(t).toLocaleDateString('ru',{day:'numeric',month:'short',year:'numeric'}).replace(' г.','')
const hour=(t:any)=>new Date(t).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})
function snapshotOf(p:any){
 const {invalidJSON,...content}=p
 return JSON.stringify(content)
}
const changed=computed(()=>!!post.value&&(invalidDocument.value||post.value.invalidJSON||snapshotOf(post.value)!==unsaved.value))
const dirty=()=>changed.value
const duration=(body:string)=>reading(body).readingMinutes+' '+moduleContext.value.t('мин чтения','min read')
const editorDuration=computed(()=>duration(post.value?.body||''))
const languageChoices=computed(()=>{
 const names=new Intl.DisplayNames([ui.lang],{type:'language'})
 const options=db.value.suite.languages.map((value:string)=>{
  try{return {value,label:names.of(value)+' · '+value}}catch{return {value,label:value}}
 })
 return [{value:'auto',label:moduleContext.value.t('Как в проекте','Project default')+' · '+options[0].value},...options]
})
function reset(){currentPage.value=1;search.value='';category.value='Все рубрики';tab.value=0;selected.value=[]}
const decision=shallowRef<null|(()=>void)>(null)
function verify(label:string,fn:()=>void){decision.value=fn;ask(label)}
function agree(){const fn=decision.value;decision.value=null;close();fn?.()}
function go(p:string,forced=false){
 if(!forced&&dirty()){verify('Выйти без сохранения?',()=>go(p,true));return false}
 navigation++
 if(db.value?.stats&&!['Обзор','Публикации'].includes(p)){expandProject(()=>go(p,forced));return false}
 window.history.replaceState(null,'',location.pathname+location.search+(p==='Расширения'?'#extensions':modules.value.find(m=>m[language]===p)?'#'+modules.value.find(m=>m[language]===p)?.id:p==='Для ИИ-агентов'?'#agents':p==='Интеграции'?'#integrations':p==='Настройки'?'#encoding':''))
 post.value=null;page.value=p;drawer.value=false;modal.value='';result.value='';reset();newCat.value='';name.value=''
 if(db.value)cfg.value=JSON.parse(JSON.stringify(db.value))
 window.scrollTo(0,0);return true
}
function choose(id:string){if(dirty()){verify('Сменить проект без сохранения?',()=>{post.value=null;choose(id)});return}project.value=id;localStorage.setItem('lita:project',id);go(modules.value.find(m=>'#'+m.id===location.hash)?.[language]||(location.hash==='#extensions'&&can('manage')?'Расширения':location.hash==='#encoding'?(can('manage')?'Настройки':'Мой профиль'):location.hash==='#integrations'?'Интеграции':location.hash==='#agents'?'Для ИИ-агентов':'Обзор'),true)}
function ask(text:string){error.value='';modal.value=text}
function show(p:any){if(!p.summary){view.value=p;ask('Предпросмотр');return}withStory(p,row=>{view.value=row;ask('Предпросмотр')})}
function newProject(){created.value={id:'',name:'',domain:''};ask('Новый проект')}
function close(){if(modal.value==='Импорт JSON'){sourceFile.value=null;jsonData.value=null};modal.value='';secret.value='';decision.value=null}
async function request(b:any){
 if(b.op==='media'&&b.file){
   const form=new FormData()
   form.append('meta',JSON.stringify({project:b.project,rev:b.rev}))
   form.append('file',b.file)
   b=form
 }
 return await $fetch<any>('/api/console',{method:'POST',headers:{'x-litavello':'console','accept-language':language},body:b})}
let demoSnapshot:string|null=null
const demoKey='lita:demo:projects-v3'
const allCodes=computed(()=>[...(store.value.projects||[]),...(store.value.trash||[])])
function saveDemo(projects:any[],trash=store.value.trash||[]){
 if(localStorage.getItem(demoKey)!==demoSnapshot)throw Error('Данные изменились. Обновите страницу.')
 const next=JSON.stringify({projects,trash})
 localStorage.setItem(demoKey,next)
 demoSnapshot=next
 store.value.projects=projects
 store.value.trash=trash
}
function sample(){
 if(allCodes.value.some(p=>p.id==='sample'))return
 try{
  const d=demoData({...initial(),role:'admin',actor:'root'})
  saveDemo([...store.value.projects,d]);choose(d.id);go('Публикации',true)
 }catch{tell('Не удалось сохранить проект',true)}
}
async function lifecycle(item:any,restore:boolean,confirm:string){
 if(!store.value.root||busy.value||confirm!==item.id)return false
 busy.value=true
 try{
  if(demo){
   const {projects,trash}=store.value
   if(restore){
    const {trashedAt,...active}=item
    saveDemo([...projects,active],trash.filter((x:any)=>x.id!==item.id))
   }else saveDemo(projects.filter((x:any)=>x.id!==item.id),[...trash,{...item,paused:true,trashedAt:Date.now()}])
  }else store.value=await request({op:restore?'restoreProject':'removeProject',project:item.id,rev:item.rev,confirm})
  choose(restore?item.id:store.value.projects[0]?.id||'')
  if(db.value)go('Настройки',true)
  tell(restore?'Проект восстановлен':'Проект в корзине')
  return true
 }catch(e:any){tell(e.data?.message||'Не удалось сохранить проект',true);return false}
 finally{busy.value=false}
}
async function start(){
 try{
 if(demo){
 if(sessionStorage.getItem('lita:demo-session')!=='open'){store.value={local:true,providers:[]};return}
 demoSnapshot=localStorage.getItem(demoKey)
 const saved=JSON.parse(demoSnapshot||'{"projects":[],"trash":[]}')
 store.value={projects:saved.projects.map((d:any)=>demoData({...d,role:'admin',actor:'root'})),trash:saved.trash,root:true,user:'Администратор',providers:[]}
 }else store.value=await request({op:'load',compact:true})
 if(!demo&&store.value.user&&store.value.local&&location.hash.startsWith('#invite=')){
   store.value={local:true,providers:[],resume:true}
   return
 }
 if(!store.value.user)return
 const id=localStorage.getItem('lita:project')
 choose(store.value.projects?.find((a:any)=>a.id===id)?.id||store.value.projects?.[0]?.id||'')
 const last=sessionStorage.getItem('lita:page')
 sessionStorage.removeItem('lita:page')
 const prev=last&&[...main,...admin,...people][Number(last)]?.[0]
 if(prev&&db.value&&groups.value.flat().some(x=>x[0]===prev))go(prev,true)
 }catch{error.value='Не удалось открыть редакцию. Проверьте подключение.'}
 finally{ready.value=true}
}
onMounted(()=>{start();setInterval(()=>{now.value=Date.now()},3000);window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}})})
async function login(data:any){
 try{
  if(demo){
    if(data.login!=='demo'||data.password!=='demo')throw Error()
    sessionStorage.setItem('lita:demo-session','open')
  }else{
   const response=await request({op:'login',...data})
   if(response.mustChangePassword){error.value='';return response}
  }
  error.value='';await start()
 }catch(e:any){error.value=data.invitation&&e.statusCode===401?moduleContext.value.t('Ссылка истекла, уже использована или заменена. Запросите новую у администратора.','This link has expired, was used or was replaced. Ask the administrator for a new link.'):e.data?.message||'Войти не удалось. Проверьте пароль и настройки сервера.'}
}
async function logout(force=false){
 if(dirty()&&force!==true)return verify('Выйти без сохранения?',()=>logout(true))
 try{
  if(demo)sessionStorage.removeItem('lita:demo-session')
  else await request({op:'logout'})
  post.value=null;close();store.value={};sessionStorage.removeItem('lita:page')
  location.replace(location.pathname+location.search)
 }catch{tell('Не удалось выйти',true)}
}
async function restored(id:string,d:any){
 if(demo){
   Object.assign(d,{init05:true,init06:true,init08:true,role:'admin',actor:'root',sessions:[]})
   const arr=[...store.value.projects,demoData(d)]
   saveDemo(arr)
 }else store.value=await request({op:'load',compact:true})
 choose(id);go('Обзор',true);tell('Проект восстановлен')
}
function demoData(d:any){
 prepare(d)
 d.capabilities={agents:[],destinations:['preview']}
 for(const p of d.posts)if(p.state===3){p.state=1;p.scheduled=true}
 if(!d.init08){
 d.init08=true;d.suite.languages=['en','ru','fr']
 d.posts.forEach((p:any)=>p.locale||=language)
 d.installed.flows='0.7.1';d.suite.monitor=[{source:'Sample RSS',minutes:30,limit:10,category:d.cats[0]}]
 }
 if(!d.init05){
 d.init05=true
 if(!d.types.some((t:any)=>t.id==='review'))d.types.push({id:'review',name:'Обзор ЖК',fields:[{key:'district',label:'Район',kind:'text',required:true},{key:'price',label:'Цена от, ₽',kind:'number'},{key:'ready',label:'Дом сдан',kind:'boolean'}],layout:['heading','paragraph','gallery','cta']})
 }
 d.traffic??=Array.from({length:7},(_,i)=>({day:new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10),hits:0}))
 for(const [i,url] of d.media.entries())if(!d.files.some((f:any)=>f.url===url))d.files.push({id:crypto.randomUUID(),url,name:'Фото '+(i+1),folder:'',credit:'',alt:''})
 if(!d.init06){
 d.init06=true
 if(!d.services.length)d.services.push({id:'reader06',name:'Сайт компании',role:'reader',active:true,expires:null},{id:'editor06',name:'Редакционный бот',role:'author',active:true,expires:null})
 d.usage=d.services.map((s:any,j:number)=>({id:s.id,days:d.traffic.map((x:any,i:number)=>({day:x.day,hits:(j?[18,31,12,24,40,33,21]:[110,152,87,165,192,121,179])[i]})),writes:d.traffic.map((x:any,i:number)=>({day:x.day,hits:j?i+2:0}))}))
 d.flows.push({id:crypto.randomUUID(),name:'Анонсы редакции',active:false,mode:'all',event:'post.published',targets:['telegram','vk'],conditions:[{field:'score',value:'60'}]})
 }
 if(d.usage?.length)d.traffic=d.traffic.map((x:any,i:number)=>({...x,hits:d.usage.reduce((n:number,u:any)=>n+(u.days[i]?.hits||0),0)}))
 if(!d.sessions){
 const base={created:Date.now(),expires:Date.now()+604800000,provider:'Демо',name:d.owner.name,actor:'root'}
 d.sessions=[{...base,id:'here',device:navigator.userAgent,current:true},{...base,id:'other',device:'Safari · macOS'}]
 if(!d.members.some((m:any)=>m.id==='anna'))d.members.push({id:'anna',name:'Анна Миронова',provider:'token',sub:'anna-demo',role:'reviewer',active:true})
 record(d,{actor:'root',role:'admin'},'login','Демо')
 }
 return d
}
function log(d:any,event:string){d.logs.unshift({event,at:new Date().toISOString(),status:'Демо · без отправки',id:crypto.randomUUID()})}
async function mutate(b:any,msg='Сохранено'){
 if(busy.value)return false
 busy.value=true;error.value=''
 try{
 if(demo){
 const arr=JSON.parse(JSON.stringify(store.value.projects)),d=arr.find((x:any)=>x.id===project.value)
 if(b.op==='create')arr.push(demoData({...empty(b.id,b.name,b.domain),role:'admin',actor:'root',init08:true,init05:true,init06:true,sessions:[]}))
 const actor=b.asReviewer?'anna':'root',role=b.asReviewer?'reviewer':'admin'
 if(['package','module','feedImport','plan'].includes(b.op))extensionChange(d,b,role,actor)
 if(actions04.includes(b.op))workflow(d,b,role,actor)
 if(b.op==='terminate')d.sessions=d.sessions.filter((s:any)=>s.id!==b.id)
 if(lifecycleOps.includes(b.op))moveStory(d,b,role,actor)
 if(b.op==='save'){
 const old=d.posts.find((x:any)=>x.id===b.id)
 d.posts=d.posts.filter((x:any)=>x.id!==b.id)
 if(b.op==='save'){const row=saveRevision(d,{...b.post},old,actor);d.posts.unshift(row);if(b.submit)workflow(d,{op:'submit',id:row.id},role,actor)}
 const was=old&&status(old)===states[1],is=b.op==='save'&&status(b.post)===states[1]
 if(is||was)log(d,is?was?'post.updated':'post.published':'post.unpublished')
 }
 if(controlOps.includes(b.op)){
 const r=control(d,b,'admin','root',{demo:true,s3:true,urls:[],token:(k:string)=>'demo_'+k+'_'+crypto.randomUUID(),hash:()=>'',dispatch:()=>{log(d,'test');const h=d.hooks.find((x:any)=>x.id===b.id||x.id===d.logs.find((l:any)=>l.id===b.id)?.rule);if(h)d.pending.push({rule:h.id,url:h.url,item:d.logs[0],tries:0,next:0});return {}}})
 secret.value=r.token||''
 }
 if(b.op==='import'){
 const doc=restore(bundle.parse(b.data))
 doc.posts.forEach((p:any)=>p.body=DOMPurify.sanitize(p.body))
 const r=merge(d,doc,b.mode);msg='Сохранено '+r.saved+' · пропущено '+r.skipped
 }
 if(b.op==='settings')Object.assign(d,b.cfg)
 if(b.op==='media'){lastUrl=b.src;if(!d.media.includes(b.src)){d.media.unshift(b.src);d.files.unshift({id:crypto.randomUUID(),name:b.name,url:b.src,alt:'',folder:'',credit:''})}else msg='Такое изображение уже есть'}
 if(b.op==='cats')d.cats=b.cats
 if(b.op==='key'){secret.value='demo_'+crypto.randomUUID();d.keys.push({id:Date.now(),prefix:secret.value.slice(0,10),scope:b.scope,name:b.name})}
 if(b.op==='revoke')d.keys=d.keys.filter((x:any)=>x.id!==b.id)
 if(b.op==='test')log(d,'test')
 if(d&&!['load','create'].includes(b.op))record(d,{actor,role},b.submit?'submit':b.op,b.id||b.post?.id||b.value?.name)
 saveDemo(arr)
 }else{
 const r=await request({...b,compact:true,expand:!post.value&&['Публикации','Обзор'].includes(page.value)?undefined:project.value,project:project.value,rev:db.value?.rev})
 if(r.uploaded)lastUrl=r.uploaded;if(r.duplicate)msg='Такое изображение уже есть';if(!r.projects){store.value=r;post.value=null;return false};secret.value=r.token||''
 if(r.delivery==='accepted')msg='Почтовый сервис принял приглашение'
 if(r.temporaryPassword){
  const email=b.value?.email||db.value.members.find((m:any)=>m.id===b.id)?.email
  const hash=new URLSearchParams({invite:r.temporaryPassword,project:project.value,email})
  secret.value=location.origin+'/?lang='+ui.lang+'#'+hash
  delete r.temporaryPassword
 }
 delete r.token;store.value=r;if(b.op==='import')msg='Сохранено '+r.saved+' · пропущено '+r.skipped;if(!db.value&&b.op!=='create')choose('')
 }
 if(secret.value)ask(b.op==='account'?'Ссылка входа на 24 часа':'Секрет · сохраните сейчас')
 if(msg)tell(msg);return true
 }catch(e:any){error.value=e.data?.message||(demo?(e.issues?'Проверьте обязательные поля':e.message):'')||'Не удалось сохранить изменения. Проверьте подключение и место в хранилище.';tell(error.value,true);return false}finally{busy.value=false}
}
const domainOk=(s:string)=>/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s)
async function addProject(){
 const {name,id,domain}=created.value
 if(!name.trim()||!validSlug(id)||!domainOk(domain)||id.length>50||name.length>60||allCodes.value.some((x:any)=>x.id===id))return tell('Нужны название, уникальный код латиницей и домен без https://',true)
 if(await mutate({op:'create',name,id,domain},'Проект создан'))choose(id)
}
function edit(p?:any,dup=false){
 if(!demo&&(db.value?.stats||p?.summary))return withStory(p,row=>edit(row,dup))
 if(!editor.value)return show(p)
 const base={locale:undefined,social:{},profiles:{},type:"article",fields:{},blocks:[],author:db.value.author,tags:[],id:0,title:'',body:'',slug:'',img:'',alt:'',meta:'',desc:'',og:'',noindex:false,cat:db.value.cats[0],when:'',state:2}
 post.value=p?{...base,...JSON.parse(JSON.stringify(p)),when:p.state===2&&!p.scheduled?'':toLocal(p.when),...dup?{id:0,translationGroup:undefined,title:p.title+' (копия)',slug:'',state:2,when:''}:{}}:base
 invalidDocument.value=false;recovery.value='';unsaved.value=snapshotOf(post.value);window.scrollTo(0,0)
}
function auto(){const p=post.value;p.meta=Array.from(p.title).slice(0,65).join('');p.desc=plain(p.body).slice(0,160);p.slug||=articleSlug(p.title)}
const ArticlePreview=defineAsyncComponent(()=>import('~~/extensions/ArticlePreview.vue'))
const lastInput=shallowRef<any>()
const editorDoc=computed(()=>lastInput.value?.owner===post.value?lastInput.value.raw:{type:'doc',content:documentOf(post.value).content.map(({id,...n}:any)=>n)})

const invalidDocument=ref(false)
function updateRich(doc:any){
 lastInput.value={owner:post.value,raw:doc}
 try{
 const value=editedDocument(doc.content||[],post.value.document)
 post.value.document=value
 post.value.body=richHTML(value)
 invalidDocument.value=false
 }catch{invalidDocument.value=true;tell(language==='ru'?'Проверьте формат и размер документа':'Invalid or oversized document',true)}
}
function exportCurrent(format:string){
 const p=post.value
 if(invalidDocument.value)return tell(limitMessage,true)
 if(format==='json')return downloadFile(documentOf(p),p.slug||'article','json','utf-8')
 const value=format==='html'?p.body:exportText(p.body,format==='md')
 downloadFile(value,p.slug||'article',format,'utf-8')
}
async function importDocument(e:any){
 const file=e.target.files?.[0];e.target.value=''
 if(!file)return
 try{
 if(file.size>262144)throw Error()
 const doc=validateDocument(JSON.parse(await file.text()))
 const blocks=doc.mode==='blocks'?doc.content:[]
 const body=blocks.length?renderBlocks(blocks,true):doc.mode==='rich'?richHTML(doc):''
 const apply=()=>{lastInput.value=undefined;Object.assign(post.value,{document:doc,body,blocks});invalidDocument.value=false;docKey.value++}
 if(post.value.body)verify(language==='ru'?'Заменить содержимое статьи?':'Replace article content?',apply)
 else apply()
 }catch{tell(language==='ru'?'Проверьте формат и размер документа':'Invalid or oversized document',true)}
}
const docKey=ref(0),docFile=ref<HTMLInputElement>()
const meter=computed(()=>sizeOfArticle(post.value||{}))
const limitMessage=language==='ru'?'Лимит статьи превышен. Сократите текст или используйте ссылки на медиа.':'Article too large. Shorten the text or use media links.'
async function save(state:number,submit=false){
 if(busy.value)return
 recovery.value=''
 if(invalidDocument.value&&post.value.blocks.length)invalidDocument.value=false
 if(invalidDocument.value||meter.value.over||!withinTitleLimit(post.value.title))return tell(limitMessage,true)
 if(post.value.invalidJSON)return tell('Проверьте JSON в дополнительных полях',true)
 const p={...post.value,state,time:Date.now()}
 try{normalize(db.value,p)}catch(e:any){return tell(e.message,true)}
 p.document=documentOf(p)
 p.slug||=articleSlug(p.title)
 if(!p.title.trim()||state===1&&!plain(p.body))return tell('Заполните заголовок и текст',true)
 if(!validSlug(p.slug)||db.value.posts.some((x:any)=>x.slug===p.slug&&x.id!==p.id))return tell('Нужен уникальный адрес из латинских букв, цифр и дефисов',true)
 const original=db.value.posts.find((x:any)=>x.id===p.id)
 const when=new Date(p.when||Date.now())
 if(!Number.isFinite(+when)||p.when&&toLocal(when)!==p.when.slice(0,16))return tell('Проверьте дату и время публикации',true)
 p.scheduled=!!p.when
 p.when=p.when&&original?.when&&toLocal(original.when)===p.when?original.when:when.toISOString()
 const id=p.id;p.id||=Date.now()
 const draft=JSON.stringify(post.value)
 const saved=await mutate({op:'save',id,post:p,submit},(submit?'На согласовании':status(p))+' · '+duration(p.body))
 if(!post.value)return
 if(!saved){recovery.value=error.value;return}
 if(JSON.stringify(post.value)!==draft){
   post.value.id=p.id
   recovery.value='Последние изменения ещё не сохранены'
   return
 }
 go(submit?'Согласование':'Публикации',true)
}
function remove(p:any){
 const days=db.value.trashDays
 const note=days?' Автоудаление через '+days+' дн.':' Автоудаление отключено.'
 verify('Переместить в корзину? '+p.title+note,()=>mutate({op:'remove',id:p.id},'В корзине'))
}
function archivePost(p:any){
 verify('Перенести в архив и снять с публикации? '+p.title,()=>mutate({op:'archivePost',id:p.id},'В архиве'))
}
function actions(p:any){return [{label:'Предпросмотр',icon:'i-lucide-eye',onSelect:()=>show(p)},...can('history')?[{label:'История версий',icon:'i-lucide-history',onSelect:()=>historyOf(p)}]:[],...can('export')?[{label:'Экспорт статьи',icon:'i-lucide-download',onSelect:()=>download({id:p.id})}]:[],...can('publish')&&(p.state===1||p.published)?[{label:'Снять с публикации',icon:'i-lucide-eye-off',onSelect:()=>verify('Снять с публикации?',()=>mutate({op:'unpublish',id:p.id}))}]:[],...editor.value?[{label:'Редактировать',icon:'i-lucide-pencil',onSelect:()=>edit(p)},{label:'Дублировать',icon:'i-lucide-copy',onSelect:()=>edit(p,true)}]:[],...can('delete')&&can('drafts')&&(p.state===2&&!p.published||can('publish'))?[{label:'В архив',icon:'i-lucide-archive',onSelect:()=>archivePost(p)},{label:'В корзину',icon:'i-lucide-trash-2',color:'error',onSelect:()=>remove(p)}]:[]]}
async function cats(c:string,del=false){
 if(!c||!del&&db.value.cats.includes(c))return tell('Проверьте название рубрики',true)
 if(del&&(db.value.cats.length<2||db.value.posts.some((x:any)=>x.cat===c)))return tell('Нельзя удалить используемую или последнюю рубрику',true)
 if(await mutate({op:'cats',cats:del?db.value.cats.filter((x:any)=>x!==c):[...db.value.cats,c]}))newCat.value=''
}
function linkCover(){const src=image.value.trim();if(!/^https:\/\/[^\s]+$/.test(src))return tell('Введите ссылку HTTPS',true);pick(src)}
function openImage(ed?:any){inline.value=ed;image.value='';caption.value='';ask(ed?'Вставить изображение':'Выбрать обложку')}
function openLink(ed:any){
 inline.value=ed;anchor.value=ed.state.doc.textBetween(ed.state.selection.from,ed.state.selection.to,' ');href.value=ed.getAttributes('link').href||'';ask('Добавить ссылку')
}
function link(){
 if(!/^(https?:\/\/|mailto:|\/(?![\/\\]))[^\s]+$/i.test(href.value))return tell('Проверьте ссылку',true)
 inline.value.chain().focus().extendMarkRange('link').insertContent({type:'text',text:anchor.value||href.value,marks:[{type:'link',attrs:{href:href.value}}]}).run();close()
}
function pick(src:string){if(modal.value==='Вставить изображение'){inline.value.chain().focus().setImage({src,alt:caption.value}).run();close();return}if(post.value){post.value.img=src;post.value.alt=db.value.files.find((x:any)=>x.url===src)?.alt||'';close()}else{image.value=src;ask('Изображение')}}
let lastUrl=''
async function refreshSystem(){
 store.value=await request({op:'load',compact:true,expand:project.value})
}
async function uploadMany(files:any){
 for(const f of Array.from(files) as File[]){
 if(f.size>(store.value.mediaMax||1)*1000000||!['image/jpeg','image/png','image/webp'].includes(f.type)){tell('Нужны JPEG, PNG или WebP до '+(store.value.mediaMax||1)+' MB',true);continue}
 const src=demo?await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)}):undefined
 if(await mutate({op:'media',name:f.name,src,file:f},'Файл загружен')&&post.value){pick(lastUrl);break}
 }
}
async function loadFile(e:any){const files=Array.from(e.target.files);e.target.value='';await uploadMany(files)}
async function settings(){
 const {name,domain,path,author}=cfg.value
 if(!name.trim()||!author.trim()||!domainOk(domain)||!/^\/(?:[a-z0-9-]+\/)*$/.test(path))return tell('Проверьте домен и путь со слешем в начале и конце',true)
 if(await mutate({op:'settings',cfg:{name,domain,path,author}},demo?'Настройки сохранены в демо':'Настройки сохранены')){
 cfg.value=JSON.parse(JSON.stringify(db.value));if(secret.value)ask('Секрет подписи')
 }
}
async function copy(s:string){try{await navigator.clipboard.writeText(s);tell('Скопировано')}catch{window.prompt('Скопируйте текст вручную',s)}}
const historyId=ref(0),revView=ref<any>(),jsonInput=ref<HTMLInputElement>(),importMode=ref('skip'),jsonData=ref<any>()
function historyOf(p:any){
 if(p.summary)return withStory(p,historyOf)
 historyId.value=p.id;revView.value=null;ask('История версий')
}
async function rollback(v:any){
 verify('Восстановить версию '+v.number+' как черновик? Несохраненные изменения будут потеряны.',async()=>{
 if(await mutate({op:'rollback',id:historyId.value,revision:v.id},'Версия восстановлена'))edit(db.value.posts.find((p:any)=>p.id===historyId.value))
 })
}
async function download(selection:any){
 try{
 let data
 if(demo){
 const src=subset(db.value,selection),replace:any={}
 for(const v of src.media.filter((m:string)=>/^\d+\.jpg$/.test(m))){
 const blob=await (await fetch('/'+v)).blob()
 replace[v]=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})
 }
 data=pack(src,replace)
 }else data=await request({op:'export',project:project.value,selection})
 downloadFile(data,project.value+'-'+(selection.id||selection.cat||selection.only||'posts'))
 }catch(err:any){tell(err.message==='limit'?'Размер файла превышает 24 МБ':'Не удалось экспортировать выбранные материалы',true)}
}
const sourceFile=shallowRef<any>(),readAs=ref('auto'),readError=ref(''),detected=ref(''),uncertain=ref(false)
const charsets=Object.entries(formats).map(([value,label])=>({label,value}))
function parseSelection(choice:string){
 readAs.value=choice;jsonData.value=null;detected.value='';readError.value='';uncertain.value=false
 try{
 const input=sourceFile.value
 const result=parseFile(input.bytes,choice,input.name)
 detected.value=formats[result.encoding]
 uncertain.value=result.guessed
 jsonData.value=bundle.parse(result.value)
 }catch(err:any){
 readError.value=err.message==='limit'?'Размер файла превышает 24 МБ':err.message==='conflict'?'Маркер файла не совпадает с выбранной кодировкой. Выберите автоопределение.':'Проверьте кодировку и формат litavello.content/1.'
 }
}
async function readJSON(e:any){
 const f=e.target.files?.[0];e.target.value='';if(!f)return
 if(f.size>maxBytes)return tell('Размер файла превышает 24 МБ',true)
 try{
 sourceFile.value={name:f.name,bytes:new Uint8Array(await f.arrayBuffer())}
 parseSelection(preferences().input)
 importMode.value='skip'
 ask('Импорт JSON')
 }catch{tell('Не удалось прочитать файл',true)}
}
async function downloadSpec(){
 try{
 const spec=await $fetch('/openapi.json',{responseType:'json'})
 downloadFile(spec,language==='en'?'openapi.en':'openapi')
 }catch{tell('Не удалось скачать спецификацию',true)}
}
async function importJSON(){
 if(!jsonData.value||uncertain.value)return
 if(await mutate({op:'import',data:jsonData.value,mode:importMode.value})){close();go('Публикации',true)}
}
const future=computed(()=>post.value?.when&&Date.parse(post.value.when)>now.value)
const tbar=[[{kind:'undo',icon:'i-lucide-undo-2'},{kind:'redo',icon:'i-lucide-redo-2'}],[{kind:'heading',level:2,icon:'i-lucide-heading-2'},{kind:'heading',level:3,icon:'i-lucide-heading-3'},{kind:'mark',mark:'bold',icon:'i-lucide-bold'},{kind:'mark',mark:'italic',icon:'i-lucide-italic'},{kind:'mark',mark:'underline',icon:'i-lucide-underline'}],[{kind:'bulletList',icon:'i-lucide-list'},{kind:'orderedList',icon:'i-lucide-list-ordered'},{kind:'blockquote',icon:'i-lucide-text-quote'}]]
</script>
<template>
<UApp :locale="ru">
<input ref="jsonInput" hidden type="file" accept=".json" @change="readJSON">
<input ref="upload" :multiple="!post" hidden type="file" accept="image/png,image/webp,image/jpeg" @change="loadFile">
<div v-if="!ready" class="center"><img src="/logo.svg" width="172"></div>
<div v-else-if="!db" class="center">
 <div class="panel stack login" :class="{welcome:store.user&&store.root}"><USelect v-if="!activation" aria-label="Language" style="width:116px" :items="ui.enabled" :model-value="ui.lang" @update:model-value="switchLanguage"/>
 <img src="/logo.svg" width="166"><h2>{{store.user?(store.root?'Добро пожаловать в Litavello':'Проекты'):activation?moduleContext.t('Создайте пароль','Create your password'):'Вход в редакцию'}}</h2>
 <LoginPanel @activation="v=>{activation=v;error=''}" v-if="!store.user" :store="store" :lang="language" :demo="demo" :submit="login"/>
 <template v-else-if="store.root">
  <p>Создайте первый проект или перенесите редакцию из архива.</p>
  <div class="launch">
   <UButton size="lg" icon="i-lucide-plus" @click="newProject">Создать проект</UButton>
   <ProjectArchive compact :projects="allCodes" :demo="demo" :done="restored" :lang="language"/>
  </div>
  <UButton v-if="demo&&!allCodes.some(x=>x.id==='sample')" class="sample" variant="soft" icon="i-lucide-newspaper" @click="sample">Открыть пример · 4 статьи</UButton>
  <ProjectTrash :trash="store.trash" :lang="language" :busy="busy" :run="lifecycle"/>
 </template>
 <p v-else>Передайте администратору идентификатор для назначения роли: {{store.user}}</p>
 <UButton v-if="store.user" variant="ghost" color="neutral" icon="i-lucide-log-out" @click="logout()">Выйти</UButton>
 <p v-if="error" class="text-error">{{error}}</p></div>
</div>
<template v-else>
<div v-if="drawer" class="veil" @click="drawer=false"></div>
<aside :class="{open:drawer}">
<div class="brand"><img src="/logo.svg" width="148" alt="Litavello"><span>v0.14.0</span></div>
<UDropdownMenu :items="[store.projects.map((x:any)=>({label:x.name,icon:x.id===project?'i-lucide-check':'i-lucide-layers',onSelect:()=>choose(x.id)})),store.root?[{label:'Новый проект',icon:'i-lucide-plus',onSelect:newProject}]:[]]" :content="{align:'start'}">
 <UButton class="switch" color="neutral" variant="outline" trailing-icon="i-lucide-chevrons-up-down"><strong>{{db.name.slice(0,1)}}</strong><div>{{db.name}}<small>{{db.domain}}</small></div></UButton>
</UDropdownMenu>
<nav v-for="(group,i) in sidebar" :key="i" v-show="group.length">
 <div class="caption">{{['Контент','Расширения','Интеграция','Управление'][i]}}</div>
 <UButton v-for="[p,ic] in group" :key="p" :icon="ic" color="neutral" variant="ghost" :class="{active:page===p}" @click="go(p)">{{p}}</UButton>
</nav>
<div class="bottom">
<UButton v-if="isAdmin" icon="i-lucide-book-open" trailing-icon="i-lucide-arrow-up-right" color="neutral" variant="ghost" href="/reference.html" external target="_blank">Документация API</UButton>
<button class="person text-left" @click="go('Мой профиль')"><span><img v-if="portrait(db)" class="size-full rounded-full" :src="portrait(db)" alt=""><template v-else>{{initials(account?.name||store.user)}}</template></span><div>{{account?.name||store.user}}<small>{{roleTitle(db,db.role)}}</small></div></button>
</div>
</aside>
<main>
<header>
 <UButton class="mobile" icon="i-lucide-menu" variant="ghost" color="neutral" aria-label="Меню" @click="drawer=true"/>
 <span class="crumb"><UIcon name="i-lucide-panels-top-left"/>{{db.name}}<UIcon name="i-lucide-chevron-right"/></span>
 <b>{{post?'Редактор':page}}</b><div class="grow"></div>
 <USelect aria-label="Language" style="width:116px" :items="ui.enabled" :model-value="ui.lang" @update:model-value="switchLanguage"/>
 <UButton v-if="enabled(db,'inbox')&&can('drafts')" :aria-label="moduleContext.t('Уведомления','Inbox')" variant="ghost" color="neutral" icon="i-lucide-bell" @click="go(language==='en'?'Inbox':'Уведомления')"/>
 <UPopover><UButton class="mode"   variant="ghost" color="neutral" icon="i-lucide-lock-keyhole">{{demo?'Закрытое демо':'Внутренняя сеть'}}</UButton>
 <template #content><p class="p-4 max-w-72">{{demo?'Сохранение в этом браузере. Запросы, ключи и вебхуки имитируются без подключения к компании.':'Доступ к данным ограничен текущей ролью проекта.'}}</p></template></UPopover>
 <div class="separator"></div><UButton color="neutral" variant="ghost" icon="i-lucide-eye" class="feed" aria-label="Лента сайта" @click="go('Лента сайта')"><span class="feed-caption">Лента сайта</span></UButton>
 <UButton variant="soft" color="neutral" icon="i-lucide-log-out" aria-label="Выйти" @click="logout()"><span class="hidden sm:inline">Выйти</span></UButton>
</header>
<section :class="{'settings-home':!post&&page==='Настройки','posts-home':!post&&page==='Публикации'}">
<template v-if="!post">
<div class="bar wrap top"><div><h1>{{page}}</h1><small v-if="page==='Обзор'">{{db.name}} · {{date(now)}}</small></div><div class="grow"></div>
<template v-if="['Публикации','Рубрики'].includes(page)">
<UButton v-if="can('import')" variant="outline" color="neutral" icon="i-lucide-upload" @click="jsonInput?.click()">Импорт</UButton>
<UButton v-if="can('export')" variant="outline" color="neutral" icon="i-lucide-download" @click="download(page==='Рубрики'?{only:'categories'}:{})">Экспорт</UButton>
</template>
<UButton v-if="['Обзор','Публикации'].includes(page)&&editor"  icon="i-lucide-plus" size="lg" @click="edit()">Создать пост</UButton>
<UButton v-if="page==='Медиатека'&&can('media')" icon="i-lucide-upload" @click="upload?.click()">Загрузить</UButton>
<UButton v-if="page==='Лента сайта'" icon="i-lucide-arrow-left" variant="outline" color="neutral" @click="go('Публикации')">В редакцию</UButton>
</div>
<div v-if="settingsPages.some(x=>x[0]===page)" class="bar wrap mb-5">
 <UButton v-for="[p,icon] in settingsPages" :key="p" :icon="icon" :variant="page===p?'soft':'ghost'" :color="page===p?'primary':'neutral'" @click="go(p)">{{p}}</UButton>
</div>
<ProjectArchive v-if="page==='Настройки'&&store.root" :key="project" :db="db" :projects="allCodes" :demo="demo" :done="restored" :lang="language"/>

<Studio v-if="moduleId" :key="project+moduleId" :id="moduleId" :ctx="moduleContext"/>
<div v-if="page==='Обзор'&&modules.length" class="bar wrap mb-5"><UButton v-for="m in modules" :key="m.id" :icon="m.icon" color="neutral" variant="outline" @click="go(m[language])">{{m[language]}}</UButton></div>
<Overview v-if="page==='Обзор'" :db="db" :edit="edit" :go="go" :now="now" :demo="demo"/>
<TypeBuilder v-if="page==='Типы контента'" :key="project" :db="db" :run="mutate" :verify="verify"/>
<template v-if="page==='Публикации'">
<div class="tabs post-tabs">
 <UButton v-for="(t,i) in tabs" :aria-pressed="tab===i" :key="t" :class="{picked:i===tab}" variant="ghost" color="neutral" @click="tab=i">{{t}}<span>{{tabsCount[i]}}</span></UButton>
</div>
<div class="tools posts-toolbar">
<UInput v-model="search" class="search" icon="i-lucide-search" placeholder="Поиск по публикациям" aria-label="Поиск по публикациям" size="lg"><template v-if="search" #trailing><UButton color="neutral" variant="link" icon="i-lucide-x" aria-label="Очистить" @click="search=''"/></template></UInput>
<div class="grow"></div>
<USelect v-model="category" :items="['Все рубрики',...db.cats]" icon="i-lucide-list-filter" size="lg" aria-label="Рубрика"/>
<USelect v-if="tab<4" v-model="sort" :items="['Сначала новые','Сначала старые','По SEO']" icon="i-lucide-arrow-down-wide-narrow" size="lg" aria-label="Сортировка"/>
<div v-if="tab<4" class="layouts"><UButton v-for="item in ['list','grid']" :key="item" :icon="item==='list'?'i-lucide-list':'i-lucide-layout-grid'" color="neutral" variant="ghost" :class="{chosen:item===layout}" :aria-label="item==='list'?'Список':'Сетка'" @click="layout=item"/></div>
</div>
<UButton v-if="listError" variant="outline" @click="refreshRows++">Повторить</UButton>
<UProgress v-if="loadingRows" size="xs" class="mb-2"/>
<div v-if="tab>=4" class="tablebox shelf">
 <div class="shelf-row" v-for="p in visibleRows" :key="p.id">
  <div><b class="story-title" :title="p.title">{{p.title}}</b><small>{{p.cat}} · {{date(p.trashedOn||p.shelvedAt)}}</small></div>
  <small v-if="p.trashedOn">{{p.expiresAt?'Очистка после '+date(p.expiresAt):'Без автоудаления'}}</small>
  <div class="bar wrap">
   <UButton v-if="can('write')" icon="i-lucide-archive-restore" variant="soft" @click="mutate({op:'restorePost',id:p.id},'Черновик восстановлен')">В черновики</UButton>
   <UButton v-if="!p.trashedOn" color="error" icon="i-lucide-trash-2" variant="ghost" @click="remove(p)">В корзину</UButton>
  </div>
 </div>
 <div class="blank" v-if="!totalRows&&!loadingRows&&!listError">{{search||category!=='Все рубрики'?'Нет совпадений':tab===4?'Архив пуст':'Корзина пуста'}}</div>
</div>
<div v-else :class="layout==='list'?'tablebox':'cards'">
<div class="entry thead" v-if="layout==='list'"><span>Публикация</span><span>Статус</span><span>SEO</span><span>Изменено</span></div>
<div v-for="p in visibleRows" :key="p.id" class="entry">
<div class="article-actions"><button class="article" :title="p.title" @click="edit(p)"><img v-if="p.img" :src="p.img" alt=""><span v-else class="emptyimg"><UIcon name="i-lucide-image"/></span><div><span class="story-title">{{p.title}}</span><small>{{p.cat}}{{p.published?' · На сайте есть версия':''}}</small></div></button>
<ArticleLinks :db="db" :now="now" :project="project" :item="p" :demo="demo" :lang="language" :copy="copy"/></div>
<div><span :class="'pill state' +states.indexOf(status(p,now))">{{p.state===2&&stages[p.stage]||status(p,now)}}</span><small v-if="status(p,now)===states[3]">{{date(p.when).split(' ').slice(0,2).join(' ')}} · {{hour(p.when)}}</small></div>
<UTooltip :text="checks(p).filter(a=>!a[1]).map(a=>a[0]).join(', ')||'Все проверки пройдены'"><span class="score"><i :style="{'--score':score(p)+'%', '--tone':score(p)>=80?'#16a27e':score(p)>=50?'#eea128':'#ec7054'}"></i>{{score(p)}}</span></UTooltip>
<div class="date">{{date(p.time)}}<small>{{hour(p.time)}}</small></div>
<UDropdownMenu :items="actions(p)" :content="{align:'end'}"><UButton color="neutral" variant="ghost" class="more" icon="i-lucide-ellipsis" aria-label="Действия"/></UDropdownMenu>
</div>
<div class="blank" v-if="!totalRows&&!loadingRows&&!listError"><UIcon name="i-lucide-files"/><h2>{{db.posts.length?'Нет совпадений':'Здесь появятся публикации'}}</h2><UButton v-if="db.posts.length" variant="soft" @click="reset">Сбросить фильтры</UButton></div>
</div>
<PostPager v-if="totalRows" v-model:current="currentPage" v-model:size="pageSize" :total="totalRows"/>
</template>
<LibraryGrid :limit="store.mediaMax||1" v-if="page==='Медиатека'" :db="db" :demo="demo" :can="can" :copy="copy" :upload="uploadMany" :run="mutate"/>

<div v-if="page==='Рубрики'" class="panel stack narrow"><form v-if="can('cats')" class="bar" @submit.prevent="cats(newCat.trim())"><UInput v-model="newCat" :maxlength="60" placeholder="Новая рубрика"/><UButton type="submit">Добавить</UButton></form>
<div class="line" v-for="c in db.cats" :key="c"><UButton color="neutral" variant="link" @click="go('Публикации');category=c">{{c}} · {{db.posts.filter((p:any)=>p.cat===c).length}}</UButton><div class="grow"></div><UButton v-if="can('export')" variant="ghost" @click="download({cat:c})">Рубрика со статьями</UButton><UButton v-if="can('cats')" variant="ghost"  color="neutral" icon="i-lucide-trash-2" aria-label="Удалить" @click="cats(c,true)"/></div></div>
<template v-if="page==='Лента сайта'"><p>Предпросмотр опубликованных материалов на {{db.domain}}{{db.path}}</p><div class="photos"><button v-for="p in live(db,now)" :key="p.id" @click="show(p)"><img v-if="p.img" :src="p.img"><small>{{p.cat}} · {{date(p.when)}}</small>{{p.title}}</button></div><p v-if="!live(db,now).length">Пока нет опубликованных материалов.</p></template>
<IntegrationHub v-if="page==='Интеграции'" :key="project" :db="db" :run="mutate" :demo="demo" :copy="copy" :go="go" :verify="verify" :can="can"/>
<AgentPage :download-spec="downloadSpec" :tell="tell" v-else-if="page==='Для ИИ-агентов'" :db="db" :copy="copy" :go="go"/>
<Operations v-else-if="['Согласование','Сессии','Аудит','Очередь'].includes(page)" :key="page+project" :db="db" :page="page" :demo="demo" :run="mutate" :verify="verify" :show="show" :edit="edit" :go="go"/>
<template v-else-if="[...people,...admin].some(a=>a[0]===page)">
<div v-if="demo&&page!=='Система'" class="note"><UIcon name="i-lucide-info"/>Закрытое демо. Изменения остаются в браузере. Реальные ключи и пароли здесь не нужны.</div>
<EncodingSettings v-if="['Настройки','Обмен JSON','Мой профиль'].includes(page)"/>
<div v-if="page==='Настройки'" class="panel narrow stack">
<h2>Сайт компании</h2>
<USwitch label="Выбор языка в редакторе статей" :disabled="busy" :model-value="enabled(db,'translations')" @update:model-value="v=>mutate({op:db.uninstalled.includes('translations')?'package':'module',id:'translations',active:v,action:'install'})"/>
<small>Новые статьи используют язык проекта. Язык сохранённых статей не меняется.</small><USwitch label="Обязательное согласование перед публикацией" :model-value="db.requireReview" @update:model-value="v=>verify(v?'Включить согласование?':'Разрешить прямую публикацию сотрудникам с правом выпуска?',()=>mutate({op:'reviewMode',value:v}))"/>
<UFormField label="Название проекта"><UInput v-model="cfg.name"/></UFormField>
<UFormField label="Домен без протокола"><UInput v-model="cfg.domain" placeholder="example.org"/></UFormField>
<UFormField label="Путь к публикациям"><UInput v-model="cfg.path" placeholder="/news/"/></UFormField>
<UFormField label="Автор по умолчанию"><UInput v-model="cfg.author"/></UFormField>
<div class="note">https://{{cfg.domain}}{{cfg.path}}primer-stati</div>
<p>Домен используется для canonical и ссылок. Страницы формирует сайт компании через API.</p><UButton class="self-start" @click="settings">Сохранить изменения</UButton>
</div>
<template v-else-if="page==='Система'&&store.root">
 <SystemPanel :key="project" :project="project" :lang="language" :demo="demo" :db="db" @refresh="refreshSystem"/>
 <OperationsStatus :key="'ops-'+project" :project="project" :lang="language" :demo="demo" :db="db"/>
</template>
<ControlDesk :download-spec="downloadSpec" :export-all="()=>download({})" :import-file="()=>jsonInput?.click()" :go="go" v-else :key="page+project" :db="db" :store="store" :demo="demo" :page="page" :run="mutate" :request="request" :tell="tell" :copy="copy" :verify="verify"/>
</template>
<TrashPolicy v-if="page==='Настройки'&&can('manage')" :key="'retention-'+project" :days="db.trashDays||0" :demo="demo" :verify="verify" :run="mutate"/>
<ProjectTrash v-if="page==='Настройки'&&store.root" :key="'trash-'+project" :db="db" :trash="store.trash" :lang="language" :busy="busy" :run="lifecycle"/>
</template>
<template v-else>
<ArticleLinks :db="db" :now="now" :editing="true" v-if="post.id" :project="project" :item="db.posts.find(p=>p.id===post.id)" :demo="demo" :lang="language" :copy="copy"/>
<div class="bar wrap top"><UButton icon="i-lucide-arrow-left"  color="neutral" variant="ghost" @click="go('Публикации')">Назад</UButton>
<UBadge role="status" data-testid="save-state" :color="dirty()?'warning':'neutral'" variant="soft">{{busy?'Сохранение…':dirty()?'Есть несохранённые изменения':post.id?'Все изменения сохранены':'Новая статья'}}</UBadge>
<small>{{editorDuration}}</small><div class="grow"/><UButton icon="i-lucide-eye"  variant="ghost" color="neutral" @click="show(post)">Просмотр</UButton><UButton :disabled="busy" variant="outline" color="neutral" @click="save(2)">Сохранить черновик</UButton><UButton v-if="can('submit')" :disabled="busy" @click="save(2,true)">На согласование</UButton><UButton v-if="can('publish')&&!db.requireReview" :disabled="busy" @click="save(1)" >{{future?'Запланировать':post.state===1?'Обновить':'Опубликовать'}}</UButton></div>
<div class="bar wrap mb-4">
<template v-if="enabled(db,'assistant')&&editor"><UButton icon="i-lucide-sparkles" variant="soft" @click="assistantOpen=true">ИИ-ассистент</UButton>
<UModal v-model:open="assistantOpen" title="ИИ-ассистент" :ui="{content:'max-w-3xl'}"><template #body><Studio id="assistant" :ctx="moduleContext"/></template></UModal></template>
<UButton v-if="post.id&&can('history')" color="neutral" variant="outline" icon="i-lucide-history" @click="historyOf(post)">История версий</UButton>
<UButton v-if="post.id&&can('export')" variant="ghost" @click="download({id:post.id})">Экспорт сохраненной статьи</UButton>
<UButton v-if="can('export')" variant="ghost" @click="download({cat:post.cat})">Экспорт рубрики</UButton>
<UButton v-if="can('import')" variant="ghost" @click="jsonInput?.click()">Импорт JSON</UButton></div>
<div v-if="post.review?.comment" class="note">{{post.review.comment}}</div>
<div v-if="recovery" class="panel stack mb-4" role="alert">
 <strong>{{recovery}}</strong>
 <p>Перед обновлением страницы сохраните локальную копию текста и полей.</p>
 <UButton class="self-start" icon="i-lucide-download" variant="outline" @click="downloadFile(post,'draft-'+project,'json','utf-8')">Скачать черновик JSON</UButton>
</div>
<div class="editor" :inert="busy">
<div class="panel stack">
<UTextarea v-model="post.title" autoresize :rows="1" variant="none" class="heading" placeholder="Заголовок статьи"/>
<small v-if="titleLength(post.title)>=titleLimit-40" :class="{'text-error':!withinTitleLimit(post.title)}" aria-live="polite">{{titleLength(post.title)}} / {{titleLimit}}</small>
<button class="cover" @click="openImage()"><img v-if="post.img" :src="post.img" alt=""><span><UIcon name="i-lucide-image"/> {{post.img?'Изменить обложку':'Добавить обложку'}}</span></button>
<div v-if="post.img" class="bar"><UInput v-model="post.alt" placeholder="Описание изображения (alt)"/><UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" aria-label="Убрать обложку" @click="post.img='';post.alt=''"/></div>
<div class="bar wrap">
<input ref="docFile" type="file" accept=".json" hidden @change="importDocument">
<UButton v-if="can('import')" variant="soft" icon="i-lucide-upload" @click="docFile?.click()">Импорт документа</UButton>
<template v-if="can('export')"><UButton v-for="ext in ['json','html','md','txt']" :key="ext" size="xs" icon="i-lucide-download" color="neutral" variant="outline" @click="exportCurrent(ext)">{{ext.toUpperCase()}}</UButton></template>
</div>
<StoryBlocks :key="docKey" :post="post" :db="db"><UEditor :extensions="extensions" :image="{allowBase64:demo}" v-slot="{ editor: ed }" :model-value="editorDoc" @update:model-value="updateRich" content-type="json" placeholder="Начните писать статью…" :ui="{base:'sm:px-0 px-0 min-h-72'}"><UEditorToolbar :editor="ed" :items="tbar" class="border-y border-default py-2 mb-5 flex-wrap"/><div class="bar wrap editbar">
<UButton v-for="[icon,text,fn] in [
 ['i-lucide-image','Изображение',()=>openImage(ed)],['i-lucide-link','Ссылка',()=>openLink(ed)],['i-lucide-unlink','Убрать ссылку',()=>ed.chain().focus().unsetLink().run()],
 ['i-lucide-highlighter','Маркер',()=>ed.chain().focus().toggleHighlight().run()],['i-lucide-align-left','Слева',()=>ed.chain().focus().setTextAlign('left').run()],['i-lucide-align-center','По центру',()=>ed.chain().focus().setTextAlign('center').run()],['i-lucide-align-right','Справа',()=>ed.chain().focus().setTextAlign('right').run()],['i-lucide-table','Таблица',()=>ed.chain().focus().insertTable({rows:3,cols:3}).run()],['i-lucide-minus','Разделитель',()=>ed.chain().focus().setHorizontalRule().run()],['i-lucide-code','Блок кода',()=>ed.chain().focus().toggleCodeBlock().run()]]" :key="text" :title="text" :aria-label="text" :icon="icon" variant="ghost" color="neutral" @click="fn()"/>
<template v-if="ed?.isActive('table')"><UButton variant="soft" @click="ed.chain().focus().addRowAfter().run()">+ Строка</UButton><UButton variant="soft" @click="ed.chain().focus().addColumnAfter().run()">+ Столбец</UButton><UButton variant="ghost" color="error" @click="ed.chain().focus().deleteTable().run()">Удалить таблицу</UButton></template>
</div></UEditor></StoryBlocks>
<small :class="{'text-error':meter.over}">{{meter.characters.toLocaleString(language)}} / {{maxCharacters.toLocaleString(language)}} символов · {{Math.ceil(meter.bytes/1024)}} / {{articleBytes/1024}} KiB</small>
<p v-if="meter.over" role="alert" class="text-error">{{limitMessage}}</p>
</div>
<div class="stack"><div class="panel stack">
<h2>Публикация</h2><UFormField v-if="enabled(db,'translations')" :label="moduleContext.t('Язык статьи','Story language')"><USelect class="w-full" :items="languageChoices" :model-value="post.locale||'auto'" @update:model-value="v=>post.locale=v==='auto'?undefined:v"/></UFormField><UFormField label="Автор"><UInput v-model="post.author"/></UFormField><UFormField label="Теги"><UInputTags v-model="post.tags" placeholder="Добавить и нажать Enter" class="w-full"/></UFormField><UFormField label="Рубрика"><USelect v-model="post.cat" :items="db.cats" class="w-full"/></UFormField>
<UFormField label="Дата и время" help="Местное время. Оставьте пустым для публикации сразу."><PublishTime v-model="post.when"/></UFormField></div>
<div class="panel stack">
<div class="bar"><h2>Поисковая выдача</h2><div class="grow"/><b>{{score(post)}} / 100</b></div>
<UFormField label="Адрес статьи"><UInput v-model="post.slug" :placeholder="articleSlug(post.title)||'novaya-statya'"/></UFormField>
<UFormField label="SEO Title" :hint="String(post.meta.length)"><UInput v-model="post.meta"/></UFormField>
<UFormField label="Description" :hint="String(post.desc.length)"><UTextarea v-model="post.desc" :rows="3"/></UFormField>
<UButton variant="soft" @click="auto">Заполнить из статьи</UButton>
<UFormField label="Open Graph · заголовок"><UInput v-model="post.og" :placeholder="post.meta||post.title"/></UFormField>
<USwitch label="Запретить индексацию" v-model="post.noindex"/>
<div class="snippet"><small>{{canonical(db,post)}}</small><h3>{{post.meta||post.title}}</h3>{{post.desc||plain(post.body).slice(0,150)}}</div>
<div class="checklist"><small v-for="a in checks(post)" :key="String(a[0])" :class="{ok:a[1]}">{{a[1]?'✓':'○'}} {{a[0]}}</small></div>
</div><SocialEditor :db="db" :post="post"/></div>
</div>
</template>
</section>
<NewsroomFooter :lang="language" :repo="repo"/>
</main>
</template>
<UModal :open="!!modal" :title="modal" :ui="{title:'break-all',content:modal==='Предпросмотр'||modal==='Выбрать обложку'?'max-w-3xl':'max-w-lg'}" @update:open="v=>{if(!v)close()}">
<template #body>
<div class="stack" v-if="modal==='Импорт JSON'">
<small class="break-all">{{sourceFile?.name}}</small>
<UFormField label="Кодировка файла" :hint="detected"><USelect aria-label="Кодировка файла" :model-value="readAs" :items="[{value:'auto',label:'Автоопределение'},...charsets]" @update:model-value="parseSelection"/></UFormField>
<p v-if="readError" role="alert" class="text-error">{{readError}}</p>
<p v-if="uncertain" class="note">Похоже на Windows-1251. Проверьте текст и выберите кодировку вручную перед импортом.</p>
<template v-if="jsonData"><p v-if="jsonData.posts[0]" class="insetbox break-words">{{jsonData.posts[0].title}}<small>{{plain(jsonData.posts[0].body).slice(0,180)}}</small></p><h2>{{jsonData.posts.length}} статей · {{jsonData.categories.length}} рубрик</h2><p>{{jsonData.categories.join(', ')}}</p><p>Статьи станут черновиками. Опубликованные версии сохранятся. {{dirty()?'Несохраненные изменения редактора будут потеряны.':''}}</p>
<URadioGroup v-model="importMode" :items="[{value:'skip',label:'Пропустить совпадения по адресу'},{value:'update',label:'Обновить рабочие версии'}]"/><UButton :disabled="uncertain" @click="importJSON">Импортировать</UButton></template></div>
<div v-if="modal==='История версий'" class="stack">
<p v-if="!db.versions[historyId]?.length">При первой правке здесь появятся исходная и новая версии.</p>
<template v-if="revView"><UButton variant="ghost" class="self-start" @click="revView=null">К списку версий</UButton><article><h2>{{revView.data.title}}</h2><small>{{revView.data.cat}} · {{revView.data.slug}}</small><img v-if="revView.data.img" :src="revView.data.img"><div v-html="DOMPurify.sanitize(revView.data.body)"></div><p>SEO · {{revView.data.meta}} · {{revView.data.desc}}</p></article><UButton v-if="can('restore')" @click="rollback(revView)">Восстановить как черновик</UButton></template>
<template v-else><div v-for="v in db.versions[historyId]" :key="v.id" class="line wrap"><div><b>№ {{v.number}} · {{operations[v.op]}}</b><small>{{v.name}} · {{date(v.at)}} · {{hour(v.at)}}</small></div><div class="grow"/><UButton variant="soft" @click="revView=v">Открыть</UButton></div></template></div>
<div v-if="decision"  class="bar"><div class="grow"/><UButton variant="outline" color="neutral" @click="close">Отмена</UButton><UButton color="error" @click="agree">Подтвердить</UButton></div>
<div v-if="modal==='Новый проект'" class="stack">
<UFormField label="Название"><UInput v-model="created.name" placeholder="Компания" @update:model-value="s=>created.id=slugify(String(s))"/></UFormField>
<UFormField label="Код проекта для API"><UInput v-model="created.id" placeholder="company"/></UFormField>
<UFormField label="Домен"><UInput v-model="created.domain" placeholder="company.ru"/></UFormField>
<UButton @click="addProject">Создать проект</UButton></div>
<ArticlePreview v-if="modal==='Предпросмотр'" :story="view" :db="db" :lang="language" :copy="copy"><article><small>{{db.name}} · {{view.cat}} · {{db.author}}</small><h1>{{view.title}}</h1><img v-if="view.img" :src="view.img" :alt="view.alt"><div v-html="DOMPurify.sanitize(view.body)"></div></article></ArticlePreview>
<div v-if="modal==='Добавить ссылку'" class="stack">
<USelect placeholder="Статья проекта" class="w-full" :items="live(db).map((p:any)=>({value:db.path+p.slug,label:p.title}))" @update:model-value="v=>{href=v;anchor||=db.posts.find((p:any)=>db.path+p.slug===v)?.title}"/>
<UInput v-model="anchor" placeholder="Текст ссылки"/><UInput v-model="href" placeholder="https:// или /news/article"/><UButton @click="link">Вставить</UButton></div>
<div v-if="modal==='Выбрать обложку'||modal==='Вставить изображение'" class="stack"><UInput v-if="modal==='Вставить изображение'" v-model="caption" placeholder="Описание изображения (alt)"/><UButton v-if="can('media')" icon="i-lucide-upload" @click="upload?.click()">Загрузить файл</UButton><div class="bar mt-4"><UInput v-model="image" placeholder="https://cdn.example.org/cover.jpg"/><UButton color="neutral" variant="outline" @click="linkCover">По ссылке</UButton></div><div class="photos"><button v-for="(m,i) in db.media" :key="i" @click="pick(m)"><img :src="m" :alt="'Обложка '+(i+1)"></button></div></div>
<div class="stack" v-if="modal==='Изображение'"><img :src="image"><UButton @click="copy(image.startsWith('/')?origin+image:image)">Скопировать адрес</UButton></div>
<div v-if="secret" class="stack"><p v-if="modal==='Ссылка входа на 24 часа'">Передайте ссылку только этому сотруднику. Она действует один раз. Сотрудник установит свой пароль при входе.</p><p v-else>{{demo?'Демонстрационный ключ не дает доступа к серверу.':'Сохраните в менеджере секретов. Значение показывается один раз.'}}</p><p v-if="store.delivery==='failed'&&modal==='Ссылка входа на 24 часа'" class="text-error">Отправка не подтверждена. Передайте одноразовую ссылку сотруднику вручную.</p><pre>{{secret}}</pre><UButton @click="copy(secret)">Скопировать</UButton></div>
</template></UModal>
</UApp>
</template>
