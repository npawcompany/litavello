<script setup lang="ts">
const route=useRoute()
const page=computed(()=>Math.max(1,Number(route.query.page)||1))
const {data,error}=await useFetch<any>('/api/news',{query:{page}})
if(error.value)throw createError({statusCode:502})
useSeoMeta({title:'Новости'})
</script>
<template><main><h1>Новости</h1>
<article v-for="p of data?.items" :key="p.id">
<h2><NuxtLink :to="'/news/'+p.slug">{{p.title}}</NuxtLink></h2>
<p>{{p.seo.description}}</p></article>
<NuxtLink v-if="page>1" :to="'/news?page='+(page-1)">Назад</NuxtLink>
<NuxtLink v-if="data?.total>page*10" :to="'/news?page='+(page+1)">Далее</NuxtLink>
</main></template>
