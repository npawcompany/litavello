<script setup lang="ts">
const props=defineProps<{total:number}>()
const current=defineModel<number>('current',{required:true})
const size=defineModel<number>('size',{required:true})
const pages=computed(()=>Math.max(1,Math.ceil(props.total/size.value)))
const pager=useTemplateRef<HTMLElement>('pager')
const compact=ref(false)
let observer:ResizeObserver
onMounted(()=>{
 observer=new ResizeObserver(([entry])=>{compact.value=entry.contentRect.width<=400})
 observer.observe(pager.value!)
})
onUnmounted(()=>observer?.disconnect())

// Show both ends and mark every skipped range, including on small screens.
const slots=computed(()=>{
 const end=pages.value,n=current.value,limit=compact.value?5:7
 const run=(start:number,length:number)=>Array.from({length},(_,i)=>start+i)
 if(end<=limit)return run(1,end)
 if(n<=limit-3)return [...run(1,limit-2),null,end]
 if(n>=end-limit+4)return [1,null,...run(end-limit+3,limit-2)]
 const middle=limit-4
 return [1,null,...run(n-Math.floor(middle/2),middle),null,end]
})
function scrollToList(){
 document.querySelector('.posts-toolbar')?.scrollIntoView({block:'start'})
}
function select(n:number){
 if(n===current.value||n<1||n>pages.value)return
 current.value=n
 scrollToList()
}
function pageLabel(n:number){
 if(pages.value>1&&n===1)return 'Первая страница'
 if(pages.value>1&&n===pages.value)return 'Последняя страница'
 return 'Страница'+' '+n
}
</script>
<template>
<nav ref="pager" class="post-pager" aria-label="Страницы публикаций">
 <div class="pager-tools">
  <span class="range" aria-live="polite" aria-atomic="true">
   <b>{{ (current-1)*size+1 }}–{{ Math.min(total,current*size) }}</b> из <b>{{ total }}</b>
  </span>
  <div class="per-page">
   <span>На странице</span>
   <USelect v-model="size" @update:model-value="scrollToList" class="size-picker" :items="[10,20,50,100]" aria-label="На странице"
     color="neutral" trailing-icon="i-lucide-chevron-down" :content="{align:'end',side:'top'}"/>
  </div>
 </div>
 <div class="pager-pages">
  <button type="button" class="step" :disabled="current<=1" aria-label="Предыдущая страница" @click="select(current-1)">
   <UIcon name="i-lucide-chevron-left" aria-hidden="true"/>
  </button>
  <template v-for="(n,i) in slots" :key="n??'gap-'+i">
   <span v-if="n===null" class="gap" aria-hidden="true"><UIcon name="i-lucide-ellipsis"/></span>
   <button v-else type="button" :aria-current="current===n?'page':undefined" :aria-label="pageLabel(n)"
     @click="select(n)">{{ n }}</button>
  </template>
  <button type="button" class="step" :disabled="current>=pages" aria-label="Следующая страница" @click="select(current+1)">
   <UIcon name="i-lucide-chevron-right" aria-hidden="true"/>
  </button>
 </div>
</nav>
</template>
<style scoped>
.post-pager,.pager-tools,.per-page,.pager-pages,.pager-pages button,.gap{display:flex;align-items:center}
.post-pager{
 container:pagination / inline-size;justify-content:space-between;flex-wrap:wrap;gap:12px;
 padding-top:16px;color:#60616a;font-size:13px;font-weight:550;font-variant-numeric:tabular-nums
}
.pager-tools{gap:20px;flex-wrap:wrap}
.range{white-space:nowrap}
.range b{color:var(--ink);font-weight:700}
.per-page{gap:10px;white-space:nowrap}
.per-page::before{content:"";height:18px;width:1px;background:var(--ui-border);margin-right:10px}
.per-page :deep(.size-picker){width:76px;height:36px;flex:none;border-radius:9px;padding-inline-start:12px;font-size:13px;font-weight:650;background:white}
.pager-pages{gap:4px;justify-content:center}
.pager-pages button,.gap{
 justify-content:center;min-width:36px;height:36px;border-radius:9px;
 font-weight:650;color:#44454e;padding-inline:6px
}
.pager-pages button:hover:enabled{color:#ac350b;background:#fff0e8}
.pager-pages button[aria-current]{background:#cf3d0d;color:white;box-shadow:0 1px 3px #b9371130}
.pager-pages .step{background:white;border:var(--edge);box-shadow:0 1px 2px #19192108}
.step:disabled{background:#f6f6f5;color:#aeafb4;box-shadow:none}
.step span,.gap span{font-size:18px}
.gap{min-width:20px;padding:0;color:var(--sub)}
@container pagination (max-width:700px){
 .pager-tools{width:100%;justify-content:space-between;gap:8px}
 .per-page::before{display:none}
 .pager-pages{width:100%}
 .pager-pages button,.per-page :deep(.size-picker){height:40px}
 .pager-pages button{min-width:40px}
}
@container pagination (max-width:400px){
 .pager-tools{font-size:12px}
 .per-page{gap:6px}
 .pager-pages{gap:3px}
 .pager-pages button{min-width:36px;padding-inline:4px}
 .gap{min-width:14px;padding:0}
 .pager-pages{max-width:100%}
 .pager-pages button:not(.step){min-width:0;width:40px;flex-shrink:1}
}
</style>
