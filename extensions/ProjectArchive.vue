<script setup>
import {maxPacked,maxExpanded,snapshotProject,readArchive,restoreProject} from '../shared/archive'
import DOMPurify from 'dompurify'
const props=defineProps({db:Object,lang:String,demo:Boolean,projects:Array,done:Function,compact:Boolean})
const t=(ru,en)=>props.lang==='ru'?ru:en
const input=ref(),selected=shallowRef(),info=shallowRef(),target=ref(''),busy=ref(false),message=ref(''),bad=ref(false)
const valid=computed(()=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(target.value)&&target.value.length<=50&&!props.projects.some(p=>p.id===target.value))
const sizeError=()=>new Error(t('Архив превышает лимит','Archive exceeds size limit'))
async function task(fn){
 if(busy.value)return
 message.value='';bad.value=false;busy.value=true
 try{await fn()}catch(e){
   bad.value=true
   message.value=e.name==='QuotaExceededError'?t('Недостаточно места в браузере','Browser storage full'):
    e.name==='ZodError'?t('Неизвестный формат или повреждены данные','Invalid project data')+' · '+e.issues.slice(0,3).map(i=>i.path.join('.')+' ('+i.code+')').join(', '):e.message
 }finally{busy.value=false}
}
async function request(action,id,body){
 const res=await fetch('/api/project-archive?'+new URLSearchParams({action,id}),{method:'POST',body,
   headers:{'x-litavello':'console','content-type':'application/gzip'}})
 if(!res.ok)throw new Error(({403:t('Нужен вход владельца','Owner login required'),409:t('Код занят','ID already exists'),413:sizeError().message,422:t('Проверьте архив и доступность хранилища','Check archive and storage configuration'),429:t('Архив уже обрабатывается','Archive operation in progress')})[res.status]||'HTTP '+res.status)
 return res
}
async function dataUrl(url){
 const response=await fetch('/'+url)
 if(!response.ok)throw Error('Missing demo image')
 const blob=await response.blob()
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})
}
async function pack(){
 const doc=snapshotProject(props.db)
 for(const f of doc.media)if(/^[1-8]\.jpg$/.test(f.url))f.src=await dataUrl(f.url)
 const blob=new Blob([JSON.stringify(doc)])
 if(blob.size>maxExpanded)throw sizeError()
 return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob()
}
function download(){return task(async()=>{
 const blob=props.demo?await pack():await (await request('export',props.db.id)).blob()
 if(blob.size>maxPacked)throw sizeError()
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=props.db.id+'.litavello.gz';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 message.value=t('Архив подготовлен','Archive prepared')+' · '+Math.ceil(blob.size/1024)+' KiB'
})}
function select(event){
 const file=event.target.files[0];event.target.value=''
 if(!file)return
 selected.value=info.value=null
 return task(async()=>{
   if(file.size>maxPacked)throw sizeError()
   const reader=file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
   const chunks=[]
   let bytes=0
   while(true){
     const {done,value}=await reader.read()
     if(done)break
     if((bytes+=value.byteLength)>maxExpanded){await reader.cancel();throw sizeError()}
     chunks.push(value)
   }
   const doc=readArchive(JSON.parse(await new Blob(chunks).text()))
   selected.value=file;info.value=doc
   const stem=doc.settings.id.slice(0,39).replace(/-+$/,'')
   target.value=doc.settings.id
   for(let n=1;!valid.value&&n<10000;n++)target.value=stem+'-copy'+(n===1?'':'-'+n)
 })
}
function restore(){return task(async()=>{
 if(!valid.value||!selected.value)return
 const id=target.value
 let restored
 if(props.demo){
   restored=await restoreProject(info.value,id,{secret:()=>'',parse:(p,id)=>({...p,id,body:DOMPurify.sanitize(p.body)}),
     async asset(d,f){
       let url=f.src
       if(/^[1-8]\.jpg$/.test(f.url)&&f.src===await dataUrl(f.url))url=f.url
       d.media.push(url)
       d.files.push({id:crypto.randomUUID(),name:f.name,alt:f.alt,credit:f.credit,folder:f.folder,url})
       return url
     }})
 }else await request('import',id,selected.value)
 await props.done(id,restored)
})}
</script>
<template>
<div :class="compact?'compact-archive':'panel narrow stack archive'" >
 <h2 v-if="!compact"><UIcon name="i-lucide-archive"/> {{t('Архив проекта','Project archive')}}</h2>
 <p v-if="!compact">{{t('Все статьи, версии, медиа и настройки проекта. Без аккаунтов, авторов, сессий, токенов и журналов.','All stories, versions, media and project settings. Accounts, bylines, sessions, tokens and logs are excluded.')}}</p>
 <div class="bar wrap">
  <UButton v-if="db" :disabled="busy" icon="i-lucide-download" @click="download">{{t('Скачать архив','Download archive')}}</UButton>
  <UButton :size="compact?'lg':'md'" :disabled="busy" variant="outline" icon="i-lucide-upload" @click="input.click()">{{t('Импортировать проект','Import project')}}</UButton>
  <input ref="input" type="file" hidden accept=".gz,application/gzip" @change="select">
 </div>
 <small v-if="!compact">.litavello.gz · {{t('до 24 МБ, после распаковки до 64 МБ','24 MB compressed, 64 MB unpacked')}}</small>
 <div class="stack archive-preview" v-if="info">
   <div class="note">{{info.settings.name}} · {{info.settings.domain}} · {{t('Статей','Stories')}} {{info.posts.length}} · {{t('Архив и корзина','Archive and trash')}} {{info.shelved?.length||0}} · {{t('Медиа','Media')}} {{info.media.length}}</div>
   <UFormField :label="t('Код нового проекта','New project ID')" :error="!valid?t('Укажите свободный код из латинских букв, цифр и дефисов','Use a unique lowercase ID with digits or hyphens'):undefined">
    <UInput v-model="target" maxlength="50" :disabled="busy"/>
   </UFormField>
   <p>{{t('Действующие проекты сохранятся. Вебхуки и сценарии будут выключены. Проверьте домен, согласования и подключения перед запуском.','Existing projects stay intact. Webhooks and workflows start disabled. Review the domain, approvals and connections before launch.')}}</p>
   <div class="bar wrap"><UButton :disabled="busy||!valid" @click="restore">{{t('Создать из архива','Restore as new project')}}</UButton><UButton color="neutral" variant="ghost" :disabled="busy" @click="info=selected=null">{{t('Отмена','Cancel')}}</UButton></div>
 </div>
 <p role="status" v-if="message||busy" :class="{'text-error':bad}">{{busy?t('Обработка…','Processing…'):message}}</p>
</div>
</template>
<style scoped>.archive{margin:16px 0;overflow-wrap:anywhere}.archive h2{display:flex;align-items:center;gap:9px}.archive p{font-size:14px;line-height:1.55}</style>
