<script setup>
const props=defineProps(['db','trash','lang','run','busy'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const target=ref(null),typed=ref('')
function begin(item,restore){
 typed.value=''
 target.value={item,restore}
}
async function confirm(){
 const {item,restore}=target.value
 if(typed.value!==item.id||props.busy)return
 if(await props.run(item,restore,typed.value))target.value=null
}
</script>
<template>
<div v-if="db||trash?.length" class="panel narrow stack mt-5 bin">
 <h2>{{t('Корзина проектов','Project trash')}}</h2>
 <template v-if="db">
  <p>{{t('Удаление закроет доступ через API и приостановит доставку. Статьи и медиа останутся в корзине. Перед удалением можно скачать архив.','Removal stops API access and pauses delivery. Stories and media stay in the trash. You can download an archive first.')}}</p>
  <UButton color="error" variant="outline" class="self-start" icon="i-lucide-trash-2" @click="begin(db,false)">{{t('Удалить проект','Delete project')}}</UButton>
 </template>
 <div v-for="p in trash" :key="p.id" class="line wrap">
  <div><b>{{p.name}}</b><small>{{p.id}} · {{new Date(p.trashedAt).toLocaleDateString(lang)}}</small></div>
  <UButton class="ml-auto" variant="soft" @click="begin(p,true)">{{t('Восстановить','Restore')}}</UButton>
 </div>
 <UModal :open="!!target" @update:open="v=>{if(!v&&!busy)target=null}" :title="target?.restore?t('Восстановить проект','Restore project'):t('Переместить в корзину','Move to trash')">
  <template #body>
   <form v-if="target" class="stack" @submit.prevent="confirm">
    <b>{{target.item.name}} · {{target.item.domain}}</b>
    <p>{{target.restore?t('Доступ по прежним ключам возобновится. Очередь останется на паузе.','Existing credentials will work again. The queue will remain paused.'):t('Проект исчезнет из списка у всех участников. Восстановить его сможет только владелец.','All members will lose access. Only the instance owner can restore it.')}}</p>
    <UFormField :label="t('Введите код проекта','Type the project ID')+' · '+target.item.id">
     <UInput v-model="typed" class="w-full" autocomplete="off" required/>
    </UFormField>
    <div class="bar wrap"><UButton type="button" color="neutral" variant="outline" :disabled="busy" @click="target=null">{{t('Отмена','Cancel')}}</UButton>
    <UButton type="submit" :color="target.restore?'primary':'error'" :disabled="typed!==target.item.id" :loading="busy">{{target.restore?t('Подтвердить восстановление','Confirm restore'):t('В корзину','Move project to trash')}}</UButton></div>
   </form>
  </template>
 </UModal>
</div>
</template>
<style scoped>.bin{font-size:14px;overflow-wrap:anywhere}.bin p{color:#68655f;line-height:1.6}.bin small{display:block}</style>
