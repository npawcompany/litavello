// A manifest plus a lazy Vue entry point per module. The same rights gate server operations.
export const catalog=[
 {id:'analytics',icon:'i-lucide-chart-no-axes-combined',right:'audit',ru:'Аналитика',en:'Analytics',about:['Просмотры, переходы и эффективность каналов.','Measure views, clicks and performance by channel.']},
 {id:'translations',icon:'i-lucide-languages',right:'write',ru:'Переводы',en:'Translations',about:['Связанные языковые версии и hreflang.','Link language editions and generate hreflang.']},
 {id:'inbox',icon:'i-lucide-bell',right:'drafts',ru:'Уведомления',en:'Inbox',about:['Согласование, расписание и ошибки доставки.','Follow reviews, releases and delivery failures.']},
 {id:'calendar',icon:'i-lucide-calendar-days',right:'drafts',ru:'Календарь',en:'Calendar',about:['Планируйте выпуски и переносите публикации по дням.','Plan releases and move posts between days.']},
 {id:'flows',icon:'i-lucide-workflow',right:'hooks',ru:'Сценарии',en:'Workflows',about:['Соединяйте события, условия, задержки и каналы на холсте.','Connect triggers, conditions, delays and channels on a canvas.']},
 {id:'feeds',icon:'i-lucide-rss',right:'write',ru:'Импорт RSS',en:'RSS import',about:['Отбирайте материалы из RSS и Atom и создавайте черновики.','Select stories from RSS and Atom feeds and import drafts.']},
 {id:'assistant',icon:'i-lucide-sparkles',right:'write',ru:'ИИ-ассистент',en:'AI assistant',about:['Готовьте структуру, SEO и анонсы с проверкой перед применением.','Prepare outlines, SEO and teasers for human review.']}
]
export const release='0.11.1'
export const enabled=(d,id)=>catalog.some(x=>x.id===id)&&!d?.uninstalled?.includes(id)&&!d?.disabled?.includes(id)
// Legacy data and explicitly configured integrations remain available headlessly.
export const newsroomModules=catalog.filter(({id})=>!['translations','analytics'].includes(id))
