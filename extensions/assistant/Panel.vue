<script setup>
import {plain} from '../../shared/scoring'
import {renderBlocks} from '../../shared/content'
const {c}=defineProps(['c'])
const t=c.t,remote=!!c.db.capabilities?.ai
const agents=c.db.capabilities?.agents||[],agent=ref(agents[0])
const modes={outline:t('План статьи','Outline'),seo:'SEO',summary:t('Краткое описание','Summary'),social:t('Карточка для соцсетей','Social card'),draft:t('Черновик','Draft'),...(remote?{rewrite:t('Вариант текста','Rewrite')}:{})}
const id=ref(c.post?.id||0),title=ref(c.post?.title||''),mode=ref('outline'),instruction=ref(''),result=ref(''),busy=ref(false)
const source=computed(()=>c.post||c.db.posts.find(a=>a.id===id.value))
const options=[{label:t('Новая тема','New topic'),value:0},...c.db.posts.map(a=>({label:a.title,value:a.id}))]
watch(id,()=>title.value=source.value?.title||'')
watch([agent,id,title,mode,instruction],()=>result.value='')
async function generate(){
 const p=source.value,subject=title.value.trim(),text=plain(p?.body).slice(0,16000)
 const input={mode:mode.value,title:subject.slice(0,400),text,instruction:instruction.value,language:c.lang}
 busy.value=true
 try{
 if(remote){result.value=(await c.query({op:'assist',agent:agent.value,input})).text;return}
 const lead=(text||instruction.value.trim()||subject).split(/(?<=[.!?])\s+/).slice(0,2).join(' ')
 const outline=[subject+' — '+t('что изменилось','what changed'),instruction.value.trim()||t('Кого это касается','Who is affected'),t('Даты и условия','Dates and terms'),t('Следующие шаги','Next steps')].join('\n')
 result.value={outline,summary:lead.slice(0,160),seo:subject.slice(0,65)+'\n'+lead.slice(0,160),social:subject+'\n'+(lead===subject?'':lead.slice(0,340)+'\n')+t('Читайте подробности на сайте.','Read more on our website.'),draft:lead+'\n\n'+outline.split('\n').map(s=>s+'\n'+t('[Добавьте проверенные данные и источник]','[Add verified facts and source]')).join('\n\n')}[mode.value]
 }catch{c.tell(t('Не удалось получить ответ модели','Model request failed'),true)}finally{busy.value=false}
}
function apply(){
 const s=result.value.trim(),lines=s.split(/\n+/),p=c.post||c.openDraft(source.value)
 if(!p.title)p.title=title.value
 if(mode.value==='seo'){p.meta=lines.shift().slice(0,65);p.desc=lines.join(' ').slice(0,160)}
 else if(mode.value==='summary')p.desc=s.slice(0,160)
 else if(mode.value==='social'){p.social??={};p.social.og={...p.social.og,description:s.slice(0,500)}}
 else{
 const blocks=(mode.value==='outline'?lines:[s]).map(text=>({kind:mode.value==='outline'?'heading':'paragraph',text,extra:'',url:'',items:[]}))
 if(p.body&&!p.blocks.length)p.body+=renderBlocks(blocks)
 else{p.blocks.push(...blocks);p.body=renderBlocks(p.blocks)}
 }
 c.closeAI()
}
</script>
<template>
<div class="stack">
<div class="note">{{remote?t('При запуске текст, тема и задание уйдут модели проекта. Проверьте факты.','Running sends text, topic and instructions to your project model. Verify the facts.'):t('Локальные шаблоны · модель не подключена. Материалы остаются в браузере.','Local templates · no AI model connected. Content stays in your browser.')}}</div>
<div class="panel stack">
<UFormField v-if="agents.length" :label="t('Модель или агент','Model or agent')"><USelect v-model="agent" :items="agents" :disabled="busy"/></UFormField>
<USelect v-if="!c.post"  v-model="id" :items="options" :disabled="busy"/>
<UInput v-model="title" :disabled="busy" maxlength="400" :placeholder="t('Тема статьи','Article topic')"/>
<div class="bar wrap"><UButton v-for="(label,k) in modes" :key="k" :disabled="busy" :variant="mode===k?'solid':'outline'" :color="mode===k?'primary':'neutral'" @click="mode=k">{{label}}</UButton></div>
<UTextarea :disabled="busy" v-model="instruction" maxlength="1400" :placeholder="remote?t('Пожелания к тексту','Instructions'):t('Главный тезис или факты для новой темы','Key point or facts for a new topic')" :rows="3"/>
<div><UButton icon="i-lucide-sparkles" :disabled="!title.trim()" :loading="busy" @click="generate">{{remote?t('Запросить у модели','Ask model'):t('Заполнить по шаблону','Use template')}}</UButton></div>
</div>
<div class="panel stack" v-if="result">
<h2>{{t('Проверка результата','Review')}}</h2>
<UTextarea :rows="7" v-model="result"/>
<div class="bar wrap"><UButton :disabled="!result.trim()||busy" @click="apply">{{mode==='seo'?t('Заменить SEO','Replace SEO'):mode==='summary'?t('Заменить описание SEO','Replace SEO description'):mode==='social'?t('Заменить описание OG','Replace OG description'):t('Добавить в конец статьи','Append to story')}}</UButton><small>{{t('Сохраните изменения в редакторе вручную.','Save manually in the editor.')}}</small></div>
</div>
</div>
</template>
