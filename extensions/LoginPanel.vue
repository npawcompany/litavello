<script setup>
import {providerNames} from '../shared/policy'
const props=defineProps(['store','demo','lang','submit'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const username=ref(''),password=ref(''),project=ref(''),token=ref(false),busy=ref(false),show=ref(false)
const changing=ref(false),nextPassword=ref(''),confirmation=ref('')
onMounted(()=>{
 if(!props.store.local||props.demo||!location.hash.startsWith('#invite='))return
 const params=new URLSearchParams(location.hash.slice(1))
 history.replaceState(null,'',location.pathname+location.search)
 username.value=params.get('email')||''
 project.value=params.get('project')||''
 password.value=params.get('invite')||''
 changing.value=true
})
async function enter(){
 if(busy.value)return
 busy.value=true
 try{
  const result=await props.submit({login:username.value,password:password.value,project:project.value,
   ...(changing.value?{newPassword:nextPassword.value}:{})})
  if(result?.mustChangePassword)changing.value=true
 }finally{busy.value=false;if(!changing.value)password.value=''}
}
</script>
<template>
<div class="stack">
 <template v-if="demo">
  <p>{{t('Демо работает в этом браузере. Используйте только тестовые данные.','This demo runs in your browser. Use the sample credentials only.')}}</p>
  <button type="button" class="hint" @click="username='demo';password='demo'">{{t('Заполнить','Fill in')}} · demo / demo</button>
 </template>
 <UButton v-for="key in store.providers" :key="key" :href="'/auth/'+key" external color="neutral" variant="outline" block size="lg">{{t('Войти через','Continue with')}} {{providerNames[key]}}</UButton>
 <form v-if="store.local||demo||store.pat" class="stack" @submit.prevent="enter">
  <template v-if="changing">
   <p>{{username}} · {{project}}</p>
   <UFormField :label="t('Новый пароль, от 15 символов','New password, at least 15 characters')" required><UInput v-model="nextPassword" name="newPassword" type="password" class="w-full" minlength="15" maxlength="128" autocomplete="new-password" required/></UFormField>
   <UFormField :label="t('Повторите пароль','Confirm password')" required><UInput v-model="confirmation" name="confirmation" type="password" class="w-full" autocomplete="new-password" required/></UFormField>
   <UButton type="submit" block :disabled="!nextPassword||nextPassword!==confirmation" :loading="busy">{{t('Сохранить и войти','Save and sign in')}}</UButton>
   <UButton type="button" block variant="link" @click="changing=false;password='';nextPassword='';confirmation=''">{{t('Вернуться ко входу','Back to sign in')}}</UButton>
  </template>
  <template v-else>
  <UFormField v-if="!token" :label="t('Логин или почта','Username or email')" required><UInput class="w-full" v-model.trim="username" required name="username" autocomplete="username" icon="i-lucide-user" size="lg"/></UFormField>
  <UFormField v-else :label="t('Код проекта','Project ID')" required><UInput class="w-full" v-model.trim="project" required/></UFormField>
  <UFormField v-if="!token&&username.includes('@')" :label="t('Код проекта, если их несколько','Project ID if you have several')"><UInput class="w-full" name="project" v-model.trim="project"/></UFormField>
  <UFormField :label="token?t('Личный токен','Personal token'):t('Пароль','Password')" required>
   <UInput class="w-full" v-model="password" :type="show?'text':'password'" required autocomplete="current-password" name="password" icon="i-lucide-lock-keyhole" size="lg">
    <template #trailing><UButton type="button" color="neutral" variant="ghost" :aria-label="t('Показать пароль','Show password')" :aria-pressed="show" icon="i-lucide-eye" @click="show=!show"/></template>
   </UInput>
  </UFormField>
  <UButton type="submit" block size="lg" :loading="busy">{{t('Войти','Sign in')}}</UButton>
  <UButton v-if="store.pat" type="button" block variant="link" @click="token=!token;password=''">{{token?t('Войти по паролю','Use password'):t('Войти по токену','Use personal token')}}</UButton>
  </template>
 </form>
</div>
</template>
<style scoped>.hint{border:1px dashed #edbca8;background:#fff7f2;color:#a9370c;padding:10px;border-radius:10px;cursor:pointer}p,.hint{font-size:14px}</style>
