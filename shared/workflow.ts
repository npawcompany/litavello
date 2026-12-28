import {routes} from './channels'
import {newId,requireRight,reject} from './policy'
import {plain} from './model'
export const stages:any={pending:'На согласовании',approved:'Согласовано',returned:'На доработке',draft:'Черновик',released:'Выпущено'}
export const actions04=['submit','approve','return','release','rollback','unpublish','pause','resume','cancel','retryNow','reviewMode']
export const operations:any={removeProject:'Проект в корзине',restoreProject:'Проект восстановлен',plan:'Перенос даты',feedRead:'Чтение RSS',feedImport:'Импорт RSS',assist:'Запрос к ИИ',module:'Расширение',metadata:'Профиль метаданных',flow:'Автоматизация',rss:'Настройки RSS',save:'Сохранение',submit:'Отправка на согласование',approve:'Согласование',return:'На доработку',release:'Публикация',rollback:'Восстановление',unpublish:'Снятие с публикации',archivePost:'В архив',restorePost:'Восстановление статьи',trashPolicy:'Срок хранения',purgePost:'Очистка корзины',remove:'В корзину',account:'Пользователь',service:'Сервис',role:'Роль',profile:'Профиль',login:'Вход',logout:'Выход',terminate:'Завершение сессии',issue:'Выпуск токена',drop:'Отзыв токена',rule:'Правило доставки',pause:'Пауза очереди',resume:'Запуск очереди',retryNow:'Повтор доставки',cancel:'Отмена доставки',import:'Импорт',export:'Экспорт',settings:'Настройки',cats:'Рубрики',reviewMode:'Режим согласования',media:'Загрузка файла',providers:'Провайдеры',storage:'Хранилище','media.migrate':'Перенос медиафайлов',create:'Создание проекта',delivery:'Доставка вебхука',simulate:'Тест вебхука',retry:'Повтор вебхука'}
export function identity(d:any,id:string){
 return id==='root'?d.owner?.name||'Администратор':id==='worker'?'Обработчик':[...d.members,...d.services].find(x=>x.id===id)?.name||id
}
export function record(d:any,a:any,op:string,target:any='',source='Панель'){
 d.audit.unshift({id:newId(),actor:a.actor,name:identity(d,a.actor),role:a.role,op,target:String(target??'').slice(0,160),source,at:new Date().toISOString()})
 d.audit.length=Math.min(d.audit.length,2000)
}
export function snapshot(d:any,p:any,actor:string,op:string){
 const {published,...data}=p
 const list=d.versions[p.id]??=[]
 list.unshift({id:newId(),number:(list[0]?.number||0)+1,at:new Date().toISOString(),actor,name:identity(d,actor),op,data:JSON.parse(JSON.stringify(data))})
 list.splice(30)
}
export function saveRevision(d:any,p:any,old:any,actor:string,op='save'){
 if(old&&!d.versions[old.id]?.length)snapshot(d,old,old.writer||'root','save')
 delete p.published
 if((p.state===2||Date.parse(p.when)>Date.now())&&old&&(old.state===1||old.published)){
 const {published,...current}=old
 p.published=published&&(old.state===2||Date.parse(old.when)>Date.now())?published:current
 }
 if(d.posts.concat(d.shelved||[]).some((x:any)=>x.id!==p.id&&(x.slug===p.slug||x.published?.slug===p.slug)))reject('Адрес уже занят',409)
 Object.assign(p,{writer:actor,stage:p.state===2?'draft':'released',review:null})
 snapshot(d,p,actor,op)
 return p
}
export function workflow(d:any,b:any,r:string,actor:string){
 const need=(k:string)=>requireRight(d,r,k)
 const {op,id}=b
 if(op==='reviewMode'){need('manage');d.requireReview=b.value!==false;return {}}
 if(['pause','resume','retryNow','cancel'].includes(op)){
 need('queue')
 if(op==='pause'||op==='resume'){d.paused=op==='pause';return {}}
 const j=d.pending.find((j:any)=>j.item.id===id)
 if(j?.leaseUntil>Date.now())reject('Задание выполняется',409)
 if(!j)reject('Задание уже завершено',409)
 const log=d.logs.find((l:any)=>l.id===id)
 if(op==='cancel'){
 d.pending=d.pending.filter((x:any)=>x!==j)
 if(log)Object.assign(log,{done:true,status:'Отменено',next:null})
 }else{
 if(![...d.hooks,...routes(d)].some((h:any)=>h.id===j.rule&&h.active&&h.url===j.url))reject('Проверьте правило')
 j.next=0;j.tries=0;j.failed=false;d.pending=[j,...d.pending.filter((x:any)=>x!==j)]
 if(log)Object.assign(log,{done:false,status:'В очереди',next:null})
 }
 return {}
 }
 const p=d.posts.find((x:any)=>x.id===Number(id))
 if(!p)reject('Материал не найден',404)
 if(b.version&&b.version!==d.versions[p.id]?.[0]?.id)reject('Версия уже изменилась',409)
 const note=String(b.note||'').trim().slice(0,600)
 if(op==='rollback'){
 need('restore');need('write')
 const v=d.versions[p.id]?.find((x:any)=>x.id===b.revision)
 if(!v)reject('Версия не найдена',404)
 if(!d.cats.includes(v.data.cat))reject('Сначала восстановите рубрику')
 const row=saveRevision(d,{...v.data,time:Date.now(),state:2},p,actor,op)
 d.posts=d.posts.map((x:any)=>x===p?row:x);return {id:p.id}
 }
 if(!d.versions[p.id]?.length)snapshot(d,p,p.writer||'root','save')
 if(op==='submit'){
 need('submit')
 if(p.state!==2||!plain(p.body)||!['draft','returned',undefined].includes(p.stage))reject('Нужен заполненный черновик')
 p.stage='pending';p.review={by:actor,note,at:Date.now()}
 }else if(op==='approve'||op==='return'){
 need('review')
 if(p.stage!=='pending')reject('Статья не на согласовании',409)
 if([p.review.by,p.writer].includes(actor))reject('Решение принимает другой сотрудник',403)
 if(op==='return'&&!note)reject('Укажите причину возврата')
 p.stage=op==='approve'?'approved':'returned'
 Object.assign(p.review,{reviewer:actor,comment:note,decided:Date.now()})
 }else if(op==='release'){
 need('publish')
 if(p.stage!=='approved'||p.state!==2)reject('Сначала согласуйте эту версию',409)
 p.state=1;p.stage='released'
 if(Date.parse(p.when)<=Date.now()){p.when=new Date().toISOString();delete p.published}
 }else if(op==='unpublish'){
 need('publish')
 if(!p.published&&p.state!==1)reject('Статья уже снята')
 delete p.published;p.state=2;p.stage='draft';p.review=null
 }else reject('Неизвестное действие')
 p.time=Date.now();snapshot(d,p,actor,op)
 return {id:p.id}
}
