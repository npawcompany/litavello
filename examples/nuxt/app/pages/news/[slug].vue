<script setup lang="ts">
import {useNewsSeo} from "../../../../../sdk/nuxt.mjs"
definePageMeta({key:r=>r.fullPath})
const slug=String(useRoute().params.slug)
if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))throw createError({statusCode:404})
const {data,error}=await useFetch<any>('/api/news/'+slug)
if(!data.value)throw createError({statusCode:error.value?.statusCode||404})
const p=data.value,s=p.seo
useNewsSeo(p,useRoute().query.card)
</script>
<template><article><h1>{{p.title}}</h1><img v-if="p.cover" :src="p.cover" :alt="p.alt"><div v-html="p.html"/></article></template>
