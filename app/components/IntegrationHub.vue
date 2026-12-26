<script setup lang="ts">
import {fits} from '../../shared/channels'
import {live,slugify} from '../../shared/model'
const props=defineProps(['db','demo','run','copy','go','verify','can'])
const db=computed(()=>props.db)
const simple=computed(()=>db.value.flows.filter((x:any)=>!x.graph))
const choices=[['Простые правила','hooks'],['Каналы и RSS','hooks'],['Профили SEO','types'],['Статистика','manage'],['SDK и MCP','read']].filter(x=>(x[1]==='read'||props.can(x[1]))&&(x[0]!=='Простые правила'||!db.value.disabled.includes('flows')&&!db.value.uninstalled.includes('flows')))
const tab=ref(choices[0][0]),filter=ref('Все рубрики')
const empty=()=>({name:'',event:'post.published',mode:'all',active:false,conditions:[],targets:['telegram']})
const rule=ref<any>(empty()),schema=ref<any>({name:'',id:'',fields:[{label:'',key:''}]}),editing=ref(false)
const clone=(o:any)=>JSON.parse(JSON.stringify(o))
const events:any={'post.published':'Новая публикация','post.updated':'Обновление'}
const fields={cat:'Рубрика',tag:'Тег',type:'Код типа',title:'Заголовок содержит',score:'SEO от 0 до 100',author:'Автор'}
const options=(obj:any)=>Object.entries(obj).map(([value,label])=>({label,value}))
const matching=computed(()=>live(db.value).filter((p:any)=>fits(rule.value,p)))
const endpoint=computed(()=>'/api/v2/'+db.value.id+'/content/')
const rss=computed(()=>endpoint.value+'rss.xml'+(filter.value==='Все рубрики'?'':'?category='+encodeURIComponent(filter.value)))
const connected=(k:string)=>props.demo||db.value.connected?.includes(k)
async function saveFlow(){
 const v=rule.value
 if(await props.run({op:'flow',id:v.id,value:v}))rule.value=empty()
}
function reset(){schema.value={name:'',id:'',fields:[{label:'',key:''}]};editing.value=false}
async function saveMeta(){
 const v=schema.value
 if(await props.run({op:'metadata',id:editing.value?v.id:undefined,value:v}))reset()
}
const total=(a:any[])=>a?.reduce((n,t)=>n+t.hits,0)||0
const rows=computed(()=>db.value.services.map((s:any)=>({...s,...db.value.usage?.find((v:any)=>v.id===s.id)})).sort((a:any,b:any)=>total(b.days)-total(a.days)))
const samples:any={
 Nuxt:"import {useNews} from '@litavello/sdk/nuxt'\nconst {data,error} = await useNews({page:1})",
 React:"import {useNews} from '@litavello/sdk/react'\n// Внутри компонента\nconst {data,loading,error} = useNews({page:1})",
 'Next.js':"import {nextNews} from '@litavello/sdk/next'\nconst cms = nextNews(config)\nconst data = await cms.posts({limit:10})\nconst metadata = await cms.metadata('news-slug','vk')",
 MCP:"node --env-file=.env.mcp mcp/http.mjs\n# POST https://mcp.company.example/mcp"}
const windowScroll=()=>window.scrollTo(0,0)
const framework=ref('Nuxt')
</script>
<template>
<div class="stack desk">
<div class="bar wrap"><UButton v-if="can('hooks')&&!db.disabled.includes('flows')&&!db.uninstalled.includes('flows')" variant="soft" icon="i-lucide-workflow" @click="go('Сценарии')">Сценарии</UButton><UButton v-for="[t] of choices" :key="t" :variant="t===tab?'solid':'outline'" :color="t===tab?'primary':'neutral'" @click="tab=t">{{t}}</UButton></div>
<div v-if="demo" class="note">Демо в браузере · отправка в каналы отключена, статистика приведена для примера.</div>
<template v-if="tab==='Простые правила'">
<div class="panel stack">
<div class="bar wrap"><h2>{{rule.id?'Изменить правило':'Новое правило'}}</h2><div class="grow"/><USwitch v-model="rule.active" label="Включено"/></div>
<div class="fields"><UFormField label="Название"><UInput v-model="rule.name" placeholder="Новости компании"/></UFormField><UFormField label="1 · Событие"><USelect v-model="rule.event" :items="options(events)"/></UFormField></div>
<div class="line bar wrap"><b>2 · Условия</b><USelect v-model="rule.mode" :items="options({all:'Все условия',any:'Любое условие'})"/><UButton variant="soft" icon="i-lucide-plus" @click="rule.conditions.push({field:'cat',value:db.cats[0]})">Условие</UButton></div>
<div v-for="(c,i) of rule.conditions" :key="i" class="bar wrap"><USelect :model-value="c.field" :items="options(fields)" @update:model-value="v=>{c.field=v;c.value=v==='cat'?db.cats[0]:''}"/><USelect v-if="c.field==='cat'" v-model="c.value" :items="db.cats"/><UInput v-else v-model="c.value" placeholder="Значение"/><UButton variant="ghost" aria-label="Удалить условие" icon="i-lucide-trash-2" @click="rule.conditions.splice(i,1)"/></div>
<div class="line bar wrap"><b>3 · Отправить карточку</b><UCheckboxGroup v-model="rule.targets" orientation="horizontal" :items="options({telegram:'Telegram',vk:'ВКонтакте'})"/></div>
<details class="insetbox"><summary class="cursor-pointer">Проверить условия на ленте · подходит {{matching.length}} из {{live(db).length}}</summary><p v-for="p in matching" :key="p.id">{{p.title}}</p></details>
<small>Срабатывает при следующем событии. При изменении правила его ожидающие отправки отменяются.</small>
<div class="bar"><UButton :disabled="!rule.name.trim()||!rule.targets.length" @click="saveFlow">Сохранить правило</UButton><UButton variant="ghost" @click="rule=empty()">Сбросить</UButton></div>
</div>
<div class="panel stack"><div class="bar"><h2>Правила · {{simple.length}}</h2><div class="grow"/><UButton v-if="can('queue')" variant="ghost" @click="go('Очередь')">Очередь →</UButton></div>
<div v-for="r in simple" :key="r.id" class="line bar wrap"><div class="grow"><b>{{r.name}}</b><small>{{events[r.event]}} → {{r.targets.join(' + ')}}</small></div><span class="stage">{{r.active?'Включено':'Пауза'}}</span><UButton variant="outline" color="neutral" @click="rule=clone(r);windowScroll()">Изменить</UButton><UButton icon="i-lucide-trash-2" variant="ghost" aria-label="Удалить правило" @click="verify('Удалить правило?',()=>{rule=empty();run({op:'flow',id:r.id,remove:true})})"/></div></div>
</template>
<template v-if="tab==='Каналы и RSS'">
<div class="panel stack"><div class="bar"><UIcon name="i-lucide-rss"/><h2>RSS 2.0</h2><div class="grow"/><USwitch label="Включить" :model-value="db.rss" @update:model-value="v=>run({op:'rss',value:v})"/></div>
<p>Используйте ключ чтения на сервере компании. Для внешних подписчиков в примере Nuxt предусмотрен адрес /api/rss.xml.</p>
<USelect v-model="filter" :items="['Все рубрики',...db.cats]"/><div class="bar wrap"><code class="break-all">{{rss}}</code><UButton variant="soft" @click="copy(rss)">Копировать путь</UButton></div>
<div v-for="p of live(db).filter((p:any)=>filter==='Все рубрики'||filter===p.cat).slice(0,3)" :key="p.id" class="line">{{p.title}}<small>{{p.cat}}</small></div></div>
<div class="fields"><div v-for="(label,k) in {vk:'ВКонтакте',telegram:'Telegram'}" :key="k" class="panel stack"><h2>{{label}}</h2><p>{{demo?'Тестовый канал':connected(k)?'Параметры заданы':'Ожидает настройки'}}</p><small>{{k==='vk'?'ID сообщества, токен и версия API':'Токен бота и ID чата'}} · LITA_CHANNELS на сервере</small><UButton variant="soft" :disabled="db.disabled.includes('flows')" @click="rule={...empty(),targets:[k]};tab='Простые правила'">Добавить правило</UButton></div></div>
<UButton variant="ghost" @click="go('Вебхуки')">Другие СМИ · настроить подписанный вебхук →</UButton></template>
<template v-if="tab==='Профили SEO'">
<div class="panel stack"><h2>Дополнительные профили</h2><p>Поля появятся в каждой статье рядом с SEO. Сайт получит заполненные значения в profiles.</p>
<div class="line bar wrap" v-for="x in db.profiles" :key="x.id"><div class="grow"><b>{{x.name}}</b><small>{{x.id}} · {{x.fields.map((f:any)=>f.label).join(' / ')}}</small></div><UButton variant="outline" color="neutral" @click="schema=clone(x);editing=true">Настроить</UButton></div></div>
<div class="panel stack"><h2>{{editing?'Редактирование':'Создать профиль'}}</h2><div class="fields"><UInput v-model="schema.name" placeholder="Например, AEO"/><UInput v-model="schema.id" :disabled="editing" placeholder="Код, например aeo"/></div>
<div v-for="(f,i) in schema.fields" :key="i" class="fields"><UInput v-model="f.label" placeholder="Название поля"/><UInput v-model="f.key" placeholder="Ключ латиницей"/><UButton variant="ghost" @click="schema.fields.splice(i,1)">Удалить поле</UButton></div>
<div class="bar wrap"><UButton variant="soft" @click="schema.fields.push({label:'',key:''})">+ Поле</UButton><UButton @click="saveMeta">Сохранить профиль</UButton><UButton variant="ghost" @click="reset">Сбросить</UButton></div></div></template>
<template v-if="tab==='Статистика'">
<div class="bar wrap"><h2>Запросы за 7 дней · UTC</h2><div class="grow"/><UButton variant="outline" color="neutral" @click="go('Сервисы')">Сервисные аккаунты</UButton></div>
<p>Учтены обращения с действующим ключом, включая отклоненные операции. Запись включает POST, UPDATE и DELETE.</p>
<div class="fields"><div v-for="s in rows" :key="s.id" class="panel stack"><h2>{{s.name}}</h2><strong>{{total(s.days)}} всего · {{total(s.writes)}} на запись</strong><div class="spark"><div v-for="day in s.days" :key="day.day"><small>{{day.hits}}</small><i :style="{height:Math.max(2,day.hits*88/Math.max(1,...s.days.map((x:any)=>x.hits)))+'px'}"/><small>{{day.day.slice(-2)}}</small></div></div></div></div>
<p v-if="!rows.length">Создайте сервисный аккаунт для сбора статистики.</p></template>
<div v-if="tab==='SDK и MCP'" class="panel stack"><h2>Подключение сайта</h2><code class="break-all">GET {{endpoint}}posts</code><p>Установите локальный пакет из папки sdk. Для Nuxt и React подключите серверный маршрут /api/news. Ключ остается на сервере.</p><USelect v-model="framework" :items="Object.keys(samples)"/><pre style="white-space:pre-wrap;overflow-wrap:anywhere" class="insetbox">{{samples[framework]}}</pre><UButton variant="soft" @click="copy(samples[framework])">Копировать пример</UButton><p>Удаленный MCP работает через HTTPS-прокси компании с отдельным Bearer-ключом. По умолчанию доступно только чтение.</p><UButton variant="ghost" @click="go('Для ИИ-агентов')">Инструкция для агента →</UButton></div>
</div>
</template>
<style scoped>
.spark{display:flex;align-items:end;gap:5px;justify-content:space-around}.spark div{flex:1;text-align:center}.spark i{display:block;background:#f77740;border-radius:5px;margin:5px 0}.panel :deep([data-slot=root]){max-width:100%}
</style>
