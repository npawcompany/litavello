<script setup lang="ts">
import {eligible,portrait,personalScopes,personalLimit} from '../../shared/people'
import {permissions,roleNames,defaults,roleTitle,providerNames,events,grants,allowed,listPosts} from '../../shared/policy'

const {db,store,demo,page,run,request,tell,copy,verify,go,downloadSpec,exportAll,importFile}=defineProps(['downloadSpec','exportAll','importFile','db','store','demo','page','run','request','tell','copy','verify','go'])
const can=(k:string)=>allowed(db,db.role,k)
const choices=(o:any)=>Object.entries(o).map(([value,label])=>({value,label}))
const roles=computed(()=>[...choices(roleNames),...db.roles.map((r:any)=>({value:r.id,label:r.name}))])
const op:any=({'Пользователи':'account','Сервисы':'service','Роли':'role','Вебхуки':'rule'} as any)[page]
const rows=computed(()=>({account:db.members,service:db.services,role:db.roles,rule:db.hooks} as any)[op])
const form=ref<any>(),rotate=ref(false),owner=ref(op==='service'?undefined:db.actor),tokenName=ref(''),days=ref(db.tokenPolicy?.days||90),forever=ref(false),duration=ref(90),period=ref("days")
const tokenScopes=ref<string[]>([]),networks=ref<string[]>([]),quota=ref(0),clientOnly=ref(false)
const scopeOptions=['posts:read','posts:write','posts:publish','posts:delete','drafts:read','categories:read','media:read','media:write','seo:read','rss:read','profiles:read','types:read','versions:read','workflow:write','me:read','audit:read','usage:read','queue:read','queue:write','export:read','import:write','users:read','users:write','roles:read','roles:write','services:read','services:write','webhooks:read','webhooks:write','analytics:read','analytics:write']
const personal=computed(()=>page==='Мой профиль'||op==='account'&&owner.value===db.actor)
const rights=computed(()=>permissions(db,db.role))
const available=computed(()=>personal.value?personalScopes(rights.value):scopeOptions)
const activeKeys=computed(()=>db.keys.filter((k:any)=>k.owner===db.actor&&k.scopes&&(!k.expires||k.expires>Date.now())).length)
const tokenInvalid=computed(()=>personal.value&&(!tokenScopes.value.length||activeKeys.value>=personalLimit.keys||!days.value||days.value>personalLimit.days||!quota.value||quota.value>personalLimit.requests))
watch(personal,limited=>{
 forever.value=false
 days.value=limited?Math.min(db.tokenPolicy?.days||30,personalLimit.days):db.tokenPolicy?.days||90
 quota.value=limited?personalLimit.requests:0
 tokenScopes.value=limited?[available.value.includes('posts:read')?'posts:read':'me:read']:[]
},{immediate:true})
watch(()=>form.value?.role,(role,old)=>{
 if(form.value&&op==='account'&&role&&old&&role!==old)form.value.denied=[]
})
function issueToken(){
 if(tokenInvalid.value)return
 const scopes=new Set(tokenScopes.value)
 if(personal.value&&scopes.has('posts:write'))scopes.add('drafts:read')
 return run({op:'issue',personal:personal.value,owner:owner.value,days:forever.value?null:days.value,name:tokenName.value,
   scopes:scopes.size?[...scopes]:undefined,networks:networks.value,
   rateLimit:quota.value?{requests:quota.value,window:60}:undefined,clientOnly:clientOnly.value})
}
const self=ref({avatar:portrait(db),...db.actor==='root'?db.owner:db.members.find((m:any)=>m.id===db.actor)})
const defaultProvider=store.local&&!demo?'email':'token'
const search=ref(''),add=ref(false),person=ref<any>({provider:defaultProvider,role:'author',active:true})
const filtered=computed(()=>rows.value?.filter((x:any)=>[x.name,x.email,x.sub,x.department,roleTitle(db,x.role)].join(' ').toLowerCase().includes(search.value.toLowerCase())))
async function addPerson(){
 if(await run({op:'account',value:person.value},'Аккаунт добавлен')){add.value=false;person.value={provider:defaultProvider,role:'author',active:true}}
}
const availableProviders=Object.fromEntries(Object.entries(providerNames).filter(([id])=>store.providers?.includes(id)&&db.providers?.includes(id)))
const methods=choices({...(store.local&&!demo?{email:'Почта и пароль'}:{}),token:'Личный токен',...availableProviders})
const currentPassword=ref(''),newPassword=ref(''),repeatPassword=ref(''),savingPassword=ref(false)
async function updatePassword(){
 if(savingPassword.value)return
 savingPassword.value=true
 try{
  await request({op:'changePassword',project:db.id,rev:db.rev,currentPassword:currentPassword.value,newPassword:newPassword.value})
  location.reload()
 }catch{tell('Не удалось изменить пароль. Проверьте текущий пароль и обновите страницу.',true)}
 finally{savingPassword.value=false}
}
const ownerNames=computed(()=>Object.fromEntries([...db.members,...db.services].map(m=>[m.id,m.name]).concat([['root','Администратор'],['legacy','Ключ 0.2']])))
function open(row?:any){
 rotate.value=false;period.value=row?"keep":"days";duration.value=90
 form.value=row?JSON.parse(JSON.stringify(row)):{name:'',sub:'',role:op==='service'?'reader':'author',provider:op==='account'?defaultProvider:'token',active:true,rights:['read'],events:['post.published','post.updated','post.unpublished'],url:demo?'https://example.org/api/news':store.hooks?.[0]||'',tries:4,delay:10,timeout:5,index:'any',cat:'',tag:'',prefix:''}
 if(op==='account')form.value.denied??=[]
 window.scrollTo({top:0,behavior:'smooth'})
}
async function submit(){
 if(await run({op,id:form.value.id,value:op==="service"?{...form.value,days:period.value==="keep"?undefined:period.value==="never"?null:duration.value}:form.value,rotate:rotate.value}))form.value=null
}
const q=ref<any>({limit:10}),result=ref('')
const apiVersion=ref('v2')
const api=computed(()=>'/api/'+apiVersion.value+'/'+db.id+(apiVersion.value==='v1'?'':q.value.status&&q.value.status!=='published'?'/manage':'/content')+'/posts?'+new URLSearchParams(params()).toString())
function params(){return Object.fromEntries(Object.entries(q.value).filter(([,v])=>v!==''&&v!=null))}
function preview(){try{result.value=JSON.stringify(listPosts(db,params(),db.role),null,2)}catch{tell('Проверьте значения фильтров и доступ к черновикам',true)}}
const fmt=(v:any)=>new Date(v).toLocaleString('ru',{dateStyle:'short',timeStyle:'short'})
</script>
<template>
<div class="stack desk">
<div v-if="op" class="panel stack">
<div class="bar wrap"><h2>{{({account:'Команда проекта',service:'Сервисные аккаунты',role:'Свои роли',rule:'Правила доставки'})[op]}}</h2><div class="grow"/><UButton v-if="!form" icon="i-lucide-plus" @click="open()">Добавить</UButton></div>
<p v-if="op==='account'&&store.local&&!demo">Укажите рабочую почту и роль. Сотрудник получит доступ к проекту, когда задаст пароль по одноразовой ссылке.</p>
<p v-else>{{({account:'Для входа по токену задайте уникальный логин и выпустите личный токен ниже. Для SSO укажите ID у провайдера.',service:'Создайте отдельный аккаунт для каждой интеграции. Для сайта выберите роль «Лента сайта».',role:'Права действуют только в этом проекте. Управление ролями остается у администратора.',rule:'Подписанные POST-запросы. Все заданные условия должны совпасть. Для каждого адреса создайте отдельное правило.'})[op]}}</p>
<form v-if="form" class="stack insetbox" @submit.prevent="submit">
<div class="fields">
<UFormField label="Название или имя"><UInput v-model="form.name" required/></UFormField>
<template v-if="op==='service'"><UFormField label="Срок сервисного аккаунта"><USelect v-model="period" :items="choices(form.id?{keep:'Оставить текущий',days:'Срок в днях',never:'Без срока'}:{days:'Срок в днях',never:'Без срока'})"/></UFormField><UFormField v-if="period==='days'" label="Дней с момента сохранения"><UInputNumber v-model="duration" :min="1" :max="3650"/></UFormField></template>
<template v-if="op==='account'||op==='service'">
<UFormField label="Роль"><USelect v-model="form.role" :items="roles.filter(r=>op==='account'||r.value!=='admin')"/></UFormField>
<template v-if="op==='account'">
<div class="col-span-full stack" v-if="!form.federated">
 <b>Права сотрудника</b>
 <small>Можно ограничить права роли только для этого сотрудника. Изменение прав отзывает ключи доступа.</small>
 <div class="fields"><UCheckbox v-for="k in permissions(db,form.role)" :key="k" :label="grants[k]"
 :disabled="db.role!=='admin'||form.role==='admin'||form.id===db.actor||k==='read'||!eligible(k,permissions(db,form.role),form.denied)"
 :model-value="!form.denied.includes(k)&&eligible(k,permissions(db,form.role),form.denied)" @update:model-value="v=>form.denied=v?form.denied.filter((x:string)=>x!==k):[...form.denied,k]"/></div>
</div>
<UFormField label="Вход"><USelect :disabled="!!form.id" v-model="form.provider" :items="methods"/></UFormField>
<UFormField v-if="form.provider!=='email'" :label="form.provider==='token'?'Логин':'ID / sub'"><UInput :disabled="!!form.id" v-model="form.sub" required/></UFormField>
<UFormField label="Почта"><UInput type="email" v-model="form.email" :required="form.provider==='email'" :disabled="!!form.id&&form.provider==='email'"/></UFormField>
<UFormField label="Должность"><UInput v-model="form.position"/></UFormField><UFormField label="Отдел"><UInput v-model="form.department"/></UFormField>
</template>
<UFormField label="Примечание"><UInput v-model="form.note"/></UFormField>
</template>
<template v-if="op==='rule'">
<UFormField label="Адрес HTTPS"><UInput v-if="demo" v-model="form.url" required/><USelect v-else v-model="form.url" :items="store.hooks" placeholder="Настройте WEBHOOK_URLS"/></UFormField>
<UFormField label="Рубрика"><USelect placeholder="Все" :model-value="form.cat||'*'" @update:model-value="v=>form.cat=v==='*'?'':v" :items="[{label:'Все',value:'*'},...db.cats.map((v:string)=>({label:v,value:v}))]"/></UFormField>
<UFormField label="Тег"><UInput v-model="form.tag" placeholder="Любой"/></UFormField>
<UFormField label="Начало slug"><UInput v-model="form.prefix" placeholder="Любое"/></UFormField>
<UFormField label="Индексация"><USelect v-model="form.index" :items="choices({any:'Любая',yes:'Разрешена',no:'Запрещена'})"/></UFormField>
<UFormField label="Попытки"><UInputNumber v-model="form.tries" :min="1" :max="8"/></UFormField>
<UFormField label="Начальная пауза, с"><UInputNumber v-model="form.delay" :min="2" :max="3600"/></UFormField>
<UFormField label="Таймаут, с"><UInputNumber v-model="form.timeout" :min="1" :max="20"/></UFormField>
</template></div>
<UCheckboxGroup v-if="op==='role'" v-model="form.rights" :items="choices(grants).filter(k=>k.value!=='manage')"/>
<template v-if="op==='rule'"><b>События</b><UCheckboxGroup v-model="form.events" :items="choices(events)"/><UCheckbox v-if="form.id" v-model="rotate" label="Заменить секрет подписи"/><p v-if="form.id">Сохранение отменит ожидающие отправки этого правила.</p></template>
<USwitch v-if="op!=='role'" v-model="form.active" label="Включено"/>
<p v-if="op==='account'&&!form.id&&form.active&&form.provider==='email'">{{store.mailEnabled?'Одноразовая ссылка будет отправлена на рабочую почту.':'После создания скопируйте одноразовую ссылку входа.'}}</p>
<div class="bar"><UButton type="submit">Сохранить</UButton><UButton variant="ghost" color="neutral" @click="form=null">Отмена</UButton></div>
</form>
<UInput v-if="rows.length" v-model="search" placeholder="Поиск по списку" icon="i-lucide-search"/>
<div v-for="r in filtered"  :key="r.id" class="line wrap">
<div><b>{{r.name}}</b><small v-if="r.loginStatus&&r.active">{{({active:'Пароль установлен',invited:'Ожидает активации',expired:'Ссылка истекла',reset_required:'Нужен сброс пароля',disabled:'Вход по почте отключён'})[r.loginStatus]}}</small><small v-if="op==='service'">{{r.expires?(r.expires<=Date.now()?'Истек ':'До ')+fmt(r.expires):'Без срока'}}</small> {{r.active===false?'· отключено':''}}<small>{{op==='rule'?r.url+' · '+r.events.map((e:string)=>events[e]).join(', '):op==='role'?r.rights.map((k:string)=>grants[k]).join(', '):roleTitle(db,r.role)+(r.sub?' · '+r.provider+' / '+r.sub:'')}}</small></div><div class="grow"/>
<UButton v-if="op==='rule'" variant="soft" :disabled="!r.active" @click="run({op:'simulate',id:r.id},demo?'Тест без отправки':'В очереди')">Тест</UButton>
<template v-if="db.actor!==r.id"><UButton v-if="op==='account'&&store.local&&r.provider==='email'&&r.active" variant="outline" @click="verify(['invited','expired'].includes(r.loginStatus)?'Создать новое приглашение и отменить старое?':'Сбросить пароль и отозвать сеансы и токены?',()=>run({op,id:r.id,value:{resetPassword:true}}))">{{['invited','expired'].includes(r.loginStatus)?'Пригласить повторно':'Сбросить пароль'}}</UButton><UButton variant="outline" color="neutral" @click="open(r)">Изменить</UButton><UButton variant="ghost" color="error" icon="i-lucide-trash-2" aria-label="Удалить" @click="verify('Удалить «'+r.name+'»?',()=>run({op,id:r.id,remove:true}))"/></template></div>
</div>
<div v-if="op==='rule'" class="panel stack"><div class="bar"><h2>Журнал доставки</h2><div class="grow"/><UButton variant="ghost" icon="i-lucide-refresh-cw" @click="run({op:'load'},'')">Обновить</UButton></div><p v-if="!db.logs.length">Событий пока нет</p>
<div v-for="l in db.logs" :key="l.id" class="line wrap"><div><b>{{l.event}}</b> · {{l.ruleName}}<small>{{fmt(l.at)}} {{l.next?' · повтор '+fmt(l.next):''}}</small></div><div class="grow"/>{{l.status}}<UButton v-if="l.rule&&l.done" variant="soft" @click="run({op:'retry',id:l.id},'В очереди')">Повторить</UButton></div></div>
<div v-if="op==='role'" class="panel stack"><h2>Встроенные роли</h2><div v-for="(v,k) in roleNames" :key="k"><b>{{v}}</b><small>{{defaults[k].map((x:string)=>grants[x]).join(' · ')}}</small></div></div>
<template v-if="page==='Мой профиль'">
<div class="panel stack">
<div class="bar wrap"><AvatarPicker v-model="self.avatar" :name="self.name"/><div><h2>{{self.name}}</h2><p>{{roleTitle(db,db.role)}} · {{db.name}} / {{db.id}}</p></div><div class="grow"/><UButton variant="outline" color="neutral" icon="i-lucide-monitor" @click="go('Сессии')">Сессии</UButton></div>
<div class="fields"><UFormField label="Имя и фамилия"><UInput v-model="self.name"/></UFormField><UFormField label="Рабочая почта"><UInput v-model="self.email" :disabled="store.personal" type="email"/></UFormField>
<UFormField label="Должность"><UInput v-model="self.position"/></UFormField><UFormField label="Отдел"><UInput v-model="self.department"/></UFormField></div>
<UFormField label="О себе"><UTextarea class="w-full" v-model="self.note" :maxlength="280"/></UFormField>
<UButton class="self-start" @click="run({op:'profile',value:self})">Сохранить профиль</UButton>
<details><summary class="cursor-pointer font-bold">Мои права · {{rights.length}}</summary>
<div class="bar wrap mt-3"><UBadge v-for="k in rights" :key="k" color="neutral" variant="soft">{{grants[k]}}</UBadge></div></details>
</div>
<form v-if="store.personal" class="panel stack" @submit.prevent="updatePassword">
<h2>Смена пароля</h2>
<UFormField label="Текущий пароль"><UInput v-model="currentPassword" type="password" autocomplete="current-password" required/></UFormField>
<UFormField label="Новый пароль, от 15 символов"><UInput v-model="newPassword" type="password" minlength="15" maxlength="128" autocomplete="new-password" required/></UFormField>
<UFormField label="Повторите пароль"><UInput v-model="repeatPassword" type="password" autocomplete="new-password" required/></UFormField>
<UButton class="self-start" :disabled="!newPassword||newPassword!==repeatPassword" :loading="savingPassword" type="submit">Сменить пароль и выйти со всех устройств</UButton>
</form>
<div v-if="can('users')" class="panel stack"><div class="bar wrap"><h2>Аккаунты проекта · {{db.members.length}}</h2><div class="grow"/><UButton icon="i-lucide-user-plus" variant="soft" @click="add=!add">{{add?'Свернуть':'Добавить аккаунт'}}</UButton></div>
<form v-if="add" class="stack insetbox" @submit.prevent="addPerson"><div class="fields">
<UFormField label="Имя"><UInput v-model="person.name" required/></UFormField>
<UFormField label="Email"><UInput v-model="person.email" :required="person.provider==='email'" type="email"/></UFormField>
<UFormField label="Способ входа"><USelect v-model="person.provider" :items="methods"/></UFormField>
<UFormField v-if="person.provider!=='email'" :label="person.provider==='token'?'Логин':'ID / sub'"><UInput v-model="person.sub" required/></UFormField>
<UFormField label="Роль"><USelect v-model="person.role" :items="roles"/></UFormField>
</div><p v-if="person.provider==='email'">{{store.mailEnabled?'Одноразовая ссылка будет отправлена на рабочую почту.':'После создания скопируйте одноразовую ссылку входа.'}}</p><p v-else>После создания выдайте токен в разделе «Пользователи» или свяжите аккаунт с провайдером из Docker.</p><UButton type="submit" class="self-start">Создать аккаунт</UButton></form>
<div class="line wrap" v-for="m in db.members.slice(0,5)" :key="m.id"><b>{{m.name}}</b><small>{{m.position||m.email}}</small><div class="grow"/>{{roleTitle(db,m.role)}} {{m.active?'':' · отключен'}}</div><UButton class="self-start" variant="ghost" @click="go('Пользователи')">Все пользователи и доступы</UButton>
</div></template>
<div v-if="page==='Мой профиль'&&!self.federated&&can('tokens')||can('manage')&&['service','account'].includes(op)" class="panel stack">
<h2>{{personal?'Личные токены API':'Токены доступа'}}</h2>
<p v-if="personal">{{activeKeys}} / {{personalLimit.keys}} · До 90 дней и 60 запросов в минуту. Запись доступна только для черновиков и включает их чтение. Секрет показывается один раз.</p><p v-else>Секрет виден один раз. Истечение срока сервиса блокирует и бессрочные токены. Отключение аккаунта или смена роли отзывает его токены.</p>
<div class="fields">
<UFormField v-if="op" label="Владелец"><USelect placeholder="Выберите аккаунт" v-model="owner" :items="choices(ownerNames).filter(r=>op!=='service'&&r.value===db.actor||rows.some((s:any)=>s.id===r.value&&s.active))"/></UFormField>
<UFormField label="Название токена"><UInput v-model="tokenName" placeholder="Например, основной сайт"/></UFormField>
<UFormField v-if="!forever" label="Срок токена в днях"><UInputNumber v-model="days" :min="1" :max="personal?personalLimit.days:3650"/></UFormField><USwitch v-if="!personal&&db.tokenPolicy?.permanent!==false" v-model="forever" label="Бессрочный токен"/>
<UFormField label="Ограничить права токена"><USelectMenu class="w-full" multiple v-model="tokenScopes" :items="available" :placeholder="personal?'Выберите права':'Все права владельца'" /></UFormField>
<UFormField label="Разрешенные IP и подсети"><UInputTags class="w-full" v-model="networks" placeholder="10.0.0.0/8"/></UFormField>
<UFormField label="Запросов в минуту" :hint="personal?'': 'Ноль применяет лимит сервера'" ><UInputNumber class="w-full" v-model="quota" :min="personal?1:0" :max="personal?personalLimit.requests:1000000"/></UFormField>
<USwitch v-if="op==='service'&&db.tokenPolicy?.oauth" v-model="clientOnly" label="Только обмен OAuth"/></div>
<small v-if="tokenScopes.length||networks.length||quota">Ограниченные ключи доступны только для API.</small>
<UButton class="self-start" icon="i-lucide-key-round" :disabled="tokenInvalid||!tokenName.trim()||op==='service'&&!rows.some((s:any)=>s.id===owner)" @click="issueToken">Выпустить токен</UButton>
<div v-for="k in db.keys.filter((k:any)=>!op?k.owner===db.actor:rows.some((s:any)=>s.id===k.owner)||op==='service'&&k.owner==='legacy')" :key="k.id" class="line wrap"><div>{{k.name}} · {{ownerNames[k.owner]}}<small><span v-if="k.warning" class="text-warning">{{k.expires<=Date.now()?'Срок истек':'Скоро истекает'}} · </span>{{k.prefix}}… · {{k.expires?'до '+fmt(k.expires):'без срока'}}</small>
<small v-if="k.scopes?.length">{{k.scopes.join(' · ')}}</small>
<small v-if="k.networks?.length">{{k.networks.join(', ')}}</small>
<small v-if="k.lastUsed">Последний запрос · {{fmt(k.lastUsed)}} · {{k.hits}}</small>
<small v-if="k.managed">Docker · {{k.managed}}</small>
<small v-if="k.retired">Предыдущий ключ</small></div><div class="grow"/>
<UButton v-if="!demo&&!k.managed&&!k.retired&&k.owner!=='legacy'&&!k.id.startsWith('cfg-')&&(!k.expires||k.expires>Date.now())" color="neutral" variant="outline" icon="i-lucide-refresh-cw" @click="verify('Перевыпустить ключ?',()=>run({op:'rotateToken',id:k.id}))">Перевыпустить</UButton>
<UButton v-if="!k.managed" color="error" variant="soft" @click="verify('Отозвать токен?',()=>run({op:'drop',id:k.id}))">Отозвать</UButton></div>
</div>
<div v-if="page==='Обмен JSON'" class="panel stack"><h2>Перенос контента</h2><p>litavello.content/1 · Публикации, черновики, рубрики, SEO и медиа. Пользователи и ключи остаются в проекте.</p>
<UButton v-if="can('export')" class="self-start" icon="i-lucide-download" @click="exportAll">Экспорт JSON</UButton>
<UButton v-if="can('import')" class="self-start" variant="outline" icon="i-lucide-upload" @click="importFile">Импорт JSON</UButton></div>
<div v-if="page==='Внутренний API'" class="panel stack">
<div class="bar wrap"><h2>Конструктор запроса</h2><USelect v-model="apiVersion" aria-label="Версия API" :items="['v2','v1']"/><div class="grow"/><UButton href="/reference.html" target="_blank" external color="neutral" variant="outline">API ↗</UButton><UButton @click="downloadSpec" variant="soft">OpenAPI</UButton></div>
<p>Создайте токен в разделе «Сервисы». Используйте его на сервере сайта. Предпросмотр показывает данные текущей роли.</p>
<div class="fields"><UFormField v-for="(label,key) in {q:'Поиск',type:'Код типа',category:'Рубрики',author:'Автор',tag:'Теги',slug:'Адрес',id:'ID',from:'Публикация с',to:'Публикация по',updatedFrom:'Изменено с',updatedTo:'Изменено по',since:'Обновления после',minSeo:'SEO от',maxSeo:'SEO до',page:'Страница',limit:'Размер страницы',fields:'Поля ответа'}" :key="key" :label="label"><UInput v-model="q[key]" :placeholder="['since','from','to','updatedFrom','updatedTo'].includes(key)?'2026-01-01T00:00:00Z':key==='fields'?'title,slug,seo':'Любое'"/></UFormField>
<UFormField v-for="([k,l,items]) in [['sort','Сортировка',['publishedAt','updatedAt','title','seo','id']],['order','Порядок',['asc','desc']],['status','Статус',['published','draft','scheduled','all']],['indexed','Индексируется',['true','false']],['hasImage','Обложка',['true','false']]]" :key="k" :label="l"><USelect v-model="q[k]" :items="items" placeholder="По умолчанию"/></UFormField></div>
<pre>curl "$LITAVELLO_URL{{api}}" -H "Authorization: Bearer $LITAVELLO_KEY"</pre>
<div class="bar wrap"><UButton @click="preview">Пример ответа</UButton><UButton color="neutral" variant="outline" @click="copy(api)">Копировать путь</UButton><UButton variant="ghost" @click="q={limit:10};result=''">Сбросить</UButton></div><pre v-if="result">{{result}}</pre></div>
</div></template>
