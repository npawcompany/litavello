<script setup>
const {c}=defineProps(['c'])
const t=c.t,period=ref(7),channel=ref('*')
const rows=computed(()=>c.db.metrics.filter(r=>(channel.value==='*'||r.channel===channel.value)&&Date.parse(r.day)>=Date.parse(new Date().toISOString().slice(0,10))-(period.value-1)*86400000))
function sum(data){
 const view=data.reduce((n,r)=>n+r.view,0),click=data.reduce((n,r)=>n+r.click,0)
 return {view,click,ctr:view?(100*click/view).toFixed(1)+'%':'—'}
}
const stats=computed(()=>sum(rows.value))
const stories=computed(()=>c.db.posts.map(p=>({p,...sum(rows.value.filter(r=>r.id===p.id))})).filter(r=>r.view+r.click).sort((a,b)=>b.view-a.view))
const bars=computed(()=>Array.from({length:period.value},(_,i)=>{
 const day=new Date(Date.now()-(period.value-1-i)*86400000).toISOString().slice(0,10)
 return {day,...sum(rows.value.filter(r=>r.day===day))}
}))
const high=computed(()=>Math.max(1,...bars.value.map(b=>Math.max(b.view,b.click))))
</script>
<template><div class="stack">
<div class="bar wrap"><USelect v-model="period" :items="[7,14,30].map(value=>({value,label:value+t(' дней',' days')}))"/><USelect v-model="channel" :items="[{value:'*',label:t('Все каналы','All channels')},...c.db.suite.channels.map(value=>({value,label:value}))]"/><div class="grow"/><small>{{c.demo?t('Пример данных','Sample data'):t('События сайта','Site events')}} · UTC</small></div>
<div class="numbers"><div class="panel" v-for="(label,k) in {view:t('Просмотры','Views'),click:t('Переходы','Clicks'),ctr:'CTR'}"><small>{{label}}</small><strong>{{stats[k].toLocaleString()}}</strong></div></div>
<div class="panel stack"><div class="bar wrap"><h2>{{t('Активность аудитории','Audience activity')}}</h2><div class="grow"/><span style="color:#bc4c10">● {{t('Просмотры','Views')}}</span><span style="color:#04785e">● {{t('Переходы','Clicks')}}</span></div>
<div class="plot"><div class="col" v-for="(b,i) in bars" :title="b.day+' · '+b.view+' / '+b.click"><div><i :style="{height:100*b.view/high+'%'}"/><i :style="{height:100*b.click/high+'%'}"/></div><small>{{period===7?b.day.slice(5):i%3===0?b.day.slice(-2):' '}}</small></div></div></div>
<div class="panel stack"><h2>{{t('Материалы','Stories')}}</h2>
<div class="stat"><small>{{t('Статья','Story')}}</small><small>{{t('Просмотры','Views')}}</small><small>{{t('Клики','Clicks')}}</small><small>CTR</small></div>
<div class="stat line" v-for="r in stories"><b>{{r.p.title}}</b><span>{{r.view}}</span><span>{{r.click}}</span><span>{{r.ctr}}</span></div>
<p v-if="!stories.length">{{t('Нет данных за выбранный период','No events for this period')}}</p></div>
</div></template>
<style scoped>
.numbers,.stat{display:grid;gap:12px;grid-template-columns:repeat(3,1fr)}.numbers strong{display:block;font-size:clamp(19px,3vw,33px);letter-spacing:-.04em}.stat{grid-template-columns:2fr 1fr 1fr 1fr;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.stat>:first-child{text-align:left}.plot{display:flex;height:220px;background:repeating-linear-gradient(#edebe8 0 1px,transparent 1px 48px)}.col{flex:1;min-width:0;text-align:center}.col>div{display:flex;align-items:flex-end;justify-content:center;height:192px;gap:2px}.col i{width:32%;max-width:42px;background:#f67b39;border-radius:5px 5px 0 0}.col i+i{background:#168971}.col small{font-size:10px;white-space:nowrap}@media(max-width:620px){.numbers{gap:5px}.numbers .panel{padding:10px}.stat{font-size:11px;gap:5px}}
</style>
