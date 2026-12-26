<script setup>
import {articleContent,articleFields} from '../shared/article.mjs'
import {mapRefs} from '../shared/content'
const props=defineProps(['story','db','lang','copy'])
const json=ref(false)
const ru=computed(()=>props.lang==='ru')
const fragment=computed(()=>{
  const {story,db}=props
  const rewrite=s=>s.replaceAll('/api/v1/'+db.id+'/media/','/api/litavello-media/')
  const {blocks,fields}=mapRefs(story,rewrite)
  try {
    const data={title:story.title,content:articleContent({blocks,html:rewrite(story.body||'')})}
    if(Object.keys(fields).length)data.fields=articleFields(fields,db.types.find(t=>t.id===story.type)?.fields)
    return {text:JSON.stringify(data,null,2),size:new TextEncoder().encode(JSON.stringify(data)).length}
  }catch(err){return {error:err.message}}
})
</script>
<template>
<div>
  <div class="bar wrap mb-4">
    <UButton :variant="json?'ghost':'soft'" @click="json=false">{{ru?'Статья':'Article'}}</UButton>
    <UButton :variant="json?'soft':'ghost'" @click="json=true">JSON</UButton>
    <template v-if="json && fragment.text">
      <small>{{ru?'Фрагмент':'Excerpt'}} · {{(fragment.size/1024).toFixed(1)}} KiB</small>
      <UButton class="ml-auto" variant="outline" icon="i-lucide-copy" @click="copy(fragment.text)">{{ru?'Копировать':'Copy'}}</UButton>
    </template>
  </div>
  <pre v-if="json">{{fragment.error||fragment.text}}</pre>
  <slot v-else/>
</div>
</template>
<style scoped>
pre{background:#242321;color:#fff8ec;white-space:pre-wrap;overflow-wrap:anywhere;max-height:58vh;overflow:auto;padding:18px;border-radius:12px;font:13px/1.6 monospace}
</style>
