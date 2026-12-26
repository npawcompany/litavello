<script setup lang="ts">
import {stages,operations,identity} from '../../shared/workflow'
import {allowed,roleTitle} from '../../shared/policy'
const {db,page,demo,run,verify,show,edit,go}=defineProps(['db','page','demo','run','verify','show','edit','go'])
const can=(k:string)=>allowed(db,db.role,k)
const fmt=(v:any)=>new Date(v).toLocaleString('ru',{dateStyle:'medium',timeStyle:'short'})
const q=ref(''),status=ref('Все'),notes=ref<any>({}),limit=ref(40)
const reviews=computed(()=>db.posts.filter((p:any)=>p.state===2&&(status.value==='Все'||status.value===(stages[p.stage]||'Черновик'))).sort((a:any,b:any)=>b.time-a.time))
const audit=computed(()=>db.audit.filter((x:any)=>(status.value==='Все'||x.source===status.value)&&[x.name,x.actor,x.op,operations[x.op],x.target].join(' ').toLowerCase().includes(q.value.trim().toLowerCase())))
async function act(op:string,p:any,asReviewer=false){
 const ok=await run({op,id:p.id,version:db.versions[p.id]?.[0]?.id,note:notes.value[p.id],asReviewer},operations[op])
 if(ok)notes.value[p.id]=''
}
</script>
<template>
<div class="stack desk">
<div v-if="demo" class="note">Демо в этом браузере. Внешние запросы отключены.</div>
<div class="bar wrap"><p v-if="page==='Согласование'">После правки понадобится новое решение второго сотрудника.</p><div class="grow"/><UButton v-if="!demo" color="neutral" variant="outline" icon="i-lucide-refresh-cw" @click="run({op:'load'},'Обновлено')">Обновить</UButton></div>
<template v-if="page==='Согласование'">
<div class="tabs"><UButton v-for="s in ['Все','На согласовании','Согласовано','На доработке','Черновик']" :key="s" color="neutral" variant="ghost" :class="{picked:s===status}" @click="status=s">{{s}}<span>{{db.posts.filter((x:any)=>x.state===2&&(s==='Все'||(stages[x.stage]||'Черновик')===s)).length}}</span></UButton></div>
<div v-if="!reviews.length" class="panel stack"><h2>Нет материалов на этом этапе</h2><UButton class="self-start" variant="soft" @click="go('Публикации')">К публикациям</UButton></div>
<div v-for="p in reviews" :key="p.id" class="panel stack">
<div class="bar wrap"><span class="stage">{{stages[p.stage]||'Черновик'}}</span><small>{{p.cat}} · {{p.author||db.author}} · {{fmt(p.time)}}</small><div class="grow"/><small v-if="p.published">На сайте остается предыдущая версия</small></div>
<h2>{{p.title}}</h2><p v-if="p.review">Отправил {{identity(db,p.review.by)}} · {{fmt(p.review.at)}} {{p.review.note}}<br v-if="p.review.reviewer">{{p.review.reviewer?identity(db,p.review.reviewer)+' · '+p.review.comment:''}}</p>
<UTextarea v-if="!['approved'].includes(p.stage)" v-model="notes[p.id]" :rows="2" :maxlength="600" placeholder="Комментарий к материалу"/>
<div class="bar wrap">
<UButton color="neutral" variant="outline" icon="i-lucide-eye" @click="show(p)">Прочитать</UButton>
<UButton v-if="can('write')" color="neutral" variant="ghost" @click="edit(p)">Редактировать</UButton>
<div class="grow"/>
<template v-if="p.stage==='pending'">
<template v-if="can('review')&&(demo||![p.review.by,p.writer].includes(db.actor))">
<small v-if="demo">Решение от имени Анны · демо</small>
<UButton color="neutral" variant="outline" :disabled="!notes[p.id]?.trim()" @click="act('return',p,demo)">На доработку</UButton><UButton icon="i-lucide-check" @click="act('approve',p,demo)">Согласовать</UButton>
</template><small v-else>Ожидает решения другого сотрудника</small>
</template>
<template v-else-if="p.stage==='approved'"><UButton v-if="can('publish')" @click="act('release',p)">{{p.scheduled&&Date.parse(p.when)>Date.now()?'Запланировать на '+fmt(p.when):'Опубликовать'}}</UButton></template>
<UButton v-else-if="can('submit')" @click="act('submit',p)">На согласование</UButton>
</div></div></template>
<template v-if="page==='Аудит'">
<div class="bar wrap"><UInput v-model="q" icon="i-lucide-search" placeholder="Сотрудник, действие или ID" class="flex-1"/><USelect v-model="status" :items="['Все','Панель','API','Worker']"/><small>{{audit.length}} записей</small></div>
<div class="panel stack"><p v-if="!audit.length">Событий пока нет</p>
<div class="line wrap" v-for="x in audit.slice(0,limit)" :key="x.id||x.at">
<div><b>{{operations[x.op]||x.op}}</b><small>{{x.target}}</small></div><div class="grow"/><div>{{x.name||x.actor}}<small>{{x.source||'Панель'}} · {{fmt(x.at)}}</small></div></div>
<UButton v-if="limit<audit.length" variant="outline" @click="limit+=40">Показать еще</UButton></div></template>
<template v-if="page==='Сессии'">
<div class="panel stack"><h2>Активные устройства</h2><p>Завершение собственного сеанса отключает устройство во всех проектах. Для другого сотрудника закрывается доступ к этому проекту.</p>
<div class="line wrap" v-for="s in db.sessions" :key="s.id"><div class="device"><b>{{s.name}} · {{s.provider}}</b><small>{{s.device}}</small><small>{{fmt(s.created)}} — {{fmt(s.expires)}}</small></div><div class="grow"/><span v-if="s.current" class="stage">Это устройство</span><UButton v-else color="error" variant="soft" @click="verify('Завершить сеанс?',()=>run({op:'terminate',id:s.id},'Сеанс завершен'))">Завершить</UButton></div>
</div></template>
<template v-if="page==='Очередь'">
<div class="panel stack"><div class="bar wrap"><h2>{{db.paused?'Доставка приостановлена':'Очередь вебхуков'}}</h2><div class="grow"/><UButton variant="soft" :icon="db.paused?'i-lucide-play':'i-lucide-pause'" @click="run({op:db.paused?'resume':'pause'})">{{db.paused?'Возобновить':'Пауза'}}</UButton></div>
<p>В очереди {{db.pending.length}} · исчерпали попытки {{db.pending.filter((j:any)=>j.failed).length}}</p>
<div v-for="j in db.pending" :key="j.item.id" class="line wrap"><div><b>{{j.item.event}}</b> · {{j.name||db.hooks.find((h:any)=>h.id===j.rule)?.name}}<small>{{j.failed?'Ошибка доставки':j.next?'Повтор '+fmt(j.next):'Ожидает отправки'}} · попыток {{j.tries}}</small><small>{{j.item.id}}</small></div><div class="grow"/><UButton variant="outline" color="neutral" @click="run({op:'retryNow',id:j.item.id})">Повторить первым</UButton><UButton variant="ghost" color="error" @click="verify('Отменить доставку?',()=>run({op:'cancel',id:j.item.id}))">Отменить</UButton></div>
<UButton v-if="can('hooks')" class="self-start" variant="ghost" @click="go('Вебхуки')">Правила и журнал доставки</UButton>
</div></template>
</div></template>
