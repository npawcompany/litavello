<script setup lang="ts">
import {formats,kinds} from '../../shared/content'
import {slugify} from '../../shared/model'
const {db,run,verify}=defineProps(['db','run','verify'])
const form=ref<any>(),editing=ref('')
const choices=(o:any)=>Object.entries(o).map(([value,label])=>({value,label}))
function start(t?:any){editing.value=t?.id||'';form.value=t?JSON.parse(JSON.stringify(t)):{id:'',name:'',layout:[],fields:[]};form.value.layout??=[]}
async function save(){if(await run({op:'type',id:editing.value||undefined,value:form.value}))form.value=null}
</script>
<template>
<div class="stack desk"><div class="panel stack"><div class="bar wrap"><h2>{{form?'Параметры типа':'Типы материалов'}}</h2><div class="grow"/><UButton v-if="!form" icon="i-lucide-plus" @click="start()">Создать тип</UButton></div>
<template v-if="form">
<div class="fields"><UFormField label="Название"><UInput v-model="form.name" placeholder="Обзор ЖК" @update:model-value="v=>{if(!editing)form.id=slugify(v).slice(0,40)}"/></UFormField><UFormField label="Код API"><UInput v-model="form.id" :disabled="!!editing" placeholder="review"/></UFormField></div>
<h2>Дополнительные поля</h2>
<p>Код начинается с латинской буквы. Используйте строчные буквы, цифры, дефис и нижнее подчеркивание.</p>
<div class="insetbox stack" v-for="(f,i) in form.fields" :key="i">
<div class="fields"><UFormField label="Название"><UInput v-model="f.label" @update:model-value="v=>{if(!editing||!f.key)f.key=slugify(v).slice(0,40)}"/></UFormField><UFormField label="Ключ"><UInput v-model="f.key"/></UFormField><UFormField label="Формат"><USelect v-model="f.kind" :items="choices(formats)" @update:model-value="()=>delete f.initial"/></UFormField></div>
<UInputTags v-if="f.kind==='select'" v-model="f.options" placeholder="Варианты списка · Enter после каждого"/>
<UInput v-if="['text','textarea','url','date','file'].includes(f.kind)" v-model="f.initial" placeholder="Значение по умолчанию"/>
<div class="bar wrap"><UCheckbox v-model="f.required" label="Обязательное"/><div class="grow"/><UButton :disabled="i===0" variant="ghost" @click="form.fields.splice(i-1,0,...form.fields.splice(i,1))">Выше</UButton><UButton color="error" variant="ghost" @click="form.fields.splice(i,1)">Удалить поле</UButton></div></div>
<UButton variant="soft" class="self-start" icon="i-lucide-plus" @click="form.fields.push({label:'',key:'',kind:'text',required:false,options:[]})">Добавить поле</UButton>
<h2>Шаблон статьи</h2><p>Добавьте блоки в нужной последовательности. Они появятся при выборе типа в новой статье.</p>
<div class="bar wrap"><UButton v-for="(b,i) in form.layout" :key="i" trailing-icon="i-lucide-x" variant="soft" @click="form.layout.splice(i,1)">{{kinds[b]}}</UButton><UDropdownMenu :items="choices(kinds).map(o=>({label:o.label,onSelect:()=>form.layout.push(o.value)}))"><UButton variant="outline" color="neutral">Добавить блок</UButton></UDropdownMenu></div>
<div class="bar"><UButton @click="save">Сохранить тип</UButton><UButton color="neutral" variant="ghost" @click="form=null">Отмена</UButton></div>
</template>
<template v-else><div v-for="t in db.types" :key="t.id" class="line wrap"><div><b>{{t.name}}</b><small>{{t.id}} · полей {{t.fields.length}} · материалов {{db.posts.filter((p:any)=>(p.type||'article')===t.id).length}}</small><p>{{t.fields.map((f:any)=>f.label).join(' · ')}}</p></div><div class="grow"/><template v-if="t.id!=='article'"><UButton variant="outline" color="neutral" @click="start(t)">Изменить</UButton><UButton variant="ghost" color="error" @click="verify('Удалить тип?',()=>run({op:'type',remove:true,id:t.id}))">Удалить</UButton></template><small v-else>Базовый тип</small></div></template></div></div>
</template>
