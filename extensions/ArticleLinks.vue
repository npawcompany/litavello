<script setup>
const props=defineProps(['item','project','lang','copy','demo'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const draft=()=>props.item.state===2||Date.parse(props.item.when)>Date.now()
const endpoint=()=>location.origin+'/api/v2/'+props.project+'/'+(draft()?'manage':'content')+'/posts/'+encodeURIComponent(props.item.slug)+'?format=json'+(draft()?'&status=all':'')
</script>
<template>
<div class="links" v-if="item?.id">
 <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-copy" :aria-label="t('Скопировать ID','Copy ID')+' '+item.id" @click="copy(String(item.id))">ID {{item.id}}</UButton>
 <UButton size="xs" variant="ghost" icon="i-lucide-link" :aria-label="t('Скопировать ссылку API','Copy API URL')+' · '+item.title" :title="demo?t('Пример адреса API для сервера','Example server URL'):t('Требуется токен','Bearer token required')" @click="copy(endpoint())">{{draft()?'API · manage':'API'}}</UButton>
</div>
</template>
<style scoped>.links{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-variant-numeric:tabular-nums}.links button{font-size:11px;padding:4px 6px}</style>
