<script setup>
import {providerNames} from '../shared/policy'
const props=defineProps(['store','demo','lang','submit'])
const t=(ru,en)=>props.lang==='ru'?ru:en
const username=ref(''),password=ref(''),project=ref(''),token=ref(false),busy=ref(false),show=ref(false)
const changing=ref(false),nextPassword=ref(''),confirmation=ref('')
const emit=defineEmits(['activation'])
const invited=ref(false),copied=ref(false),notice=ref(''),checking=ref(false)
const valid=computed(()=>nextPassword.value.length>=15&&nextPassword.value.length<=128&&!!nextPassword.value.trim()&&nextPassword.value!==password.value)
watch(changing,value=>{emit('activation',value);show.value=false})
watch(nextPassword,()=>copied.value=false)
function generate(){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
 const value=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>alphabet[n&63]).join('')
 nextPassword.value=confirmation.value=value
 notice.value=''
 copied.value=false
}
async function copyPassword(){
 try{await navigator.clipboard.writeText(nextPassword.value);copied.value=true}
 catch{show.value=true;notice.value=t('Выделите пароль и скопируйте вручную.','Select and copy the password manually.')}
}
function tryInvite(){
 username.value='editor@example.org'
 project.value='sample'
 password.value='demo'
 changing.value=true
}
function reset(){
 if(props.demo)username.value=project.value=''
 if(props.store.resume){location.reload();return}
 changing.value=invited.value=show.value=copied.value=false
 password.value=nextPassword.value=confirmation.value=notice.value=''
}
onMounted(async()=>{
 if(!props.store.local||props.demo||!location.hash.startsWith('#invite='))return
 const params=new URLSearchParams(location.hash.slice(1))
 history.replaceState(null,'',location.pathname+location.search)
 username.value=params.get('email')||''
 project.value=params.get('project')||''
 password.value=params.get('invite')||''
 changing.value=invited.value=checking.value=true
 try{
  if(!username.value.includes('@')||!project.value||!password.value){
   notice.value=t('Ссылка неполная. Откройте исходное приглашение.','Incomplete link. Open the original invitation.')
   return
  }
  const result=await props.submit({login:username.value,password:password.value,project:project.value,invitation:true})
  if(!result?.mustChangePassword)notice.value=t('Не удалось подтвердить приглашение.','Could not verify the invitation.')
 }finally{checking.value=false}
})
async function enter(){
 if(busy.value||checking.value||changing.value&&(!valid.value||nextPassword.value!==confirmation.value))return
 busy.value=true
 try{
  const result=await props.submit(props.demo&&changing.value?{login:'demo',password:'demo'}:{login:username.value,password:password.value,project:project.value,
   ...(changing.value?{newPassword:nextPassword.value,invitation:invited.value}:{})})
  if(result?.mustChangePassword)changing.value=true
 }finally{busy.value=false;if(!changing.value)password.value=''}
}
</script>
<template>
<div class="stack">
 <template v-if="demo">
  <p>{{t('Демо работает в этом браузере. Используйте только тестовые данные.','This demo runs in your browser. Use the sample credentials only.')}}</p>
  <UButton v-if="!changing" type="button" variant="link" class="self-start" @click="tryInvite">{{t('Посмотреть приглашение','Preview invitation')}}</UButton>
  <button v-if="!changing" type="button" class="hint"  @click="username='demo';password='demo'">{{t('Заполнить','Fill in')}} · demo / demo</button>
 </template>
 <UButton v-for="key in changing?[]:store.providers" :key="key" :href="'/auth/'+key" external color="neutral" variant="outline" block size="lg">{{t('Войти через','Continue with')}} {{providerNames[key]}}</UButton>
 <form v-if="store.local||demo||store.pat" class="stack" @submit.prevent="enter">
  <template v-if="changing">
   <div class="identity"><small>{{t('Проект','Project')}} · {{project}}</small><b>{{username}}</b></div>
   <p v-if="checking" role="status">{{t('Проверяем приглашение…','Checking invitation…')}}</p>
   <p v-else-if="notice" role="alert">{{notice}}</p>
   <template v-if="!checking&&(!notice||nextPassword)">
    <p v-if="demo">{{t('Нажмите «Сгенерировать» для примера. Пароль не сохраняется.','Select Generate password to try this flow. The sample password is never saved.')}}</p>
    <p v-else>{{t('Задайте личный пароль для входа по почте. Ссылка действует 24 часа и только до активации.','Set a password to sign in with your email. The link expires after 24 hours or on activation.')}}</p>
    <input type="hidden" name="username" autocomplete="username" :value="username">
    <UFormField :label="t('Новый пароль','New password')" required>
     <UInput v-model="nextPassword" name="newPassword" :readonly="demo" :type="show?'text':'password'" class="w-full" minlength="15" maxlength="128" autocomplete="new-password" required>
      <template #trailing><UButton type="button" color="neutral" variant="ghost" :aria-label="show?t('Скрыть пароли','Hide passwords'):t('Показать пароли','Show passwords')" :aria-pressed="show" icon="i-lucide-eye" @click="show=!show"/></template>
     </UInput>
    </UFormField>
    <div class="bar wrap">
     <UButton type="button" variant="soft" size="sm" icon="i-lucide-key-round" @click="generate">{{t('Сгенерировать','Generate password')}}</UButton>
     <UButton v-if="valid" type="button" color="neutral" variant="ghost" size="sm" icon="i-lucide-copy" @click="copyPassword">{{copied?t('Скопировано','Copied'):t('Копировать','Copy')}}</UButton>
    </div>
    <UFormField :label="t('Повторите пароль','Confirm password')" required>
     <UInput v-model="confirmation" name="confirmation" :readonly="demo" :type="show?'text':'password'" class="w-full" maxlength="128" autocomplete="new-password" required/>
    </UFormField>
    <div class="checks" role="status">
     <span :class="{ok:valid}">{{valid?'✓':'○'}} {{t('От 15 до 128 символов','15 to 128 characters')}}</span>
     <span :class="{ok:confirmation&&nextPassword===confirmation,bad:confirmation&&nextPassword!==confirmation}">{{confirmation&&nextPassword===confirmation?'✓':'○'}} {{confirmation&&nextPassword!==confirmation?t('Пароли различаются','Passwords differ'):t('Пароли совпадают','Passwords match')}}</span>
    </div>
    <UButton type="submit" block size="lg" :disabled="!valid||nextPassword!==confirmation" :loading="busy">{{t('Сохранить и войти','Save and sign in')}}</UButton>
   </template>
   <UButton type="button" block variant="link" :disabled="busy||checking" @click="reset">{{t('Вернуться ко входу','Back to sign in')}}</UButton>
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
<style scoped>
.identity{background:#fff5ee;border-radius:12px;padding:12px 16px;overflow-wrap:anywhere;display:grid;gap:3px}
.identity small{color:#9c3c12;font-weight:600}
.checks{font-size:13px;display:grid;gap:3px;color:#62646f}.ok{color:#097450}.bad{color:#ba2929}
.hint{border:1px dashed #edbca8;background:#fff7f2;color:#a9370c;padding:10px;border-radius:10px;cursor:pointer}p,.hint{font-size:14px}</style>
