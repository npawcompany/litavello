<script setup lang="ts">
const props=defineProps<{total:number}>()
const current=defineModel<number>('current',{required:true})
const size=defineModel<number>('size',{required:true})
const pages=computed(()=>Math.max(1,Math.ceil(props.total/size.value)))
const windowStart=computed(()=>Math.max(1,Math.min(current.value-1,pages.value-2)))
const numbers=computed(()=>Array.from({length:Math.min(3,pages.value)},(_,i)=>windowStart.value+i))
function select(n:number){
 current.value=n
 document.querySelector('.posts-toolbar')?.scrollIntoView({block:'start'})
}
</script>
<template>
<nav class="post-pager bar wrap" aria-label="Страницы публикаций">
 <small aria-live="polite">{{(current-1)*size+1}}–{{Math.min(total,current*size)}} из {{total}}</small>
 <USelect v-model="size" :items="[10,20,50,100]" aria-label="На странице" size="sm" color="neutral"/>
 <div class="grow"/>
 <div class="bar" v-if="pages>1">
  <UButton icon="i-lucide-chevrons-left" color="neutral" variant="ghost" :disabled="current===1" aria-label="Первая страница" @click="select(1)"/>
  <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" :disabled="current===1" aria-label="Предыдущая страница" @click="select(current-1)"/>
  <UButton v-for="n in numbers" :key="n" :color="current===n?'primary':'neutral'" :variant="current===n?'soft':'ghost'" :aria-current="current===n?'page':undefined" @click="select(n)">{{n}}</UButton>
  <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" :disabled="current===pages" aria-label="Следующая страница" @click="select(current+1)"/>
  <UButton icon="i-lucide-chevrons-right" color="neutral" variant="ghost" :disabled="current===pages" aria-label="Последняя страница" @click="select(pages)"/>
 </div>
</nav>
</template>
<style scoped>
.post-pager{margin:18px 0;justify-content:space-between}.post-pager .bar{gap:3px;flex-wrap:wrap}.post-pager button{min-width:32px;justify-content:center}
@media(max-width:520px){.post-pager .bar{width:100%;justify-content:center}.post-pager .grow{display:none}}
</style>
