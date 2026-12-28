import {titleLimit,slugLimit} from '../shared/validation.mjs'
import {copyFileSync} from "node:fs"
copyFileSync("codec/files.js","public/file-codec.js")
import "./languages.mjs"
import {documentModel} from '../shared/document.mjs'
import {z} from 'zod'
import {writeFileSync} from 'node:fs'
const schema={type:'object',required:['title','slug'],properties:{title:{type:'string',minLength:1,maxLength:titleLimit,pattern:'\\S'},slug:{type:'string',maxLength:slugLimit},body:{type:'string',description:'HTML'},state:{type:'integer',enum:[1,2],description:'1 — публикация в указанное время, 2 — черновик'},when:{type:'string',format:'date-time'},...Object.fromEntries(['cat','img','alt','meta','desc','og'].map(k=>[k,{type:'string'}])),noindex:{type:'boolean'}}}
const spec={openapi:'3.2.0',info:{title:'Litavello · API',version:'0.14.0',description:'Только для серверов компании. Ключ передается в Authorization. GET возвращает опубликованные материалы с seo, canonical и jsonLd. Создание по умолчанию сохраняет черновик.'},security:[{token:[]}],components:{securitySchemes:{token:{type:'http',scheme:'bearer'}}},paths:{}}
for(const [method,path,summary] of [['get','posts','Лента'],['get','posts/{slug}','Статья и SEO'],['get','categories','Рубрики'],['post','posts','Создать материал'],['update','posts/{slug}','Изменить или опубликовать'],['delete','posts/{slug}','Удалить']]){
const parameters=[{name:'project',in:'path',required:true,schema:{type:'string'}}]
if(path.includes('slug'))parameters.push({...parameters[0],name:'slug'})
if(method==='get'&&path==='posts')for(const name of 'locale type q slug id category tag author since from to updatedFrom updatedTo hasImage indexed minSeo maxSeo status sort order limit page fields'.split(' '))parameters.push({name,in:'query',schema:{type:'string'}})
const req=['post','update'].includes(method)?{requestBody:{required:true,content:{'application/json':{schema:method==='post'?schema:{...schema,required:[]}}}}}:{}
;(spec.paths['/api/v1/{project}/'+path]??={})[method]={summary,parameters,...req,responses:{200:{description:'OK'},403:{description:'Нет доступа'},404:{description:'Не найдено'}}}
}
const documentSchema=z.toJSONSchema(documentModel,{io:'input'})
writeFileSync('public/document.schema.json',JSON.stringify(documentSchema,null,2)+'\n')
schema.properties.document={$ref:'/document.schema.json'}
schema.properties.tags={type:'array',items:{type:'string'}}
schema.properties.author={type:'string'}
for(const [name,methods,keys] of [
 ['types','get post update delete','id name fields layout'],['users','get post update delete','name role sub provider active email note'],['services','get post update delete','name role active note'],['roles','get post update delete','name rights'],['tokens','get post delete','owner name days'],['me','get update','name email note'],['webhooks','get post update delete','name url active events cat tag prefix index tries delay timeout rotate'],['media','get post','name src'],['export','get',''],['import','post','format categories media posts']
]){
 for(const method of methods.split(' ')){
 const detail=name!=='me'&&['update','delete'].includes(method)
 const path='/api/v1/{project}/'+name+(detail?'/{id}':'')
 const parameters=(detail?['project','id']:['project']).map(name=>({name,in:'path',required:true,schema:{type:'string'}}))
 if(name==='import')parameters.push({name:'mode',in:'query',schema:{type:'string',enum:['skip','update']}})
 const properties=Object.fromEntries(keys.split(' ').map(k=>[k,['events','rights','categories','media','posts'].includes(k)?{type:'array',items:k==='posts'?schema:{type:'string'}}:{type:['rotate','active'].includes(k)?'boolean':['delay','timeout','tries','days'].includes(k)?'integer':'string'}]))
 const route={summary:method.toUpperCase()+' '+name,parameters,responses:{200:{description:'OK'},403:{description:'Недостаточно прав'},422:{description:'Проверьте параметры'}}}
 if(['post','update'].includes(method))route.requestBody={required:true,content:{'application/json':{schema:{type:'object',properties}}}}
 ;(spec.paths[path]??={})[method]=route
 if(method==='get'&&['types','users','services','webhooks','media'].includes(name))(spec.paths[path+'/{id}']??={}).get={...route,parameters:[...parameters,{...parameters[0],name:'id'}]}
 }
}
for(const [path,method,summary] of [['audit','get','Журнал действий'],['versions/{id}','get','История статьи'],['workflow','post','Согласование, выпуск и откат'],['queue','get','Очередь'],['queue','post','Пауза, запуск, отмена и повтор']]){
 const parameters=['project',...path.includes('{id}')?['id']:[]].map(name=>({name,in:'path',required:true,schema:{type:'string'}}))
 const route={summary,parameters,responses:{200:{description:'OK'},403:{description:'Нет права'},409:{description:'Версия изменилась'}}}
 if(method==='post')route.requestBody={required:true,content:{'application/json':{schema:{type:'object',properties:{op:{type:'string',enum:path==='queue'?['pause','resume','cancel','retryNow']:['submit','return','approve','release','unpublish','rollback']},id:{type:'string'},version:{type:'string'},revision:{type:'string'},note:{type:'string'}}}}}}
 ;(spec.paths['/api/v1/{project}/'+path]??={})[method]=route
}
for(const name of ['id','cat','only'])spec.paths['/api/v1/{project}/export'].get.parameters.push({name,in:'query',schema:{type:'string'}})
const object={type:'object',additionalProperties:true}
const block={type:'object',required:['kind'],properties:{kind:{type:'string',enum:'paragraph heading quote image gallery cta related video file form faq accordion columns code table list divider'.split(' ')},text:{type:'string'},url:{type:'string'},extra:{type:'string'},items:{type:'array',items:{type:'string'}}}}
Object.assign(schema.properties,{locale:{type:'string'},translationGroup:{type:'string'},blocks:{type:'array',items:block,maxItems:100},fields:object,type:{type:'string',default:'article'},ifVersion:{type:'string'},scheduled:{type:'boolean'}})
schema.required.splice(2)
const group=k=>spec.paths['/api/v1/{project}/'+k]
const writeSchema=(k,action='post')=>group(k)[action].requestBody.content['application/json'].schema
for(const method of ['post','update']){
 const def=writeSchema('types'+(method==='update'?'/{id}':''),method)
 def.properties={id:{type:'string'},name:{type:'string'},layout:{type:'array',items:block.properties.kind},fields:{type:'array',items:{type:'object',properties:{key:{type:'string'},label:{type:'string'},required:{type:'boolean'},options:{type:'array',items:{type:'string'}},kind:{type:'string',enum:'text textarea number boolean select date url image relation json gallery repeater map file'.split(' ')}}}}}
 writeSchema('services'+(method==='update'?'/{id}':''),method).properties.days={type:'integer',minimum:1,maximum:3650,nullable:true}
}
writeSchema('tokens').properties.days={type:'integer',minimum:1,maximum:3650,nullable:true}
group('media').post.requestBody.content['multipart/form-data']={schema:{type:'object',properties:{file:{type:'string',format:'binary'}}}}
const media=group('media/{id}')
media.update={...media.get,summary:'Обновить описание',requestBody:{content:{'application/json':{schema:{type:'object',properties:Object.fromEntries(['name','alt','folder','credit'].map(k=>[k,{type:'string'}]))}}}}}
media.get.parameters=[...media.get.parameters,...['size','format','fit','watermark'].map(name=>({name,in:'query',schema:{type:'string'}}))]
writeSchema('import').properties.types={type:'array',items:writeSchema('types')}

Object.assign(schema.properties,{profiles:{type:"object",additionalProperties:{type:"object",additionalProperties:{type:"string"}}},social:{type:"object",properties:Object.fromEntries(["og","twitter","vk","telegram"].map(k=>[k,{type:"object",properties:Object.fromEntries(["title","description","image","alt"].map(n=>[n,{type:"string"}]))}]))}})
for(const [path,ops] of Object.entries(spec.paths)){spec.paths[path.replace("/v1/","/v2/").replace("{project}/","{project}/manage/")]=ops;if(ops.get&&["posts","posts/{slug}","media/{id}","categories"].includes(path.split("{project}/")[1]))spec.paths[path.replace("/v1/","/v2/").replace("{project}/","{project}/content/")]={get:{...ops.get,parameters:ops.get.parameters.filter(p=>p.name!=="status")}}}
for(const [path,summary] of [["content/rss.xml","Лента RSS 2.0"],["manage/profiles","Профили метаданных"],["manage/usage","Статистика сервисов"]])spec.paths["/api/v2/{project}/"+path]={get:{summary,parameters:[{name:"project",in:"path",required:true,schema:{type:"string"}}],responses:{200:{description:"OK"}}}}
const analytics='/api/v2/{project}/manage/analytics'
const params=[{name:'project',in:'path',required:true,schema:{type:'string'}}]
spec.paths[analytics]={get:{parameters:params},post:{parameters:params,requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['slug','event','channel'],properties:{slug:{type:'string'},event:{type:'string',enum:['view','click']},channel:{type:'string'}}}}}}}}
const names={
 analytics:['Аналитика|Analytics','Статистика материалов|List article metrics',null,'Записать событие|Record a site event'],
 posts:['Статьи|Articles','Получить список статей|List articles','Получить статью по адресу|Get article by slug','Создать статью|Create article','Обновить статью и SEO|Update article and SEO','Удалить статью|Delete article'],
 categories:['Статьи|Articles','Получить список рубрик|List categories'],
 types:['Структура контента|Content model','Получить типы контента|List content types','Получить схему типа|Get content type schema','Создать тип контента|Create content type','Обновить тип и поля|Update content type and fields','Удалить тип контента|Delete content type'],
 profiles:['Структура контента|Content model','Получить профили метаданных|List metadata profiles'],
 users:['Команда и доступ|Team and access','Получить список пользователей|List users','Получить пользователя|Get user','Добавить пользователя|Add user','Обновить учетную запись|Update user account','Удалить пользователя|Delete user'],
 roles:['Команда и доступ|Team and access','Получить роли и права|List roles and permissions',null,'Создать роль|Create role','Изменить права роли|Update role permissions','Удалить роль|Delete role'],
 me:['Команда и доступ|Team and access','Получить свой профиль и права|Get my profile and permissions',null,null,'Обновить свой профиль|Update my profile'],
 services:['Сервисы и токены|Services and tokens','Получить сервисные аккаунты|List service accounts','Получить сервисный аккаунт|Get service account','Создать сервисный аккаунт|Create service account','Обновить сервисный аккаунт|Update service account','Удалить сервисный аккаунт|Delete service account'],
 usage:['Сервисы и токены|Services and tokens','Получить статистику за семь дней|Get seven-day service usage'],
 tokens:['Сервисы и токены|Services and tokens','Получить список токенов|List tokens',null,'Выпустить токен доступа|Issue access token',null,'Отозвать токен|Revoke token'],
 webhooks:['Вебхуки и очередь|Webhooks and queue','Получить правила доставки|List webhook rules','Получить правило доставки|Get webhook rule','Создать правило доставки|Create webhook rule','Обновить правило доставки|Update webhook rule','Удалить правило доставки|Delete webhook rule'],
 queue:['Вебхуки и очередь|Webhooks and queue','Проверить очередь доставки|Inspect delivery queue',null,'Управлять очередью доставки|Control delivery queue'],
 media:['Медиатека|Media library','Получить список файлов|List media files','Скачать изображение или вариант|Download image or rendition','Загрузить изображение|Upload image','Обновить описание файла|Update file details'],
 export:['Импорт и экспорт|Import and export','Экспортировать контент в JSON|Export content as JSON'],
 import:['Импорт и экспорт|Import and export',null,null,'Импортировать контент из JSON|Import content from JSON'],
 audit:['История и согласование|History and review','Получить журнал действий|List audit events'],
 versions:['История и согласование|History and review',null,'Получить версии статьи|List article revisions'],
 workflow:['История и согласование|History and review',null,null,'Согласовать, выпустить или восстановить статью|Review, release or restore article'],
 'rss.xml':['Лента сайта|Site feed','Получить ленту RSS 2.0|Get RSS 2.0 feed']
}
const samples={analytics:{slug:'example',event:'view',channel:'website'},posts:{title:'Litavello',slug:'litavello',state:2,body:'<p>News</p>'},users:{name:'Alex',provider:'token',sub:'alex',role:'author'},services:{name:'News',role:'reader',days:30},me:{name:'Alex'},roles:{name:'Site',rights:['read']},tokens:{name:'Site',days:30},webhooks:{name:'Site',url:'https://example.org/events',events:['post.published'],active:true,tries:4,delay:30,timeout:5},types:{id:'brief',name:'Brief',fields:[]},workflow:{op:'submit',id:123,version:'VERSION_ID'},queue:{op:'pause'},import:{format:'litavello.content/1',categories:['News'],media:[],posts:[]},media:{name:'cover.png',src:'data:image/png;base64,...'}}
for(const lang of ['ru','en']){
 const t=s=>s.split('|')[Number(lang==='en')]
 const doc=JSON.parse(JSON.stringify(spec)),groups=new Set()
 doc.info.description=t('Внутренний API редакции. Передавайте Bearer-токен на сервере. Для UPDATE без шлюза используйте POST с заголовком X-HTTP-Method-Override: UPDATE.|Internal newsroom API. Keep Bearer tokens server-side. For UPDATE without the gateway, send POST with X-HTTP-Method-Override: UPDATE.')
 for(const [path,ops] of Object.entries(doc.paths)){
 const [,api,version,project,...parts]=path.split('/')
 const area=version==='v1'?'legacy':parts.shift(),[resource,id]=parts
 const [group,...labels]=names[resource]
 const tag=area==='legacy'?t('Совместимость v1|Legacy v1')+' · '+t(group):area==='content'?t('Лента сайта|Site feed'):t(group)
 groups.add(tag)
 for(const [verb,op] of Object.entries(ops)){
 op.tags=[tag]
 op.operationId=[version,area,verb==='get'&&!id&&['users','types','posts','tokens','services','webhooks','media','roles','categories','profiles'].includes(resource)?'list':verb,resource.replace('.','_')].join('_')
 op.summary=t(labels[verb==='get'?(id?1:0):{post:2,update:3,delete:4}[verb]])
 op.responses={200:{description:'OK'},401:{description:t('Требуется токен|Token required')},403:{description:t('Доступ запрещен|Access denied')},404:{description:t('Не найдено|Not found')},409:{description:t('Конфликт версии|Revision conflict')},422:{description:t('Проверьте параметры|Invalid parameters')}}
 if(area==='content'&&resource!=='rss.xml')op.summary=t(resource==='posts'?(id?'Получить опубликованную статью|Get published article':'Получить ленту публикаций|List published articles'):resource==='media'?'Скачать изображение из публикации|Download published image':'Получить рубрики сайта|List site categories')
 if(['import','export'].includes(resource)){
 op.parameters.push({name:'encoding',in:'query',description:t('Кодировка файла. Без параметра экспорт возвращает обычный JSON UTF-8.|File encoding. Omit for the standard UTF-8 JSON export.'),schema:{type:'string',enum:['utf-8','utf-8-bom','utf-16le','utf-16be','windows-1251','windows-1252','koi8-r','ibm866',...(resource==='import'?['auto']:[])]}})
 op.description=t('Для файлов без BOM в старых кодировках укажите encoding при импорте. При экспорте с encoding возвращается вложение.|For legacy files without a BOM, set encoding on import. Exports with encoding return an attachment.')
 if(resource==='export')op.responses[200].content={'application/json':{schema:{type:'object'}},'application/octet-stream':{}}
 }
 if(resource==='rss.xml'){
 op.parameters=structuredClone(doc.paths['/api/v2/{project}/content/posts'].get.parameters).filter(p=>!['fields','format'].includes(p.name))
 op.responses[200].content={'application/rss+xml':{schema:{type:'string'}}}
 }
 if(area==='content')op.description=t('Доступна только опубликованная версия.|Only published content is available.')
 if(version==='v2'&&resource==='posts'&&verb==='get'){
 const site=area==='content'
 op.parameters.push({name:'format',in:'query',schema:{type:'string',enum:['summary','json','html','legacy','document','text','markdown'],default:site?(id?'html':'summary'):'legacy'}})
 op.description=(op.description||'')+' '+t('summary — карточка, json — блоки type/value, html — разметка, document — исходный JSON для редактирования, markdown и text — текст для экспорта, legacy — прежний ответ. fields выбирает поля через запятую. Лента сайта — 10 карточек по умолчанию, до 30 карточек или 5 полных статей. До 1 МиБ до сжатия. Поддерживаются gzip и If-None-Match.|summary returns a card, json returns type/value nodes, html returns markup, document returns the editable source, markdown and text provide readable exports, legacy restores the original shape. Use comma-separated fields. Site pages default to 10 cards, maximum 30 cards or 5 full articles. Site responses support gzip and If-None-Match with a 1 MiB uncompressed limit.')
 op.description+=' '+t('wordCount и readingMinutes входят в карточку и статью. При формате json и праве seo:read доступны seo.cards и profiles.geo, profiles.aio, profiles.aeo при заполнении.|Cards and articles include wordCount and readingMinutes. With format=json and seo:read, read seo.cards and any populated profiles.geo, profiles.aio and profiles.aeo.')
 const limit=op.parameters.find(p=>p.name==='limit')
 if(site&&limit)limit.schema={type:'integer',minimum:1,maximum:30,default:10}
 }
 if(resource==='users'&&verb==='get')op.responses[200].description=t('Для входа по почте поле loginStatus показывает состояние доступа|For email accounts loginStatus indicates access state')+' (invited, active, expired, reset_required, disabled).'
 if(op.requestBody){
 const json=op.requestBody.content['application/json']
 json.example=verb==='update'?( {posts:{title:'Litavello 2026',state:2},webhooks:{active:false},media:{alt:'Skyline'},users:{active:false},services:{days:90}}[resource]||samples[resource]):samples[resource]
 if(resource==='users'){
   const fields=json.schema.properties
   fields.denied={type:'array',items:{type:'string'},description:t('Администратор может отключить часть прав роли для отдельного сотрудника.|An administrator can disable selected role permissions for this member.')}
   fields.temporaryPassword={type:'string',minLength:15,maxLength:128,writeOnly:true,description:t('Только для provider=email. Срок 24 часа. При первом входе обязательна смена.|Only for provider=email. Expires in 24 hours. Must be changed on first login.')}
   if(verb==='update')fields.resetPassword={type:'boolean',description:t('Сбросить пароль и отозвать сеансы и токены|Reset password and revoke sessions and tokens')}
   fields.provider.description=t('email для входа по почте без sub, token для PAT или идентификатор провайдера|email for password login without sub, token for PAT or an identity provider ID')
   op.responses[200]={description:t('Пароль доступен только в ответе выдачи. expiresAt в миллисекундах Unix.|Only issuance returns a temporary password. expiresAt is Unix milliseconds.'),content:{'application/json':{schema:{type:'object',properties:{id:{type:'string'},temporaryPassword:{type:'string'},expiresAt:{type:'integer'}}}}}}
 }
 if(resource==='workflow')json.schema.properties.id={type:'integer'}
 if(resource==='import')json.schema.properties.profiles={type:'array',items:{type:'object'}}
 }
 if(verb==='update'){
 op.description=t('Используйте UPDATE через шлюз или POST с заголовком X-HTTP-Method-Override: UPDATE при прямом подключении к Nuxt.|Use UPDATE through the gateway or POST with X-HTTP-Method-Override: UPDATE when connecting directly to Nuxt.')
 ops.additionalOperations={UPDATE:op};delete ops.update
 }
 }
 }
 const access=t('Учетные данные|Credentials')
 groups.add(access)
 const authPath='/api/v2/{project}/manage/'
 doc.paths[authPath+'tokens'].post.description=t('Личные ключи сотрудников требуют scopes. До 5 ключей, 90 дней и 60 запросов в минуту. Изменение черновиков требует posts:write и drafts:read.|Staff API keys require scopes. Up to 5 keys, 90 days and 60 requests per minute. Editing drafts requires posts:write and drafts:read.')
 Object.assign(doc.paths[authPath+'tokens'].post.requestBody.content['application/json'].schema.properties,{
  scopes:{type:'array',items:{type:'string'}},networks:{type:'array',items:{type:'string'}},
  clientOnly:{type:'boolean'},rateLimit:{type:'object',properties:{requests:{type:'integer'},window:{type:'integer'}}}
 })
 const action=(operationId,summary,parameters=params)=>({tags:[access],operationId,summary:t(summary),parameters,responses:{200:{description:'OK'},401:{description:'Unauthorized'},403:{description:'Forbidden'},429:{description:'Rate limit'}}})
 doc.paths[authPath+'access-log']={get:action('accessHistory','История доступа к API|API access history')}
 doc.paths[authPath+'rotate-token']={post:{...action('rotateKey','Перевыпустить ключ|Rotate a key'),requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['id'],properties:{id:{type:'string'}}}}}}}}
 doc.components.securitySchemes.clientBasic={type:'http',scheme:'basic'}
 doc.paths['/api/oauth-token']={post:{...action('clientCredentials','Получить сервисный токен|Exchange client credentials',[]),security:[{clientBasic:[]}],requestBody:{required:true,content:{'application/x-www-form-urlencoded':{schema:{type:'object',required:['grant_type'],properties:{grant_type:{const:'client_credentials'},scope:{type:'string'}}}}}}}}
 doc.tags=[...groups].sort((a,b)=>Number(a.includes('v1'))-Number(b.includes('v1'))).map(name=>({name}))
 const result=JSON.stringify(doc,(k,v)=>k==='nullable'?undefined:v?.nullable?{...v,type:['integer','null'],nullable:undefined}:lang==='en'&&v==='1 — публикация в указанное время, 2 — черновик'?'1 = publish at the specified time, 2 = draft':v,2)
 writeFileSync('public/openapi'+(lang==='en'?'.en':'')+'.json',result)
}
