<script setup lang="ts">
import {live,score,status} from '../../shared/model'
import {allowed} from '../../shared/policy'
const {db,edit,go,now,demo}=defineProps(['db','edit','go','now','demo'])
const can=(k:string)=>allowed(db,db.role,k)
const ordered=computed(()=>[...db.posts].sort((a,b)=>b.time-a.time))
const seo=computed(()=>db.stats?.seo??Math.round(db.posts.reduce((s:number,p:any)=>s+score(p),0)/(db.posts.length||1)))
const planned=computed(()=>db.stats?(db.stats.next?[db.stats.next]:[]):db.posts.filter((p:any)=>status(p,now)==='Запланировано').sort((a:any,b:any)=>Date.parse(a.when)-Date.parse(b.when)))
const review=computed(()=>db.stats?.review??db.posts.filter((x:any)=>x.stage==='pending').length)
const metrics=computed(()=>[
 ['Материалы',db.stats?.total??db.posts.length,'i-lucide-files','#e95322','Публикации'],
 ['На сайте',db.stats?.live??live(db,now).length,'i-lucide-globe','#118769','Лента сайта'],
 ['На согласовании',review.value,'i-lucide-list-checks','#8558c2','Согласование'],
 ['Запланировано',db.stats?.planned??planned.value.length,'i-lucide-calendar-days','#3671c0','Публикации']
].filter((v,i)=>i<2||can('drafts')))
const fmt=(v:any)=>new Date(v).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const breakdown=computed(()=>db.stats?.breakdown??db.cats.map((c:string)=>({c,n:db.posts.filter((x:any)=>x.cat===c).length})).sort((a:any,b:any)=>b.n-a.n).slice(0,5))
</script>
<template>
<div class="stack">
<div class="stats"><button v-for="[label,n,icon,color,page] in metrics" :key="label" class="panel metric" :style="{'--metric':color}" @click="go(page)"><div><small>{{label}}</small><strong>{{n}}</strong></div><span><UIcon :name="icon"/></span></button></div>
<div class="overview">
<div class="stack">
<div class="panel stack"><div class="bar"><h2>Последние изменения</h2><div class="grow"/><UButton color="neutral" variant="ghost" trailing-icon="i-lucide-arrow-up-right" @click="go('Публикации')">Все</UButton></div>
<p v-if="!ordered.length">Здесь появятся первые материалы проекта.</p>
<button v-for="p in ordered.slice(0,5)" :key="p.id" class="recent line" @click="edit(p)"><img v-if="p.img" :src="p.img" alt=""><UIcon v-else name="i-lucide-file-text"/><div><b class="story-title" :title="p.title">{{p.title}}</b><small>{{p.cat}} · {{fmt(p.time)}}</small></div><div class="grow"/><span class="dot" :style="{background:p.state===2?'#eba024':Date.parse(p.when)>now?'#5288d4':'#19a77f'}"></span><small>{{status(p,now)}}</small></button></div>
<div class="panel stack"><div class="bar"><h2>Интеграции</h2><div class="grow"/><small v-if="can('queue')">Ошибок доставки · {{db.pending.filter((j:any)=>j.failed).length}}</small></div>
<template v-if="db.traffic"><p>Запросы к API за 7 дней · {{db.traffic.reduce((n:number,v:any)=>n+v.hits,0)}} · UTC</p>
<div class="flex gap-2 items-end"><div class="text-center flex-1" v-for="v in db.traffic" :key="v.day"><small>{{v.hits}}</small><div class="rounded bg-orange-400 my-1" :style="{height:(3+v.hits*45/Math.max(1,...db.traffic.map((x:any)=>x.hits)))+'px'}"/><small>{{v.day.slice(8)}}</small></div></div>
</template><div class="bar wrap"><UButton v-if="can('queue')" variant="outline" color="neutral" @click="go('Очередь')">Очередь · {{db.pending.length}} {{db.paused?' · пауза':''}}</UButton><UButton v-if="can('manage')" color="neutral" variant="outline" @click="go('Сервисы')">Сервисы · {{db.services.length}}</UButton><UButton variant="soft" icon="i-lucide-bot" @click="go('Для ИИ-агентов')">Подключить ИИ</UButton></div><small>{{demo?'Демо · данные хранятся в браузере':'Внутренняя сеть · '+db.domain}}</small></div>
</div>
<div class="stack">
<div class="panel stack"><h2>Качество SEO</h2><div class="bar"><div class="dial" :style="{'--s':seo+'%'}"><b>{{seo}}</b></div><div><b>Средний балл</b><small>{{db.stats?.low??db.posts.filter((p:any)=>score(p)<80).length}} из {{db.stats?.total??db.posts.length}} ниже 80</small></div></div></div>
<div class="panel stack"><h2>По рубрикам</h2><div v-for="x in breakdown" :key="x.c"><div class="bar">{{x.c}}<div class="grow"/><b>{{x.n}}</b></div><div class="meter"><i :style="{width:x.n*100/((db.stats?.total??db.posts.length)||1)+'%'}"/></div></div></div>
<div v-if="planned.length" class="panel stack"><h2>Ближайший выпуск</h2><button class="text-left" @click="edit(planned[0])"><small>{{fmt(planned[0].when)}}</small><b>{{planned[0].title}}</b></button></div>
</div></div></div>
</template>
<style scoped>
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:16px}.metric{display:flex;align-items:center;justify-content:space-between;text-align:left;padding:20px}.metric:hover{border-color:var(--metric)}.metric strong{font-size:32px;letter-spacing:-.055em}.metric>span{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:var(--metric);background:color-mix(in srgb,var(--metric) 9%,white);font-size:22px}.overview{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(265px,1fr);gap:18px}.recent>div:not(.grow){min-width:0}.recent{text-align:left;gap:10px}.recent:hover b{color:var(--accent)}.recent img{width:74px;height:52px;border-radius:8px;object-fit:cover}.recent small{white-space:nowrap}.dot{width:7px;height:7px;flex:none;border-radius:100%}.dial{flex:none;display:grid;place-items:center;border-radius:50%;width:86px;height:86px;background:conic-gradient(#16a27e var(--s),#edf2ee 0)}.dial b{background:white;width:70px;height:70px;border-radius:50%;display:grid;place-items:center;font-size:25px}.meter{background:#f5f3ef;margin-top:7px;border-radius:8px;overflow:hidden}.meter i{height:6px;display:block;background:#fb794e;border-radius:8px}
@media(max-width:1080px){.stats{grid-template-columns:1fr 1fr}.overview{grid-template-columns:1fr}}@media(max-width:600px){.metric{padding:13px}.metric>span,.recent>small,.dot{display:none}.recent img{width:55px;height:48px}.recent small{white-space:normal}.stats{gap:9px}}
</style>
