<script setup lang="ts">
const packs=import.meta.glob('../i18n/packs/*.json',{eager:true,import:'default'}) as Record<string,any>
const views=import.meta.glob('../.languages/*/app/Newsroom.vue')
const choices=[{value:'en',label:'English'},{value:'ru',label:'Русский'},...Object.entries(packs).map(([file,v])=>({value:file.split('/').pop()!.split('.')[0],label:v.name}))]
const config=useRuntimeConfig().public
const enabled=choices.filter(x=>String(config.languages).split(',').includes(x.value)||config.languages==='*'||x.value==='en')
const requested=import.meta.client?(new URLSearchParams(location.search).get('lang')||localStorage.getItem('lita:language')||config.defaultLanguage):'en'
const lang=enabled.some(x=>x.value===requested)?requested:'en'
if(import.meta.client)localStorage.setItem('lita:language',lang)
const strings=packs['../i18n/packs/'+lang+'.json']?.messages||{}
provide('localization',{lang,enabled,translate:(s:string)=>Object.hasOwn(strings,s)?strings[s]:s})
const Newsroom=defineAsyncComponent((lang==='ru'?()=>import('./Newsroom.vue'):views['../.languages/'+lang+'/app/Newsroom.vue']) as any)
useHead({htmlAttrs:{lang},title:lang==='ru'?'Litavello · Редакция':'Litavello · Newsroom'})
</script>
<template><Newsroom/></template>
