<script setup lang="ts">
import {kinds,renderBlocks} from '../../shared/content'
const {post,db}=defineProps(['post','db'])
const drag=ref(-1),slash=ref(-1),basic=ref(!post.blocks.length&&!!post.body)
const current=computed(()=>db.types.find((t:any)=>t.id===post.type))
const json=ref<Record<string,string>>({})
function newBlock(kind:string){return {id:crypto.randomUUID(),kind,text:'',extra:'',url:'',items:[]}}
function add(k:string,i=-1){
 const block=newBlock(k)
 if(i>=0)post.blocks.splice(i,1,block)
 else post.blocks.push(block)
 slash.value=-1
}
function move(i:number,j:number){if(i>=0&&j>=0&&j<post.blocks.length)post.blocks.splice(j,0,...post.blocks.splice(i,1));drag.value=-1}
function switchType(id:string){
 post.type=id;post.fields={};json.value={}
 for(const f of current.value.fields)if(f.initial!==undefined)post.fields[f.key]=f.initial
 if(!post.body&&!post.blocks.some((b:any)=>b.text||b.url||b.extra||b.items.length))post.blocks=(current.value.layout||[]).map(newBlock)
}
function parseJSON(k:string,v:string){json.value[k]=v;try{post.fields[k]=JSON.parse(v)}catch{post.fields[k]=undefined}}
function update(){
 if(!basic.value)post.body=renderBlocks(post.blocks)
 post.invalidJSON=Object.values(json.value).some(v=>{try{JSON.parse(v);return false}catch{return true}})
}
watch([()=>post.blocks,json],update,{deep:true})
const links=computed(()=>db.posts.filter((p:any)=>p.id!==post.id).map((p:any)=>({label:p.title,value:db.path+p.slug})))
const imgs=computed(()=>db.media.map((v:string,i:number)=>({label:db.files.find((x:any)=>x.url===v)?.name||'Изображение '+(i+1),value:v})))
const menu=()=>Object.entries(kinds).map(([k,label])=>({label,onSelect:()=>add(k)}))
function convert(){delete post.document;post.body=renderBlocks(post.blocks);basic.value=true;post.blocks=[]}
</script>
<template>
<div class="stack blocks">
<UFormField label="Тип материала"><USelect :model-value="post.type" :items="db.types.map((t:any)=>({value:t.id,label:t.name}))" class="w-full" @update:model-value="switchType"/></UFormField>
<div v-if="current?.fields.length" class="fields">
<UFormField v-for="f in current.fields" :key="f.key" :label="f.label" :required="f.required">
<USwitch v-if="f.kind==='boolean'" :model-value="post.fields[f.key]??false" @update:model-value="v=>post.fields[f.key]=v"/>
<UInputNumber v-else-if="f.kind==='number'" v-model="post.fields[f.key]" class="w-full"/>
<USelect v-else-if="['select','relation','image','gallery'].includes(f.kind)" class="w-full" v-model="post.fields[f.key]" :multiple="f.kind==='gallery'" :items="f.kind==='select'?f.options:f.kind==='relation'?links:imgs" placeholder="Выберите значение"/>
<UTextarea v-else-if="['json','map'].includes(f.kind)" class="w-full" :model-value="json[f.key]??JSON.stringify(post.fields[f.key])" :placeholder="f.kind==='map'?'[55.75, 37.61]':'JSON'" @update:model-value="v=>parseJSON(f.key,v)"/>
<UInputTags v-else-if="f.kind==='repeater'" v-model="post.fields[f.key]" placeholder="Значение и Enter"/>
<UTextarea v-else-if="f.kind==='textarea'" v-model="post.fields[f.key]"/>
<UInput v-else v-model="post.fields[f.key]" :type="f.kind==='date'?'date':'text'"/>
</UFormField>
</div>
<template v-if="basic">
<div class="bar wrap"><b>Текстовый редактор</b><div class="grow"/><UButton variant="ghost" @click="basic=false;post.blocks=[newBlock('paragraph')];post.blocks[0].text=post.body.replace(/<[^>]+>/g,' ').trim()" :disabled="!!post.body.replace(/<[^>]+>/g,'').trim()||post.body.includes('<img')">Блоки для пустого текста</UButton></div>
<slot/></template>
<template v-else>
<div class="bar wrap"><h2>Блоки</h2><div class="grow"/><UButton variant="ghost" color="neutral" @click="convert">{{post.blocks.length?'Преобразовать в текст':'Текстовый редактор'}}</UButton></div>
<p>Введите / в текстовом блоке для выбора формата. Перетащите блок за маркер или используйте стрелки.</p>
<div v-for="(b,i) in post.blocks" :key="i+'-'+b.kind" class="story stack" @dragover.prevent @drop.prevent="move(drag,i)">
<div class="bar"><span draggable="true" class="grip" @dragstart="drag=i;$event.dataTransfer?.setData('text/plain',String(i))" @dragend="drag=-1">⠿</span><b>{{kinds[b.kind]}}</b><div class="grow"/>
<UButton v-for="[ic,label,fn] in [['i-lucide-arrow-up','Выше',()=>move(i,i-1)],['i-lucide-arrow-down','Ниже',()=>move(i,i+1)],['i-lucide-copy','Копия',()=>post.blocks.splice(i+1,0,{...JSON.parse(JSON.stringify(b)),id:crypto.randomUUID()})],['i-lucide-trash-2','Удалить',()=>post.blocks.splice(i,1)]]" :key="label" size="sm" :aria-label="label" :icon="ic" variant="ghost" color="neutral" @click="fn()"/></div>
<template v-if="b.kind!=='divider'">
<UTextarea v-model="b.text" autoresize :rows="1" class="w-full" :placeholder="({image:'Описание изображения',table:'Ячейки через |, строки через Enter',list:'Каждый пункт с новой строки',faq:'Вопрос',columns:'Левая колонка',paragraph:'Введите текст или /'})[b.kind]||'Текст'" @update:model-value="v=>slash=v==='/'?i:-1"/>
<div v-if="slash===i" class="bar wrap"><UButton v-for="(label,k) in kinds" :key="k" variant="soft" @click="add(k,i)">{{label}}</UButton></div>
<UTextarea v-if="['faq','quote','image','columns','accordion'].includes(b.kind)" v-model="b.extra" :rows="1" autoresize :placeholder="b.kind==='quote'?'Автор':b.kind==='image'?'Подпись':b.kind==='columns'?'Правая колонка':'Содержание'"/>
<USelect v-if="b.kind==='related'" v-model="b.url" :items="links" placeholder="Статья проекта"/>
<UInput v-if="['image','video','file','form','cta'].includes(b.kind)" v-model="b.url" placeholder="https:// или /путь"/>
<div v-if="['image','gallery'].includes(b.kind)" class="picks">
<button v-for="m in db.media" :key="m" :class="{chosen:b.url===m||b.items.includes(m)}" @click="b.kind==='image'?b.url=m:b.items=b.items.includes(m)?b.items.filter((s:string)=>s!==m):[...b.items,m]"><img :src="m" alt="Выбрать"></button></div>
</template><hr v-else></div>
<div class="bar wrap"><UDropdownMenu :items="menu()"><UButton icon="i-lucide-plus" variant="soft">Добавить блок</UButton></UDropdownMenu><UButton variant="ghost" color="neutral" @click="add('paragraph')">Текст</UButton><UButton variant="ghost" color="neutral" @click="add('image')">Изображение</UButton></div>
</template></div>
</template>
<style scoped>.story{padding:14px;background:#fafaf9;border:var(--edge);border-radius:12px;gap:10px}.grip{cursor:grab;font-size:21px;color:#90909a}.picks{display:flex;flex-wrap:wrap;gap:6px}.picks img{width:64px;height:48px;object-fit:cover;border-radius:6px}.picks .chosen{outline:3px solid var(--accent);border-radius:6px}.blocks .story .bar{gap:4px}</style>
