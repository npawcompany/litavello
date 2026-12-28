<script setup lang="ts">
const props=defineProps<{days:number,run:Function,verify:Function,demo:boolean}>()
const value=ref<number|string>(props.days)
const valid=computed(()=>typeof value.value==='number'&&Number.isInteger(value.value)&&value.value>=0&&value.value<=3650)
watch(()=>props.days,n=>value.value=n)
function apply(){
 if(!valid.value)return
 const days=value.value
 props.verify(days?'Удалять статьи и их версии из корзины через столько дней после переноса или изменения срока?':'Выключить автоматическую очистку корзины?',()=>props.run({op:'trashPolicy',days}))
}
</script>
<template>
<div class="panel stack narrow retention">
 <h2>Корзина публикаций</h2>
 <p>В архиве статьи хранятся бессрочно. В корзине срок отсчитывается с момента удаления или последнего изменения настройки, в зависимости от того, что произошло позже.</p>
 <UFormField label="Срок хранения в днях" help="От 1 до 3650. Укажите 0, чтобы отключить очистку.">
  <UInput v-model.number="value" type="number" min="0" max="3650" step="1"/>
 </UFormField>
 <p v-if="demo">В демо автоматическая очистка не запускается.</p>
 <UButton class="self-start" :disabled="!valid||value===days" @click="apply">Сохранить срок</UButton>
</div>
</template>
