<script setup>
import {reading} from '../shared/reading'
import {canonical} from '../shared/model'
const props=defineProps(['editing','db','now','item','project','lang','copy','demo'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const draft=()=>props.item.state===2||Date.parse(props.item.when)>Date.now()
const url=computed(()=>{
 const p=props.item
 if(!p?.slug||props.db.paused||p.state!==1||!(Date.parse(p.when)<=props.now))return ''
 return canonical(props.db,p)
})
const minutes=computed(()=>props.item?.readingMinutes??reading(props.item?.body).readingMinutes)
const endpoint=()=>location.origin+'/api/v2/'+props.project+'/'+(draft()?'manage':'content')+'/posts/'+encodeURIComponent(props.item.slug)+'?format=json'+(draft()?'&status=all':'')
</script>
<template>
<div class="links" v-if="item?.id">
 <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-copy" :aria-label="t('Скопировать ID','Copy ID')+' '+item.id" @click="copy(String(item.id))">ID {{item.id}}</UButton>
 <UButton size="xs" variant="ghost" icon="i-lucide-link" :aria-label="t('Скопировать ссылку API','Copy API URL')+' · '+item.title" :title="demo?t('Пример адреса API для сервера','Example server URL'):t('Требуется токен','Bearer token required')" @click="copy(endpoint())">{{draft()?'API · manage':'API'}}</UButton>
 <UButton v-if="url" :href="url" external target="_blank" rel="noopener noreferrer" variant="ghost" size="xs" icon="i-lucide-external-link">{{t('На сайте','View on site')}}</UButton>
 <small v-if="minutes&&!editing" class="ml-1">{{minutes}} {{t('мин чтения','min read')}}</small>
</div>
</template>
<style scoped>.links{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-variant-numeric:tabular-nums}.links button{font-size:11px;padding:4px 6px}</style>
