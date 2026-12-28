<script setup>
import {translatedSlug} from '../../shared/model'
import {withinTitleLimit} from '../../shared/validation.mjs'
import {plain} from '../../shared/scoring'
import {enabled} from '../registry'
const {c}=defineProps(['c'])
const t=c.t,langs=c.db.suite.languages,agents=c.db.capabilities?.agents||[],agent=ref(agents[0]),busy=ref(false)
const locale=p=>p.locale||langs[0],group=p=>String(p.translationGroup||p.id)
const source=ref(c.db.posts[0]?.id),p=computed(()=>c.db.posts.find(v=>v.id===source.value))
const copies=computed(()=>c.db.posts.filter(x=>p.value&&group(x)===group(p.value)))
const missing=computed(()=>langs.filter(l=>!copies.value.some(x=>locale(x)===l)))
const target=ref(),title=ref(''),body=ref('')
watch(source,()=>{target.value=missing.value[0]},{immediate:true})
watch([source,target],()=>{title.value='';body.value=''})
async function translate(){
 busy.value=true
 try{
 const r=await c.query({op:'assist',agent:agent.value,input:{mode:'translate',title:p.value.title,text:plain(p.value.body).slice(0,16000),instruction:'',language:target.value}})
 const [first,...rest]=r.text.split('\n');title.value=first;body.value=rest.join('\n').trim()
 }catch{c.tell(t('Ошибка перевода','Translation failed'),true)}finally{busy.value=false}
}
function draft(){
 const a=p.value,el=document.createElement('div');el.textContent=body.value
 const post=c.openDraft()
 Object.assign(post,{locale:target.value,translationGroup:group(a),title:title.value,slug:translatedSlug(a.slug,target.value),cat:a.cat,body:body.value?'<p>'+el.innerHTML.replaceAll('\n','<br>')+'</p>':'',img:a.img,alt:''})
}
</script>
<template><div class="stack" v-if="p">
<div class="panel stack"><h2>{{t('Исходная статья','Source story')}}</h2>
<USelect v-model="source" :disabled="busy" :items="c.db.posts.map(a=>({label:locale(a).toUpperCase()+' · '+a.title,value:a.id}))"/>
<p>{{plain(p.body).slice(0,300)}}</p>
<div class="bar wrap" v-for="item in copies"><span class="stage">{{locale(item).toUpperCase()}}</span><b style="flex:1">{{item.title}}</b><small>{{item.state===2?t('Черновик','Draft'):Date.parse(item.when)>Date.now()?t('Запланировано','Scheduled'):'hreflang '+(item.noindex?'—':'✓')}}</small><UButton variant="ghost" @click="c.edit(item)">{{t('Открыть','Open')}}</UButton></div></div>
<div class="panel stack" v-if="missing.length"><div class="bar wrap"><h2>{{t('Новый перевод','New translation')}}</h2><USelect v-model="target" :disabled="busy" :items="missing"/><div class="grow"/>
<template v-if="agents.length&&enabled(c.db,'assistant')"><USelect v-model="agent" :items="agents" :disabled="busy"/><UButton variant="outline" :loading="busy" @click="translate">{{t('Отправить модели','Send to model')}}</UButton></template></div>
<small>{{t('Перевод создаётся отдельным черновиком. Модели передаются заголовок и первые 16 000 символов текста.','Translations start as separate drafts. Model requests include the title and first 16,000 characters.')}}</small>
<UInput v-model="title" :color="withinTitleLimit(title)?undefined:'error'" :placeholder="t('Заголовок перевода','Translated title')"/><UTextarea v-model="body" :rows="6" :placeholder="t('Текст перевода','Translated body')"/>
<div><UButton :disabled="!title.trim()||!withinTitleLimit(title)||busy" @click="draft">{{t('Продолжить в редакторе','Continue in editor')}}</UButton></div></div></div>
<div class="panel" v-else>{{t('Сначала создайте статью','Create a story first')}}</div></template>
