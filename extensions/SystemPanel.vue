<script setup>
import {version} from '../package.json'
const props=defineProps(['project','lang','demo','db'])
const emit=defineEmits(['refresh'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const result=ref(),scan=ref(),busy=ref(''),error=ref(''),checked=ref(''),confirm=ref(false)
const s=computed(()=>result.value?.storage),r=computed(()=>result.value?.runtime)
const off=t('Отключено','Off')
const driver=computed(()=>({local:t('Локальный диск','Local disk'),browser:t('Браузер','Browser'),s3:'S3',azure:'Azure Blob',gcs:'Google Cloud Storage'})[s.value?.driver])
function size(n){
 if(n==null)return '—'
 const i=n>=1e9?3:n>=1e6?2:n>=1000?1:0
 return new Intl.NumberFormat(props.lang,{maximumFractionDigits:1}).format(n/1000**i)+' '+['B','KB','MB','GB'][i]
}
const rows=computed(()=>[
 ['i-lucide-box','Litavello','v'+version],
 ['i-lucide-database',t('База данных','Database'),r.value.database],
 ['i-lucide-layers','Redis',r.value.redis?(r.value.cacheSeconds?'API · '+r.value.cacheSeconds+' s':t('Подключён в конфигурации','Configured')):off],
 ['i-lucide-shield-check',t('Вход','Sign-in'),[r.value.auth,...r.value.providers].join(' · ')],
 ['i-lucide-bot',t('ИИ-агенты','AI agents'),r.value.agents],
 ['i-lucide-rss',t('Источники RSS','RSS sources'),r.value.feeds],
 ['i-lucide-workflow',t('HTTP-интеграции','HTTP destinations'),r.value.destinations||0],
 ['i-lucide-timer',t('Журнал доступа к API','API access log'),r.value.auditDays?r.value.auditDays+t(' дн.',' days'):off]
])
async function local(action){
 if(action==='probe'){
   const key='litavello-test-'+crypto.randomUUID()
   try{localStorage.setItem(key,key);if(localStorage.getItem(key)!==key)throw Error()}
   finally{localStorage.removeItem(key)}
   return
 }
 const db=props.db
 const files=db.media.filter(v=>v.startsWith('data:image/')||/^[1-8]\.jpg$/.test(v))
 if(action==='scan'){
   const content=JSON.stringify([db.posts,db.shelved,db.versions,db.suite,db.profiles])
   const label=v=>db.files.find(f=>f.url===v)?.name||(v.startsWith('data:')?'Image':v)
   const unused=files.filter(v=>!content.includes(v)).map(label)
   const duplicates=files.filter((v,i)=>files.indexOf(v)!==i).map(label)
   return {unused:unused.slice(0,50),duplicates:duplicates.slice(0,50),unusedCount:unused.length,duplicateCount:duplicates.length}
 }
 let bytes=0
 for(const v of files){
   if(v.startsWith('data:'))bytes+=atob(v.split(',')[1]).length
   else {const res=await fetch('/'+v);if(!res.ok||!res.headers.get('content-type')?.startsWith('image/')){bytes=null;break}bytes+=(await res.blob()).size}
 }
 return {storage:{driver:'browser',count:files.length,bytes,maxMB:1,external:db.media.length-files.length,plan:{remaining:0}},
   runtime:{database:'localStorage',auth:'Demo',providers:[],agents:0,feeds:0}}
}
async function run(action){
 if(busy.value)return
 busy.value=action;error.value='';confirm.value=false
 if(action==='probe'||action==='system')checked.value=''
 try{
   const reply=props.demo?await local(action):await $fetch('/api/operations',{method:'POST',headers:{'x-litavello':'console'},
     body:{id:props.project,action,...(action==='migrate'?{confirm:props.project,fingerprint:s.value.plan.fingerprint}:{})}})
   if(action==='probe')checked.value=new Date().toLocaleTimeString(props.lang)
   else if(action==='scan')scan.value=reply
   else{
     if(!reply)throw Error()
     result.value=reply;scan.value=null
     if(action==='migrate')emit('refresh')
   }
 }catch(e){
   error.value=e.status===409?t('План устарел. Обновите данные.','The plan changed. Refresh the data.'):
     t('Операция не выполнена. Проверьте права и доступ к хранилищу.','Operation failed. Check permissions and storage access.')
 }finally{busy.value=''}
}
onMounted(()=>run('system'))
</script>
<template>
<div class="sys stack mb-5">
 <section class="panel stack">
  <header class="bar wrap">
   <span class="symbol"><UIcon name="i-lucide-hard-drive"/></span>
   <h2>{{t('Медиафайлы','Media storage')}}</h2>
   <span class="badge"><UIcon :name="demo?'i-lucide-monitor':'i-lucide-lock-keyhole'"/>{{demo?t('Демо в браузере','Browser demo'):t('Управляется Docker','Managed by Docker')}}</span>
   <div class="grow"/>
   <UButton icon="i-lucide-refresh-cw" color="neutral" variant="ghost" :loading="busy==='system'" :disabled="!!busy" @click="run('system')">{{t('Обновить','Refresh')}}</UButton>
  </header>
  <template v-if="s">
   <dl class="metrics">
    <div><dt>{{t('Хранилище','Storage driver')}}</dt><dd>{{driver}}</dd></div>
    <div><dt>{{t('Файлов','Files')}}</dt><dd>{{s.count}}</dd></div>
    <div><dt>{{t('Объём файлов','File size total')}}</dt><dd>{{size(s.bytes)}}</dd></div>
    <div><dt>{{t('Лимит на файл','Upload limit')}}</dt><dd>{{s.maxMB}} MB</dd></div>
   </dl>
   <dl class="details">
    <div><dt><UIcon name="i-lucide-globe"/>CDN</dt><dd>{{s.cdn||off}}</dd></div>
    <div><dt><UIcon name="i-lucide-image"/>{{t('Оптимизация','Optimization')}}</dt><dd>{{s.optimize?s.format.toUpperCase()+' · '+s.quality+'%':off}}</dd></div>
    <div v-if="s.external"><dt>{{t('Внешние ссылки','External links')}}</dt><dd>{{s.external}}</dd></div>
    <div v-for="(n,k) in s.byDriver" :key="k"><dt>{{String(k).toUpperCase()}}</dt><dd>{{n}}</dd></div>
   </dl>
   <p>{{demo?t('Данные демо остаются в браузере. Проверка создаёт и удаляет временную запись в нём.','Demo data stays in this browser. The test writes, reads and removes a temporary browser entry.'):t('Настройки задаются при запуске контейнера. Проверка записывает, считывает и удаляет временный файл.','Storage is configured at container startup. The test writes, reads and deletes a temporary file.')}}</p>
   <div class="bar wrap">
    <UButton icon="i-lucide-activity" variant="outline" color="neutral" :disabled="!!busy" :loading="busy==='probe'" @click="run('probe')">{{demo?t('Проверить браузер','Test browser storage'):t('Проверить подключение','Test connection')}}</UButton>
    <span role="status" :class="checked?'text-success':'text-muted'">{{checked?t('Проверка пройдена','Test passed')+' · '+checked:t('Ещё не проверено','Not tested yet')}}</span>
   </div>
  </template>
  <p v-if="error" role="alert" class="text-error">{{error}}</p>
 </section>
 <div v-if="s" class="split">
  <section class="panel stack">
   <h2><UIcon name="i-lucide-server"/>{{t('Окружение','Environment')}}</h2>
   <dl class="details single"><div v-for="[icon,label,value] in rows" :key="label"><dt><UIcon :name="icon"/>{{label}}</dt><dd>{{value}}</dd></div></dl>
  </section>
  <section class="panel stack">
   <h2><UIcon name="i-lucide-files"/>{{t('Проверка медиатеки','Library check')}}</h2>
   <p>{{t('Поиск дубликатов и файлов без ссылок в материалах и истории версий. Файлы не удаляются.','Find duplicates and files with no references in content or revisions. Nothing is deleted.')}}</p>
   <UButton class="self-start" icon="i-lucide-scan-search" variant="soft" :disabled="!!busy" :loading="busy==='scan'" @click="run('scan')">{{t('Проверить файлы','Scan files')}}</UButton>
   <div v-if="scan" class="report" aria-live="polite">
    <details v-for="[key,label,num] in [['unused',t('Без ссылок','Unreferenced'),scan.unusedCount],['duplicates',t('Дубликаты','Duplicates'),scan.duplicateCount]]" :key="key">
     <summary>{{label}} · {{num}}</summary>
     <p v-if="!num">{{t('Файлы не найдены','No files found')}}</p>
     <p v-for="(name,i) in scan[key]" :key="i">{{name}}</p>
     <small v-if="num>50">{{t('Показаны первые 50','Showing the first 50')}}</small>
    </details>
   </div>
   <div class="migration">
    <strong>{{t('Перенос файлов','File migration')}}</strong>
    <p v-if="demo">{{t('Перенос доступен на сервере после смены хранилища в Docker.','Migration is available on the server after changing storage in Docker.')}}</p>
    <p v-else-if="!s.plan.remaining">{{t('Нет файлов для переноса.','No files to migrate.')}}</p>
    <template v-else>
     <p>{{t('Осталось','Remaining')}} · {{s.plan.remaining}}. {{t('Следующая группа','Next batch')}} · {{s.plan.count}} ({{size(s.plan.bytes)}}) → {{driver}}</p>
     <p>{{t('Копии будут проверены. Исходные файлы и ссылки сохранятся.','Copies will be verified. Original files and URLs are retained.')}}</p>
     <UButton v-if="!confirm" :disabled="!!busy" :loading="busy==='migrate'" @click="confirm=true">{{t('Перенести группу','Migrate batch')}}</UButton>
     <div v-else class="bar wrap"><UButton @click="run('migrate')">{{t('Подтвердить перенос','Confirm migration')}}</UButton><UButton color="neutral" variant="ghost" @click="confirm=false">{{t('Отмена','Cancel')}}</UButton></div>
    </template>
   </div>
  </section>
 </div>
</div>
</template>
<style scoped>
.sys{container-type:inline-size;overflow-wrap:anywhere}
.sys .panel{min-width:0;width:100%;margin:0}
.sys h2,.sys dt,.symbol,.badge{display:inline-flex;align-items:center;gap:.55rem}
.sys h2{font-size:1.12rem;margin:0;line-height:1.35}
.sys dt,.sys p,.sys [role=status]{font-size:.875rem;line-height:1.5}
.sys p:not(.text-error),.sys dt{color:var(--ui-text-muted)}
.sys dd{font-weight:550;font-variant-numeric:tabular-nums;text-align:right}
.symbol,.badge{background:color-mix(in srgb,var(--ui-primary) 9%,transparent);color:var(--ui-primary);padding:.45rem;border-radius:.7rem;font-size:1.25rem}
.badge{padding:.32rem .65rem;font-size:.76rem;font-weight:550;gap:.35rem}
.metrics,.details,.split{display:grid;gap:1rem;grid-template-columns:repeat(2,minmax(0,1fr))}
.metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem}
.metrics>div{padding:1rem;border-radius:.85rem;background:var(--ui-bg-muted)}
.metrics dd{text-align:left;font-size:clamp(1.05rem,2.1cqw,1.46rem);margin-top:.3rem;letter-spacing:-.03em}
.details{gap:0 2rem}
.details.single{grid-template-columns:1fr}
.details>div,.report details,.migration{border-top:1px solid var(--ui-border);padding:.65rem 0;font-size:.875rem}
.details>div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem}
.migration{margin-top:auto;padding-bottom:0}
.migration p{margin:.45rem 0}
.report{max-height:13rem;overflow:auto}
.report summary{cursor:pointer}
@container(max-width:760px){.split,.details{grid-template-columns:1fr}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.metrics>div{padding:.7rem}}
@container(max-width:370px){.sys .panel{padding:.9rem}.metrics{gap:.4rem}.metrics dt{font-size:.75rem}.metrics dd{font-size:.98rem}.metrics>div{padding:.5rem}}
</style>
