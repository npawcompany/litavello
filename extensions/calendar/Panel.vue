<script setup>
const {c}=defineProps(['c'])
const t=c.t
const pad=n=>String(n).padStart(2,'0')
const day=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const clock=d=>pad(d.getHours())+':'+pad(d.getMinutes())
const today=day(new Date())
const selected=ref(today),filter=ref('all'),drag=ref(),hover=ref(''),move=ref(null),hour=ref('10:00'),target=ref('')
const date=computed(()=>new Date(selected.value+'T12:00'))
const locale=c.lang==='en'?'en-GB':'ru-RU'
const fmt=(date,options)=>date.toLocaleDateString(locale,options)
function jump(n){const d=date.value;selected.value=day(new Date(d.getFullYear(),d.getMonth()+n,1))}
const calendar=computed(()=>{
 const start=new Date(date.value.getFullYear(),date.value.getMonth(),1,12)
 const size=new Date(start.getFullYear(),start.getMonth()+1,0).getDate()
 const skip=(start.getDay()+6)%7
 start.setDate(1-skip)
 return Array.from({length:Math.ceil((skip+size)/7)*7},(_,i)=>{
 const d=new Date(start);d.setDate(d.getDate()+i);return {key:day(d),num:d.getDate(),outside:d.getMonth()!==date.value.getMonth()}
 })
})
const labels={draft:t('Черновик','Draft'),pending:t('На проверке','In review'),planned:t('Запланировано','Scheduled'),live:t('На сайте','Published')}
const stage=p=>p.state===2?['approved','pending'].includes(p.stage)?'pending':'draft':Date.parse(p.when)>Date.now()?'planned':'live'
const canMove=p=>c.can('write')&&(stage(p)==='draft'||stage(p)==='planned'&&c.can('publish'))
const rows=computed(()=>c.db.posts.filter(p=>filter.value==='all'||stage(p)===filter.value).slice().sort((a,b)=>Date.parse(a.when)-Date.parse(b.when)))
const items=key=>rows.value.filter(p=>day(new Date(p.when))===key)
function plan(p,key){
 drag.value=null;hover.value=''
 if(!p||!canMove(p))return
 target.value=key;hour.value=clock(new Date(p.when));move.value=p
}
async function submit(){
 const d=new Date(target.value+'T'+hour.value)
 if(!(+d>Date.now()))return c.tell(t('Выберите время в будущем','Choose a future time'),true)
 if(await c.run({op:'plan',id:move.value.id,when:d.toISOString()},t('Дата изменена','Date changed'))){selected.value=target.value;move.value=null}
}
function create(){
 const dt=new Date(selected.value+'T10:00')
 if(+dt<Date.now())dt.setTime(Date.now()+3600000)
 c.create(day(dt)+'T'+clock(dt))
}
</script>
<template><div class="stack">
<div class="bar wrap">
<div class="bar"><UButton aria-label="Previous" icon="i-lucide-chevron-left" color="neutral" variant="outline" @click="jump(-1)"/><h2 class="month">{{fmt(date,{month:'long',year:'numeric'})}}</h2><UButton aria-label="Next" icon="i-lucide-chevron-right" color="neutral" variant="outline" @click="jump(1)"/></div>
<UButton color="neutral" variant="ghost" @click="selected=today">{{t('Сегодня','Today')}}</UButton><div class="grow"/>
<USelect style="width:175px" v-model="filter" :items="[{label:t('Все статусы','All statuses'),value:'all'},...Object.entries(labels).map(([value,label])=>({value,label}))]"/>
<UButton v-if="c.can('write')" icon="i-lucide-plus" @click="create">{{t('Новый материал','New article')}}</UButton>
</div>
<div class="bar wrap"><span v-for="(label,k) in labels" :key="k" class="legend"><i :class="k"/>{{label}}</span></div>
<div class="panel cal"><div class="week"><b v-for="x in calendar.slice(0,7)" :key="x.key">{{fmt(new Date(x.key+'T12:00'),{weekday:'short'})}}</b></div>
<div class="grid7">
<div v-for="x in calendar" :key="x.key" class="day" :class="{outside:x.outside,chosen:x.key===selected||hover===x.key}" @click="selected=x.key" @dragover.prevent="hover=x.key" @dragleave="hover=''" @drop.prevent="plan(drag,x.key)">
<button class="num" :aria-label="x.key" :class="{today:x.key===today}" @click="selected=x.key">{{x.num}}</button>
<button v-for="p of items(x.key).slice(0,3)" :key="p.id" :draggable="canMove(p)" @dragstart="drag=p;$event.dataTransfer.setData('text/plain',String(p.id))" @dragend="drag=null;hover=''" :class="['pill',stage(p)]" :title="p.title" @click="selected=x.key"><span>{{clock(new Date(p.when))}} · {{p.title}}</span></button>
<small v-if="items(x.key).length>3">+ {{items(x.key).length-3}}</small></div></div></div>
<div class="panel stack"><h2>{{fmt(date,{weekday:'long',day:'numeric',month:'long'})}}</h2>
<p v-if="!items(selected).length">{{t('На этот день ничего не запланировано.','Nothing planned for this day.')}}</p>
<div v-for="p in items(selected)" :key="p.id" class="line bar wrap"><b>{{clock(new Date(p.when))}}</b><button class="grow text-left" @click="c.edit(p)">{{p.title}}</button><small>{{labels[stage(p)]}}</small><UButton variant="soft" v-if="canMove(p)" @click="plan(p,selected)">{{t('Перенести','Reschedule')}}</UButton><UButton variant="outline" color="neutral" @click="c.edit(p)">{{t('Открыть','Open')}}</UButton></div>
<small>{{t('Время местное. Черновики без плана привязаны к дате сохранения. Перетащите карточку или выберите «Перенести».','Local time. Unplanned drafts use their save date. Drag a card or select Reschedule.')}}</small></div>
<UModal :open="!!move" @update:open="v=>{if(!v)move=null}" :title="t('Перенести материал','Reschedule article')"><template #body><div v-if="move" class="stack"><b>{{move.title}}</b><div class="fields"><UInput v-model="target" type="date" :min="today"/><UInput v-model="hour" type="time"/></div>
<p>{{move.state===2?t('Статья останется черновиком.','The article remains a draft.'):t('Время автоматического выпуска изменится.','The scheduled publication time will change.')}}</p><UButton @click="submit">{{t('Сохранить дату','Save date')}}</UButton></div></template></UModal>
</div></template>
<style scoped>
.month{min-width:158px;text-align:center;text-transform:capitalize}.cal{padding:0;overflow:hidden}.week,.grid7{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.week{padding:12px 0;background:#f6f6f5;color:#71717a;text-transform:uppercase;font-size:11px;text-align:center;letter-spacing:.1em}.day{border-top:var(--edge);border-right:var(--edge);min-height:102px;padding:6px;cursor:pointer}.day:nth-child(7n){border-right:0}.num{width:26px;height:26px;font-weight:650;font-size:13px;border-radius:100%}.num.today{background:#e54714;color:white}.outside{background:#fbfbfb;color:#aaa}.day.chosen,.day:hover{background:#fff8f4;box-shadow:inset 0 0 0 1.5px #f48856}.pill{display:block;width:100%;border-radius:5px;text-align:left;margin:3px 0;font-size:11px;font-weight:650;padding:4px 6px;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;background:var(--bg);color:var(--fg)}.pill[draggable=true]{cursor:grab}.live{--bg:#e0f5ea;--fg:#16724d}.draft{--bg:#ececf2;--fg:#626274}.pending{--bg:#ffefcc;--fg:#945914}.planned{--bg:#e4edff;--fg:#3466b7}.legend{display:inline-flex;align-items:center;gap:6px;color:#61616e;font-size:12px}.legend i{width:8px;height:8px;border-radius:50%;background:var(--fg)}
@media(max-width:850px){.day{min-height:64px;padding:3px}.pill{display:inline-block;width:7px;height:7px;padding:0;margin:2px;background:var(--fg)}.pill span{display:none}.num{display:block}}
</style>
