<script setup>
import {newsroomModules as catalog,enabled,release} from './registry'
const {id,ctx:c}=defineProps(['id','ctx'])
const modules=import.meta.glob(['./*/Panel.vue','!./translations/Panel.vue','!./analytics/Panel.vue'])
const views=Object.fromEntries(catalog.map(m=>[m.id,defineAsyncComponent(modules['./'+m.id+'/Panel.vue'])]))
const t=c.t
const q=ref('')
const shown=computed(()=>catalog.filter(m=>(m[c.lang]+' '+m.id).toLowerCase().includes(q.value.toLowerCase())))
const installed=m=>!c.db.uninstalled.includes(m.id)
const change=(m,action)=>c.run({op:'package',action,id:m.id})
const tones=['#32768a','#bc5c26','#6b58b5','#3472c9','#9951ad','#dc5c23','#008369']
</script>
<template>
<div v-if="id==='extensions'" class="stack">
<div class="bar wrap"><span class="stage">{{c.db.name}} · {{catalog.filter(m=>enabled(c.db,m.id)).length}} / {{catalog.length}}</span><p>{{t('Переключатели действуют только в этом проекте.','Changes apply only to this project.')}}</p></div>
<div class="bar wrap"><h2>{{t('Каталог расширений','Extension marketplace')}}</h2><div class="grow"/><UInput v-model="q" icon="i-lucide-search" :placeholder="t('Поиск','Search')"/></div>
<div class="shelf">
<div class="panel stack" v-for="(m,i) in shown" :key="m.id">
<div class="bar"><span class="symbol" :style="{color:tones[i],background:tones[i]+'15'}"><UIcon :name="m.icon"/></span><div class="grow"/><USwitch v-if="installed(m)" :aria-label="m[c.lang]" :model-value="enabled(c.db,m.id)" @update:model-value="v=>c.run({op:'module',id:m.id,active:v})"/></div>
<h2>{{m[c.lang]}}</h2><small>{{installed(m)?'v'+(c.db.installed[m.id]||release):t('Доступно','Available')+' · '+release}}</small><p class="grow">{{m.about[Number(c.lang==='en')]}}</p>
<div class="bar wrap"><UButton color="neutral" variant="outline" :disabled="!enabled(c.db,m.id)||!c.can(m.right)" trailing-icon="i-lucide-arrow-up-right" @click="c.go(m[c.lang])">{{t('Открыть','Open')}}</UButton><div class="grow"/><template v-if="c.db.suite.marketplace">
<UButton v-if="!installed(m)" @click="change(m,'install')">{{t('Установить','Install')}}</UButton>
<UButton v-else-if="c.db.installed[m.id]&&c.db.installed[m.id]!==release" @click="change(m,'update')">{{t('Обновить','Update')}} · {{release}}</UButton>
<UButton v-else variant="ghost" color="neutral" @click="change(m,'remove')">{{t('Убрать','Remove')}}</UButton></template></div>
</div>
</div>
<div class="note">{{t('Отключение сохраняет настройки и материалы. Сценарии и их очередь приостанавливаются. Запланированные публикации остаются в расписании.','Disabling keeps data and settings. Workflows and their queue pause. Scheduled posts remain scheduled.')}}</div>
</div>
<component v-else-if="views[id]&&enabled(c.db,id)" :is="views[id]" :c="c"/>
</template>
<style scoped>
.shelf{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(365px,100%),1fr));gap:18px}.symbol{display:grid;place-items:center;width:46px;height:46px;font-size:23px;border-radius:13px}.shelf p{color:#62636b;line-height:1.6}.shelf h2{font-size:19px}
</style>
