<script setup lang="ts">
import {parseDate} from '@internationalized/date'
import {toLocal} from '../../shared/model'
const value=defineModel<string>()
const opened=ref(false), day=shallowRef<any>(), hours=ref('00'),minutes=ref('00')
const numbers=(n:number)=>Array.from({length:n},(_,i)=>String(i).padStart(2,'0'))
function begin(v:boolean){
 opened.value=v
 if(v){const s=value.value||toLocal(Date.now());day.value=parseDate(s.slice(0,10));hours.value=s.slice(11,13);minutes.value=s.slice(14,16)}
}
function apply(){if(day.value)value.value=day.value.toString()+'T'+hours.value+':'+minutes.value;opened.value=false}
</script>
<template><UPopover :open="opened" @update:open="begin"><UButton class="w-full justify-start" icon="i-lucide-calendar" color="neutral" variant="outline">{{value?new Date(value).toLocaleString('ru',{dateStyle:'medium',timeStyle:'short'}):'Сразу после публикации'}}</UButton>
<template #content><div class="p-3 stack"><UCalendar v-model="day" size="sm"/><div class="bar"><b>Время</b><div class="grow"/><USelect aria-label="Часы" v-model="hours" :items="numbers(24)"/>:<USelect aria-label="Минуты" v-model="minutes" :items="numbers(60)"/></div>
<div class="bar"><UButton color="neutral" variant="ghost" @click="value='';opened=false">Сбросить</UButton><div class="grow"/><UButton :disabled="!day" @click="apply">Готово</UButton></div></div></template></UPopover></template>
