<script setup>
import {VueFlow,Handle,Position,MarkerType} from '@vue-flow/core'
import {Background} from '@vue-flow/background'
import {Controls} from '@vue-flow/controls'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import {graphSchema,trace} from '../graph'
import {score} from '../../shared/scoring'
const {c}=defineProps(['c'])
const t=c.t
const titles={start:t('Событие','Trigger'),if:t('Условие','Condition'),wait:t('Задержка','Delay'),telegram:'Telegram',vk:'VK',log:t('Журнал','Log'),ai:t('ИИ','AI'),map:'JSON',http:'HTTP'}
const icons={start:'zap',if:'git-branch',wait:'timer',telegram:'send',vk:'send',log:'scroll-text',ai:'sparkles',map:'braces',http:'webhook'}
const colors={start:'#078367',if:'#8643bd',wait:'#c86115',telegram:'#0986c6',vk:'#2861de',log:'#556477',ai:'#a73b67',map:'#445b98',http:'#028679'}
const fields={cat:t('Рубрика','Category'),title:t('Заголовок содержит','Title contains'),score:'SEO ≥',type:t('ID типа','Type ID'),tag:t('Тег','Tag'),author:t('Автор','Author')}
const agents=c.demo?['preview']:c.db.capabilities?.agents||[],destinations=c.db.capabilities?.destinations||[]
const events={cron:'Cron · UTC','post.published':t('Публикация','Published'),'post.updated':t('Обновление','Updated')}
const options=obj=>Object.entries(obj).map(([value,label])=>({value,label}))
const nodes=ref([]),edges=ref([]),active=ref(false),event=ref('post.published'),name=ref(''),key=ref(''),sel=ref('gate'),epoch=ref(0)
const saved=computed(()=>c.db.flows.filter(f=>f.graph))
const current=computed(()=>nodes.value.find(n=>n.id===sel.value)?.data)
const graph=computed(()=>({nodes:nodes.value.map(n=>({id:n.id,x:n.position.x,y:n.position.y,...n.data})),edges:edges.value.map(e=>({source:e.source,target:e.target,port:e.sourceHandle||'yes'}))}))
const valid=computed(()=>graphSchema.safeParse(graph.value))
const testId=ref(c.db.posts[0]?.id),test=computed(()=>c.db.posts.find(p=>p.id===testId.value))
const trial=ref(false)
const route=computed(()=>trial.value&&valid.value.success&&test.value?trace(valid.value.data,test.value,score(test.value)):null)
function connect({source,target,sourceHandle='yes'}){
 if(!target||source===target||edges.value.some(e=>e.source===source&&e.target===target&&e.sourceHandle===sourceHandle))return
 edges.value.push({id:crypto.randomUUID(),source,target,sourceHandle,type:'smoothstep',markerEnd:MarkerType.ArrowClosed,style:{stroke:sourceHandle==='no'?'#db8953':'#449f8d',strokeWidth:2}})
}
function load(f){
 const g=f?.graph||{nodes:[{id:'publish',kind:'start',x:0,y:100},{id:'gate',kind:'if',field:'score',value:'80',x:244,y:100},{id:'send',kind:'telegram',x:497,y:8},{id:'journal',kind:'log',x:497,y:190}],edges:[{source:'publish',target:'gate'},{source:'gate',target:'send'},{source:'gate',target:'journal',port:'no'}]}
 key.value=f?.id||'';name.value=f?.name||t('Анонс после публикации','Publication announcement');active.value=!!f?.active;event.value=f?.event||'post.published'
 nodes.value=g.nodes.map(({id,x,y,...data})=>({id,position:{x,y},data,type:'step'}))
 edges.value=[];g.edges.forEach(e=>connect({...e,sourceHandle:e.port}))
 sel.value=f?nodes.value[0].id:'gate';trial.value=false;epoch.value++
}
load(saved.value[0])
const start=computed(()=>nodes.value.find(n=>n.data.kind==='start')?.data)
watch(event,v=>{if(start.value&&v==='cron')start.value.schedule||='0 9 * * 1-5'})
function add(kind){
 const id='n'+Date.now(),pos=nodes.value.find(n=>n.id===sel.value)?.position||{x:0,y:0}
 let x=pos.x,y=pos.y+115
 while(nodes.value.some(n=>Math.abs(n.position.x-x)<183&&Math.abs(n.position.y-y)<85))y+=106
 nodes.value.push({id,position:{x,y},type:'step',data:{kind,...(kind==='if'?{field:'score',value:'70'}:kind==='wait'?{minutes:15}:kind==='map'?{template:'{"message":"{{title}} · {{url}}"}'}:kind==='ai'?{alias:agents[0]||''}:kind==='http'?{alias:destinations[0]||''}:{})}})
 sel.value=id
}
function remove(){
 edges.value=edges.value.filter(e=>e.source!==sel.value&&e.target!==sel.value)
 nodes.value=nodes.value.filter(n=>n.id!==sel.value);sel.value=nodes.value[0].id
}
async function save(){
 if(await c.run({op:'flow',id:key.value||undefined,value:{name:name.value,event:event.value,active:active.value,graph:valid.value.data}})){
 await nextTick();if(!key.value)key.value=saved.value.at(-1)?.id||''
 }
}
function drop(){c.verify(t('Удалить сценарий?','Delete workflow?'),async()=>{if(await c.run({op:'flow',id:key.value,remove:true}))load()})}
const describe=d=>d.kind==='start'?events[event.value]:d.kind==='if'?fields[d.field]+' '+d.value:d.kind==='wait'?d.minutes+t(' мин',' min'):t('Действие','Action')
const ports=computed(()=>current.value.kind==='if'?['yes','no']:['start','wait','ai','map'].includes(current.value.kind)?['yes']:[])
const targets=computed(()=>nodes.value.filter(n=>n.data.kind!=='start'&&n.id!==sel.value).map(n=>({label:titles[n.data.kind]+' · '+describe(n.data),value:n.id})))
const label=id=>titles[nodes.value.find(n=>n.id===id)?.data.kind]
</script>
<template>
<div class="stack">
<div class="bar wrap"><UButton variant="outline" icon="i-lucide-plus" @click="load()">{{t('Новый сценарий','New workflow')}}</UButton>
<UButton v-for="f in saved" :key="f.id" :variant="key===f.id?'soft':'ghost'" @click="load(f)">{{f.active?'●':'○'}} {{f.name}}</UButton></div>
<div class="panel stack">
<div class="bar wrap"><UInput v-model="name" maxlength="80" style="flex:1;min-width:180px"/><USelect v-model="event" :items="options(events)"/><USwitch v-model="active" :label="active?t('Включён','Active'):t('На паузе','Paused')"/><UButton :disabled="!valid.success||!name.trim()" @click="save">{{t('Сохранить','Save')}}</UButton><UButton v-if="key" color="error" variant="ghost" icon="i-lucide-trash-2" :aria-label="t('Удалить','Delete')" @click="drop"/></div>
<div class="bar wrap" v-if="event==='cron'&&start"><b>Cron · UTC</b><UInput v-model="start.schedule" placeholder="0 9 * * 1-5"/><small>{{t('Последняя опубликованная статья','Latest published story')}}</small></div>
<div class="bar wrap"><UButton v-for="k in Object.keys(titles).slice(1)" :key="k" variant="outline" color="neutral" size="sm" :disabled="nodes.length>=32||(!['if','wait'].includes(k)&&nodes.some(n=>n.data.kind===k))" @click="add(k)">+ {{titles[k]}}</UButton></div>
<div class="canvas">
<VueFlow :key="epoch" v-model:nodes="nodes" v-model:edges="edges" :min-zoom=".15" :max-zoom="1.7" :delete-key-code="null" fit-view-on-init @node-click="e=>sel=e.node.id" @connect="connect">
<Background pattern-color="#bac4ce" :gap="19"/><Controls :show-interactive="false"/>
<template #node-step="{data:d,id}">
<div class="step" :style="{'--tone':colors[d.kind]}" :class="{focus:sel===id,lit:route?.steps.includes(id)}">
<Handle v-if="d.kind!=='start'" type="target" :position="Position.Left"/>
<span class="glyph"><UIcon :name="'i-lucide-'+icons[d.kind]"/></span>
<div class="titles"><b>{{titles[d.kind]}}</b><small>{{describe(d)}}</small></div>
<Handle v-if="['start','if','wait','ai','map'].includes(d.kind)" type="source" id="yes" :position="Position.Right" :style="{top:d.kind==='if'?'26%':'50%'}"/>
<template v-if="d.kind==='if'"><span class="yn">{{t('да','yes')}}</span><span class="yn no">{{t('нет','no')}}</span><Handle type="source" id="no" :position="Position.Right" style="top:74%;background:#db8953"/></template>
</div></template>
</VueFlow></div>
<small>{{t('Перетащите связь между точками или выберите узел и укажите следующий шаг ниже.','Drag between ports or select a node and choose the next step below.')}}</small>
<div v-if="current" class="bar wrap">
<b>{{titles[current.kind]}}</b>
<template v-if="current.kind==='map'"><UTextarea class="grow" v-model="current.template"/><small v-pre>{{title}} {{url}} {{slug}} {{id}} {{event}} {{category}} {{summary}} {{ai}}</small></template>
<template v-if="['http','ai'].includes(current.kind)"><USelect v-model="current.alias" :items="current.kind==='ai'?agents:destinations" placeholder="Docker"/><small>{{current.kind==='ai'?t('Сводка статьи в переменной ai','Article summary in variable ai'):'POST · JSON'}}</small></template>
<template v-if="current.kind==='if'"><USelect v-model="current.field" :items="options(fields)"/><UInput v-model="current.value" style="width:115px" maxlength="150"/></template>
<UInput v-if="current.kind==='wait'" type="number" min="1" max="10080" v-model.number="current.minutes" :aria-label="t('Минуты','Minutes')"/>
<template v-for="port in ports" :key="sel+port">
<USelect :items="targets" :model-value="undefined" :placeholder="current.kind==='if'?(port==='yes'?t('Да →','Yes →'):t('Нет →','No →')):t('Далее →','Next →')" @update:model-value="target=>connect({source:sel,target,sourceHandle:port})"/>
<UButton v-for="e in edges.filter(e=>e.source===sel&&e.sourceHandle===port)" :key="e.id" size="sm" variant="soft" trailing-icon="i-lucide-x" @click="edges=edges.filter(x=>x.id!==e.id)">{{label(e.target)}}</UButton>
</template>
<div class="grow"/><UButton v-if="current.kind!=='start'" color="error" variant="ghost" @click="remove">{{t('Удалить узел','Delete node')}}</UButton>
</div>
<div class="note" v-if="!valid.success">{{t('Проверьте связи и параметры. Все узлы должны быть достижимы без циклов. Задержка от 1 до 10 080 минут, SEO от 0 до 100.','Check connections and settings. All nodes must be reachable without loops. Delay 1–10,080 minutes, SEO 0–100.')}}</div>
<small v-if="key">{{t('При сохранении или удалении отменяются ожидающие отправки этого сценария.','Saving or deleting cancels pending deliveries for this workflow.')}}</small>
</div>
<div class="panel stack" v-if="test">
<div class="bar wrap"><h2>{{t('Проверка без отправки','Dry run')}}</h2><USelect v-model="testId" style="flex:1;min-width:150px;max-width:100%" :items="c.db.posts.map(p=>({label:p.title,value:p.id}))"/><UButton icon="i-lucide-play" :disabled="!valid.success" @click="trial=true">{{t('Проверить','Run test')}}</UButton></div>
<div class="bar wrap" v-if="route"><b>SEO {{score(test)}} / 100</b><span v-for="(v,k) in route.outputs" :key="k" class="stage">{{titles[k]}} · +{{v}} {{t('мин','min')}}</span><span v-if="!Object.keys(route.outputs).length">{{t('Нет действий','No actions')}}</span></div>
</div></div>
</template>
<style scoped>
.canvas{height:385px;border:1px solid #dee3eb;border-radius:14px;background:#f7f9fb;overflow:hidden}
.step{display:flex;align-items:center;gap:10px;padding:14px 12px;width:184px;height:76px;background:white;border:1px solid #d8dfea;border-radius:14px;box-shadow:0 4px 9px #3345660d;font-size:13px}.step.focus{border-color:var(--tone);box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 15%,transparent)}.step.lit{background:#edfff5;border:2px solid #079a64}.glyph{display:grid;place-items:center;flex:none;width:34px;height:34px;background:color-mix(in srgb,var(--tone) 10%,white);color:var(--tone);border-radius:10px;font-size:19px}.titles{max-width:93px}.titles small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:#617082;font-size:11px}.yn{font-size:10px;color:#078367;position:absolute;top:11px;right:8px}.yn.no{color:#b25115;top:auto;bottom:11px}.step :deep(.vue-flow__handle){width:13px;height:13px;background:#449f8d;border:2px solid white}
</style>
