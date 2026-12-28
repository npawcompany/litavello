<script setup lang="ts">
import {uses} from '../../shared/content'
const {limit,db,demo,run,copy,upload,can}=defineProps(['limit','db','demo','run','copy','upload','can'])
const q=ref(''),dir=ref('Все папки'),item=ref<any>(),size=ref('original'),format=ref('original'),stamp=ref(false),inside=ref(false)
const all=computed(()=>db.media.map((url:string,i:number)=>db.files.find((x:any)=>x.url===url)||{url,name:'Фото '+(i+1),folder:'',alt:'',credit:''}))
const folders=computed(()=>['Все папки',...new Set(all.value.map((f:any)=>f.folder).filter(Boolean))])
const rows=computed(()=>all.value.filter((x:any)=>(dir.value==='Все папки'||x.folder===dir.value)&&[x.name,x.alt,x.credit,x.folder].join(' ').toLowerCase().includes(q.value.toLowerCase())))
const path=computed(()=>item.value?.url+(!demo&&(size.value!=='original'||format.value!=='original')?'?size='+size.value+'&format='+(format.value==='original'?'webp':format.value)+'&fit='+(inside.value?'inside':'cover')+'&watermark='+stamp.value:''))
function open(f:any){item.value={...f};size.value=format.value='original';stamp.value=inside.value=false}
function copyPath(){copy(new URL(path.value,location.href).href)}
</script>
<template>
<div class="stack">
<div class="bar wrap"><UInput v-model="q" icon="i-lucide-search" placeholder="Поиск по имени, автору и ALT" class="grow"/><USelect v-model="dir" :items="folders"/><small>{{rows.length}} файлов</small></div>
<div v-if="can('media')" class="drop" @dragover.prevent @drop.prevent="upload($event.dataTransfer.files)">Перетащите изображения сюда · PNG, JPEG или WebP · до {{limit}} MB</div>
<div class="photos"><button v-for="f in rows" :key="f.url" @click="open(f)"><img :src="!demo&&f.id?f.url+'?size=card':f.url" :alt="f.alt"><small>{{f.folder||'Без папки'}} · {{f.storage||'Демо'}} {{f.width?f.width+' × '+f.height:''}}</small>{{f.name}}</button></div>
<UModal :open="!!item" title="Карточка изображения" @update:open="v=>{if(!v)item=null}"><template #body>
<div v-if="item" class="stack"><img class="max-h-56 object-contain rounded-lg" :src="path" :alt="item.alt">
<p v-if="demo">В демо показан оригинал. Сервер создает варианты по запросу.</p>
<div class="fields"><UFormField label="Имя"><UInput v-model="item.name"/></UFormField><UFormField label="Папка"><UInput v-model="item.folder" placeholder="Новости / Москва"/></UFormField><UFormField label="ALT"><UInput v-model="item.alt"/></UFormField><UFormField label="Автор и права"><UInput v-model="item.credit"/></UFormField></div>
<div class="bar wrap"><USelect v-model="size" :disabled="demo" :items="[{value:'original',label:'Оригинал'},{value:'thumb',label:'150 × 150'},{value:'card',label:'600 × 400'},{value:'article',label:'1200 × 800'},{value:'og',label:'1200 × 630'}]"/><USelect v-model="format" :disabled="demo" :items="['original','webp','avif']"/></div>
<template v-if="size!=='original'"><UCheckbox v-model="inside" label="Вписать без обрезки"/><UCheckbox v-if="size!=='thumb'&&!inside" v-model="stamp" label="Водяной знак с доменом"/></template>
<p>Используется в материалах · {{db.posts.filter((p:any)=>uses(p,item.url)||p.published&&uses(p.published,item.url)).map((p:any)=>p.title).join(', ')||'нет'}}</p>
<div class="bar wrap"><UButton v-if="can('media')&&item.id" @click="async()=>{if(await run({op:'asset',id:item.id,value:item}))item=null}">Сохранить</UButton><UButton variant="outline" @click="copyPath">Скопировать адрес</UButton><UButton :href="path" external download variant="ghost">Скачать</UButton></div></div></template></UModal>
</div></template>
<style scoped>.drop{border:1px dashed #d2c3bc;color:#806b5f;background:#fffaf6;text-align:center;padding:23px;border-radius:14px}</style>
