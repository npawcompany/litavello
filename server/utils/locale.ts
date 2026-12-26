import en from '../../i18n/en.json'
const ru:Record<string,string>={'Unsupported encoding':'Неизвестная кодировка','Encoded file exceeds 24 MB':'Размер файла превышает 24 МБ','Check JSON or specify encoding':'Проверьте JSON или укажите кодировку','Bearer required':'Требуется токен Bearer','Bearer token required':'Требуется токен Bearer','Access denied':'Доступ запрещен','Admin only':'Доступ только для администратора','Personal account required':'Нужен личный аккаунт','Published only':'Только опубликованные материалы','Not found':'Не найдено','RSS disabled':'RSS отключен','Unknown namespace':'Неизвестный раздел','Unknown resource':'Неизвестный ресурс','Method not allowed':'Метод не поддерживается','Unsupported method override':'Недопустимый метод','Version changed':'Версия изменилась','Payload too large':'Слишком большой запрос','JSON required':'Требуется JSON','Cannot transform image':'Ошибка преобразования изображения','Invalid parameters':'Проверьте параметры','Invalid preset':'Неверный размер','JSON object required':'Нужен объект JSON','file required':'Нужен файл','Forbidden':'Доступ запрещен'}
function translate(message:string,english:boolean){
 const dict:Record<string,string>=english?en:ru
 if(Object.hasOwn(dict,message))return dict[message]
 for(const prefix of ['Invalid parameters','Проверьте поля профиля','Неизвестное поле','Заполните поле','Проверьте поле','Адрес отсутствует в WEBHOOK','Настройте WEBHOOK']){
 if(dict[prefix]&&message.startsWith(prefix))return dict[prefix]+message.slice(prefix.length)
 }
 return message
}
export function bilingual(handler:(e:any)=>Promise<any>){
 return defineEventHandler(async e=>{
 const english=!/^ru\b/i.test(getHeader(e,'accept-language')||'')
 setHeader(e,'Content-Language',english?'en':'ru')
 try{
 const result=await handler(e)
 if(english&&getRequestURL(e).pathname==='/api/console'&&result?.projects){
 if(result.root)result.user='Administrator'
 for(const d of result.projects){
 const tr=(s:string)=>translate(s,true)
 if(d.owner?.name==='Администратор')d.owner.name='Administrator'
 for(const a of d.audit)if(a.source==='Панель')a.source='Console'
 for(const l of d.logs)l.status=l.status?.split(' · ').map(tr).join(' · ')
 for(const t of d.types)if(t.id==='article')t.name=tr(t.name)
 for(const p of d.profiles)if(p.id==='geo'){
 if(p.name==='GEO · Генеративный поиск')p.name='GEO · Generative search'
 for(const f of p.fields)f.label=tr(f.label)
 }
 }
 }
 return result
 }catch(error:any){
 if(!error?.statusCode||error.statusCode>=500)throw error
 throw createError({statusCode:error.statusCode,message:translate(error.message,english)})
 }
 })
}
