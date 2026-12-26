<script setup lang="ts">
import {formats,preferences,downloadFile} from '~~/codec/files.js'
const pref=ref(preferences()),saved=ref(false),error=ref(false)
const choices=Object.entries(formats).map(([value,label])=>({label,value}))
function change(key:string,value:string){
 const next={...pref.value,[key]:value}
 try{
  localStorage.setItem('lita:encoding',JSON.stringify(next))
  pref.value=next
  saved.value=true
  error.value=false
 }catch{error.value=true}
}
function test(){
 const title='Litavello · Привет · Hello · Բարև · € · 😀'
 downloadFile({format:'litavello.content/1',categories:['Test'],media:[],posts:[{title,slug:'litavello-encoding-test',cat:'Test',state:2,when:new Date().toISOString(),body:'<p>'+title+'</p>',img:''}]},'litavello-test')
}
</script>
<template>
<div class="panel stack narrow" style="margin-bottom:18px">
 <div class="bar wrap"><UIcon name="i-lucide-file-text" class="size-5"/><h2>Кодировка файлов</h2><div class="grow"/><span v-if="saved&&!error" class="stage" role="status">Сохранено</span></div>
 <div class="fields">
 <UFormField label="Скачивание"><USelect aria-label="Скачивание" :model-value="pref.out" :items="choices" @update:model-value="v=>change('out',v)"/></UFormField>
 <UFormField label="Чтение JSON"><USelect aria-label="Чтение JSON" :model-value="pref.input" :items="[{value:'auto',label:'Автоопределение'},...choices]" @update:model-value="v=>change('input',v)"/></UFormField>
 </div>
 <p v-if="error" class="text-error" role="alert">Не удалось сохранить выбор в браузере.</p>
 <p v-if="pref.out==='utf-8'">Для сайтов, API и программ используйте UTF-8. Если в Windows вместо букв видны непонятные символы, выберите UTF-8 + BOM.</p>
 <p v-else-if="pref.out==='utf-8-bom'">Маркер в начале файла помогает Windows распознать текст. Для строгих обработчиков JSON выберите UTF-8 без маркера.</p>
 <p v-else-if="pref.out.startsWith('utf-16')">В файл добавляется маркер порядка байтов. Убедитесь, что программа поддерживает UTF-16.</p>
 <p v-else>В JSON недоступные символы сохраняются через Unicode. Для Markdown при необходимости будет предложен UTF-8.</p>
 <small>Выбор сохраняется автоматически для этого браузера. Данные проекта и изображения не меняются.</small>
 <div class="bar wrap"><UButton variant="soft" icon="i-lucide-download" @click="test">Скачать пример JSON</UButton><UButton variant="ghost" color="neutral" @click="change('out','utf-8');change('input','auto')">Сбросить</UButton></div>
</div>
</template>
