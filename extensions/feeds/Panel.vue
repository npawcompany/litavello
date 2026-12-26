<script setup>
import {feedItems} from '../feed'
import {decodeFile} from '../../codec/files'
const {c}=defineProps(['c'])
const t=c.t,xml=ref(''),items=ref([]),links=ref([]),cat=ref(c.db.cats[0]),q=ref(''),file=ref(),loading=ref(false),last=ref(null)
const feeds=c.db.capabilities?.feeds||[],source=ref(feeds[0])
const known=a=>c.db.importedLinks?.includes(a.link)
const visible=computed(()=>items.value.filter(a=>a.title.toLowerCase().includes(q.value.toLowerCase())))
const chosen=computed(()=>items.value.filter(a=>links.value.includes(a.link)&&!known(a)))
function all(){links.value=visible.value.filter(a=>!known(a)).slice(0,50).map(a=>a.link)}
function review(list){
 items.value=list;q.value='';last.value=null;all()
 if(!list.length)c.tell(t('Нет записей с заголовком и ссылкой','No entries with a title and link'),true)
}
function fail(){items.value=[];c.tell(t('Проверьте формат XML и размер до 2 МБ','Check XML format and 2 MB limit'),true)}
function parse(){try{review(feedItems(xml.value))}catch{fail()}}
async function upload(e){
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{if(f.size>2000000)throw Error()
 const bytes=new Uint8Array(await f.arrayBuffer())
 const enc=new TextDecoder().decode(bytes.slice(0,160)).match(/<\?xml[^>]*encoding=["']([\w-]+)/i)?.[1]?.toLowerCase()
 xml.value=decodeFile(bytes,enc==='utf-16'?'auto':enc||'auto').text;parse()
 }catch{fail()}
}
async function read(){loading.value=true;try{review((await c.query({op:'feedRead',source:source.value})).items)}catch{fail()}finally{loading.value=false}}
function sample(){
 xml.value='<rss version="2.0"><channel>'+[
 [t('Открытие нового офиса в Москве','New Moscow office'),t('В пятницу команда проведёт экскурсию для клиентов.','The team will host a client tour on Friday.')],
 [t('Обзор рынка за квартал','Quarterly market review'),t('Аналитики сравнили спрос в десяти районах.','Analysts compared demand in ten districts.')],
 [t('Запись на вебинар для партнёров','Partner webinar registration'),t('Участники смогут задать вопросы редакции.','Participants can ask the editors questions.')]].map(([a,b],i)=>'<item><title>'+a+'</title><description>'+b+'</description><link>https://example.org/news/'+i+'</link></item>').join('')+'</channel></rss>';parse()
}
async function save(){
 const items=chosen.value
 if(await c.run({op:'feedImport',items,cat:cat.value},t('Импорт завершён','Import complete'))){links.value=[];await nextTick();last.value=c.db.posts[0]}
}
</script>
<template>
<div class="stack">
<div class="panel stack" v-if="c.db.suite.monitor.length">
<h2>{{t('Мониторинг лент','Feed monitoring')}}</h2>
<div v-for="r in c.db.suite.monitor" class="bar wrap"><b>{{r.source}} {{c.demo?'· Demo':''}}</b><span>{{r.category}} · {{r.minutes}} min</span><div class="grow"/><small>{{c.db.polls[r.source]?.error?t('Ошибка','Failed'):c.db.polls[r.source]?.at||t('Ожидает запуска','Waiting')}}</small></div></div>
<div class="panel stack">
<div class="bar wrap"><h2>RSS / Atom</h2><div class="grow"/><UButton variant="ghost" @click="sample">{{t('Загрузить пример','Load sample')}}</UButton><input hidden type="file" ref="file" accept=".xml,.rss,.atom" @change="upload"><UButton variant="outline" @click="file.click()">{{t('Выбрать файл','Choose file')}}</UButton></div>
<div class="bar" v-if="feeds.length"><USelect class="grow" :items="feeds" v-model="source"/><UButton :loading="loading" @click="read">{{t('Получить с сервера','Fetch feed')}}</UButton></div>
<UTextarea v-model="xml" :rows="3" placeholder="<rss> … </rss>" @update:model-value="items=[]"/>
<div class="bar wrap"><small class="grow">{{t('Вставьте XML или выберите файл до 2 МБ. Сетевые источники задаются на сервере.','Paste XML or upload up to 2 MB. Remote feeds are configured on the server.')}}</small><UButton :disabled="!xml.trim()" @click="parse">{{t('Разобрать ленту','Preview feed')}}</UButton></div>
</div>
<div class="panel stack" v-if="items.length">
<div class="bar wrap"><UInput v-model="q" icon="i-lucide-search" class="grow" :placeholder="t('Найти по заголовку','Filter titles')"/><UButton variant="ghost" @click="all">{{t('Выбрать до 50','Select up to 50')}}</UButton><UButton variant="ghost" @click="links=[]">{{t('Снять выбор','Clear')}}</UButton></div>
<div class="bar wrap"><USelect v-model="cat" :items="c.db.cats"/><UButton :disabled="!chosen.length||!cat" @click="save">{{t('Создать черновики','Create drafts')}} · {{chosen.length}}</UButton><UButton v-if="last" variant="soft" @click="c.edit(last)">{{t('Открыть черновик','Open draft')}}</UButton></div>
<div class="line bar" v-for="a in visible" :key="a.link">
<UCheckbox :aria-label="a.title" :disabled="!!known(a)||chosen.length>=50&&!links.includes(a.link)" :model-value="links.includes(a.link)" @update:model-value="v=>links=v?[...links,a.link]:links.filter(x=>x!==a.link)"/>
<div style="overflow-wrap:anywhere"><small>{{known(a)?t('Уже импортировано · ','Imported · '):''}}{{a.date}} {{a.link}}</small><b>{{a.title}}</b><p>{{a.summary.slice(0,190)}}</p></div>
</div></div></div>
</template>
