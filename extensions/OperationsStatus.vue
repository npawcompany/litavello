<script setup>
const props=defineProps(['project','lang','demo','db'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const status=ref(),busy=ref(false),error=ref('')
const backup=computed(()=>status.value?.backup)
async function refresh(action='status'){
  if(busy.value||props.demo)return
  busy.value=true
  error.value=''
  try{
    status.value=await $fetch('/api/operations',{method:'POST',headers:{'x-litavello':'console'},body:{action,id:props.project}})
  }catch(e){
    error.value=e.status===409?t('Копирование уже идёт. Обновите состояние позже.','A backup is in progress. Refresh in a moment.'):
      t('Операция не выполнена. Проверьте сеанс, хранилище и журнал сервера.','Operation failed. Check your session, storage and server logs.')
  }finally{busy.value=false}
}
onMounted(()=>refresh())
</script>
<template>
<section class="panel stack mb-5 operations">
  <div class="bar wrap"><h2>{{t('Резервные копии','Backups')}}</h2><div class="grow"/>
    <UButton v-if="!demo" :loading="busy" color="neutral" variant="ghost" icon="i-lucide-refresh-cw" @click="refresh()">{{t('Обновить','Refresh')}}</UButton>
  </div>
  <p v-if="demo">{{t('В демо данные хранятся в браузере. Архив проекта доступен на вкладке настроек. На сервере можно создавать копии по расписанию через Docker.','Demo data stays in your browser. Download the archive from Settings. Server deployments support scheduled backups through Docker.')}}</p>
  <template v-else-if="backup">
    <dl>
      <div><dt>{{t('Последняя копия','Last backup')}}</dt><dd>{{backup.latest?new Date(backup.latest).toLocaleString(lang):t('Копий пока нет','None yet')}}</dd></div>
      <div><dt>{{t('Расписание','Schedule')}}</dt><dd>{{backup.hours?backup.hours+t(' ч',' h'):t('Вручную','Manual')}}</dd></div>
      <div><dt>{{t('Сохранено','Retained')}}</dt><dd>{{backup.count}} / {{backup.keep}}</dd></div>
      <div><dt>{{t('Новые копии','New backups')}}</dt><dd>{{backup.encrypted?'AES-256-GCM':'gzip'}} · {{backup.offsite?'S3 + '+t('диск','disk'):t('диск','disk')}}</dd></div>
      <div><dt>{{t('Оповещения','Alerts')}}</dt><dd>{{backup.alerts?'Webhook':t('Отключены','Off')}}</dd></div>
    </dl>
    <p>{{status.database}} · {{status.cache?'Redis · '+status.cache+t(' с',' s'):t('Кеш API отключён','API cache off')}}</p>
    <p>{{t('Копии в томе Docker содержат статьи, файлы и настройки проекта. Учётные записи и ключи исключены.','The Docker volume stores articles, files and project settings. Accounts and keys are excluded.')}}</p>
    <p v-if="backup.failed&&!error" role="alert" class="text-error">{{t('Последняя попытка не удалась. Проверьте журнал сервера.','Last backup failed. Check server logs.')}}</p>
    <UButton class="self-start" icon="i-lucide-archive" variant="soft" :disabled="busy" @click="refresh('backup')">{{t('Создать копию','Back up now')}}</UButton>
  </template>
  <p v-if="error" role="alert" class="text-error">{{error}}</p>
  <details v-if="!demo&&db.accessEvents?.length">
    <summary class="cursor-pointer font-semibold">{{t('Журнал доступа к API','API access log')}} · {{db.accessEvents.length}}</summary>
    <div class="overflow-auto mt-3 max-h-72"><table class="w-full text-sm text-left">
      <thead><tr><th>{{t('Время','Time')}}</th><th>{{t('Ключ','Credential')}}</th><th>{{t('Операция','Operation')}}</th><th>HTTP</th></tr></thead>
      <tbody><tr v-for="(row,i) in db.accessEvents" :key="i">
        <td>{{new Date(Number(row.at)).toLocaleString(lang)}}</td>
        <td>{{db.keys.find(k=>k.id===row.credential)?.name||row.credential.slice(0,12)}}</td>
        <td>{{row.resource}}</td><td :class="row.status>=400?'text-error':'text-success'">{{row.status}}</td>
      </tr></tbody>
    </table></div>
  </details>
  <a class="text-primary self-start" href="https://github.com/npawcompany/litavello/releases" target="_blank" rel="noopener noreferrer">{{t('Версии и обновления','Releases and updates')}} <UIcon name="i-lucide-arrow-up-right"/></a>
</section>
</template>
<style scoped>
.operations dl{display:flex;flex-wrap:wrap;gap:1.25rem 2.5rem}
.operations dt,.operations p{font-size:.875rem;line-height:1.55}
.operations dt{color:var(--ui-text-muted)}
.operations dd{font-weight:600;font-variant-numeric:tabular-nums}
</style>
