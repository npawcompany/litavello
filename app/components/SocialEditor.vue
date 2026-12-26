<script setup lang="ts">
import {cards} from '../../shared/channels'
const props=defineProps(['post','db'])
const network=ref('og')
const active=computed(()=>cards(props.db,props.post)[network.value as 'vk'])
const image=computed(()=>props.post.social[network.value]?.image||props.post.social.og?.image||props.post.img)
function update(k:string,v:any){(props.post.social[network.value]??={})[k]=v}
function set(id:string,k:string,v:any){(props.post.profiles[id]??={})[k]=v}
</script>
<template>
<div class="panel stack">
<h2>Карточки для соцсетей</h2>
<USelect v-model="network" aria-label="Социальная сеть" :items="[{label:'Open Graph · общая',value:'og'},{label:'ВКонтакте',value:'vk'},{label:'Telegram',value:'telegram'},{label:'X / Twitter',value:'twitter'}]"/>
<div class="previewcard"><img v-if="image" :src="image" :alt="active.alt"><div><small>{{db.domain}}</small><b>{{active.title||'Заголовок статьи'}}</b><p>{{active.description}}</p></div></div>
<UFormField v-for="(label,k) in {title:'Заголовок',description:'Описание',image:'Адрес изображения',alt:'Описание изображения'}" :key="k" :label="label">
<UTextarea v-if="k==='description'" :rows="3" :maxlength="500" :model-value="post.social[network]?.[k]||''" @update:model-value="v=>update(k,v)"/>
<UInput v-else :maxlength="k==='title'?200:undefined" :model-value="post.social[network]?.[k]||''" @update:model-value="v=>update(k,v)"/></UFormField>
<div class="bar wrap"><button v-for="(url,i) of db.media.slice(0,8)" :key="url" @click="update('image',url)" :aria-label="'Изображение '+(i+1)"><img style="width:44px;height:36px;object-fit:cover;border-radius:6px" :src="url"></button></div>
<small>Пустые поля наследуют общую карточку и SEO. Вид превью зависит от площадки.</small>
</div>
<details v-for="t of db.profiles" :key="t.id" class="panel"><summary class="cursor-pointer font-bold">{{t.name}}</summary><div class="stack mt-4"><UFormField v-for="f in t.fields" :key="f.key" :label="f.label"><UTextarea :rows="3" :maxlength="4000" :model-value="post.profiles[t.id]?.[f.key]||''" @update:model-value="v=>set(t.id,f.key,v)"/></UFormField></div></details>
</template>
<style scoped>.previewcard{border:var(--edge);border-radius:12px;overflow:hidden;overflow-wrap:anywhere}.previewcard img{aspect-ratio:1.91;width:100%;object-fit:cover}.previewcard div{padding:12px}.previewcard p{font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}</style>
