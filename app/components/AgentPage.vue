<script setup lang="ts">
import {downloadFile} from '~~/codec/files.js'
const {db,copy,go,tell,downloadSpec}=defineProps(['tell','downloadSpec','db','copy','go'])
const manual=ref(''),error=ref(false)
onMounted(async()=>{try{manual.value=await $fetch<string>('/agents/guide.md',{responseType:'text'})}catch{error.value=true}})
const fallback=ref(false)
function saveGuide(utf=false){
 try{
 downloadFile(manual.value,'litavello-guide','md',utf?'utf-8-bom':undefined)
 fallback.value=false
 }catch(err:any){
 if(err.message==='unrepresentable')fallback.value=true
 else tell('Не удалось скачать инструкцию',true)
 }
}
const sections=computed(()=>manual.value.split(/^## /m).slice(1).map(s=>({title:s.split('\n')[0],body:s.slice(s.indexOf('\n')).trim()})))
const prompt=computed(()=>('Проект Litavello — '+db.name+' ('+db.id+'). Домен публикаций '+db.domain+'. Рубрики — '+db.cats.join(', ')+'.\n\n'+manual.value))
</script>
<template><div class="stack desk">
<div class="panel stack"><div class="bar"><span class="portrait"><UIcon name="i-lucide-bot"/></span><h2>Litavello 0.11.0</h2></div>
<p>Внутренняя CMS для совместной работы над статьями. Редакция управляет контентом, согласованием и SEO, а сайт компании получает данные через API.</p>
<div class="note">Инструкция включает домен и названия рубрик проекта. Передавайте ее только доверенному агенту. Ключи в текст не добавляются.</div>
<div class="bar wrap"><UButton icon="i-lucide-copy" :disabled="!manual" @click="copy(prompt)">Скопировать инструкцию</UButton><UButton color="neutral" variant="outline" :disabled="!manual" @click="saveGuide()">Markdown</UButton><UButton color="neutral" variant="outline" @click="downloadSpec">OpenAPI</UButton><UButton variant="ghost" @click="go('Внутренний API')">Конструктор API</UButton></div>
<div class="note" v-if="fallback">В выбранной кодировке часть символов недоступна.<UButton variant="soft" @click="saveGuide(true)">Скачать в UTF-8 + BOM</UButton></div><p v-if="error">Не удалось скачать инструкцию</p></div>
<details v-for="(s,i) in sections" :key="i" class="panel" :open="i===0"><summary class="cursor-pointer font-bold">{{s.title}}</summary><div class="mt-4 whitespace-pre-wrap break-words">{{s.body}}</div></details>
</div></template>
