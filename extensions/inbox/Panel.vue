<script setup>
import {report} from '../suite'
const {c}=defineProps(['c'])
const t=c.t
const key='litavello:seen:'+c.db.id+':'+c.db.actor
const seen=ref(JSON.parse(localStorage.getItem(key)||'[]')),filter=ref('all')
const items=computed(()=>report(c.db))
const labels={review:t('Согласование','Review'),scheduled:t('Запланировано','Scheduled'),failure:t('Ошибка','Failed'),rss:'RSS',release:t('Опубликовано','Published')}
const visible=computed(()=>items.value.filter(x=>filter.value==='all'||(filter.value==='new'?!seen.value.includes(x.id):filter.value===x.type)))
function mark(list){seen.value=[...new Set([...list.map(x=>x.id),...seen.value])].slice(0,2000);localStorage.setItem(key,JSON.stringify(seen.value))}
</script>
<template><div class="panel stack">
<div class="bar wrap"><USelect v-model="filter" :items="Object.entries({all:t('Все','All'),new:t('Новые','Unread'),...labels}).map(([value,label])=>({value,label}))"/><small>{{visible.length}}</small><div class="grow"/><UButton variant="outline" @click="mark(visible)">{{t('Отметить прочитанными','Mark as read')}}</UButton></div>
<div v-for="item in visible" :key="item.id" class="line bar wrap">
<span :style="{color:seen.includes(item.id)?'#bebebc':'#ed6a26'}">●</span>
<div style="flex:1;min-width:140px"><small>{{labels[item.type]}} · {{new Date(item.at).toLocaleString(c.lang)}}</small><b>{{item.title}}</b></div>
<UButton v-if="!seen.includes(item.id)" variant="ghost" @click="mark([item])">{{t('Прочитано','Read')}}</UButton>
<UButton v-if="item.post" variant="soft" @click="mark([item]);c.show(item.post)">{{t('Открыть','Open')}}</UButton>
</div><p v-if="!visible.length">{{t('Нет уведомлений','No notifications')}}</p>
<small>{{t('Статус прочтения сохраняется в этом браузере.','Read status is saved in this browser.')}}</small>
</div></template>
