# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" alt="Litavello" width="40"> Litavello SDK

Клиент для сайта компании. Получайте новости, структурированный JSON, SEO и RSS с собственного сервера Litavello. Храните ключи только на сервере.

[Source](https://github.com/npawcompany/litavello) · [Release](https://github.com/npawcompany/litavello/releases/tag/v0.15.0) · [Issues](https://github.com/npawcompany/litavello/issues) · [MIT](https://github.com/npawcompany/litavello/blob/v0.15.0/LICENSE) · [Apinyan Gor](https://apinyan.pro) · [Русский](https://github.com/npawcompany/litavello/blob/main/sdk/README.ru.md)

## Установка

```sh
npm install litavello-sdk@0.15.0
```

До появления версии в npm используйте пакет из GitHub Releases.

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.15.0/litavello-sdk-0.15.0.tgz
```

| Подключение | Для чего | Требования |
| --- | --- | --- |
| `litavello-sdk` | Серверный клиент | Node.js 22+ |
| `litavello-sdk/content` | Отображение JSON | Без фреймворка |
| `litavello-sdk/nuxt` | Композиционные функции и SEO | Nuxt 4 |
| `litavello-sdk/react` | Хуки для локального API | React 18+ |
| `litavello-sdk/next` | Сервер и метаданные | Next.js 14+ |

Устанавливайте только нужный фреймворк. Для Nuxt 4 добавьте в nuxt.config.ts параметр.

```ts
export default defineNuxtConfig({ build: { transpile: ['litavello-sdk'] } })
```

## Серверный клиент

    import {litavello} from 'litavello-sdk'
    const config={url:process.env.LITAVELLO_URL,project:process.env.LITAVELLO_PROJECT,token:process.env.LITAVELLO_TOKEN}
    const cms=litavello(config)
    const results=await cms.posts({category:'Новости',page:1,limit:10})
    const article=await cms.post('first')
    const xml=await cms.rss({limit:30})

Доступны также categories(), profiles() и draft(data, optionalExistingSlug). Последняя операция требует отдельной роли автора. Не передавайте токен в браузер. Прокси должен явно разрешать передаваемые параметры.

## Next.js App Router

В серверном файле lib/news.js объявите config как выше, создайте и экспортируйте клиент.

    import {nextNews} from 'litavello-sdk/next'
    export const cms=nextNews(config)

В app/news/[slug]/page.jsx

    import {cms} from '../../../lib/news'
    export async function generateMetadata({params,searchParams}){
      return cms.metadata((await params).slug,(await searchParams).card)
    }
    export default async function Article({params}){
      const p=await cms.post((await params).slug)
      return <article><h1>{p.title}</h1><p>{p.seo.description}</p></article>
    }

В app/api/news/route.js для React

    import {cms} from '../../../lib/news'
    export async function GET(req){
      const page=Number(new URL(req.url).searchParams.get('page')||1)
      return Response.json(await cms.posts({page,limit:10}))
    }

## React

    import {useNews} from 'litavello-sdk/react'
    export function News(){
      const {loading,data,error}=useNews({page:1})
      if(loading||error)return <p>{loading?'Загрузка':'Ошибка загрузки'}</p>
      return data.items.map(p=><a key={p.id} href={p.url}>{p.title}</a>)
    }

## Nuxt 4

В script setup используйте import {useNews,useNewsSeo} from 'litavello-sdk/nuxt' и const {data,error}=await useNews({page:1}). На странице статьи вызовите useNewsSeo(article,useRoute().query.card). Готовые серверные маршруты и SSR находятся в examples/nuxt. При переносе примера отдельно замените относительный импорт sdk/nuxt.mjs на litavello-sdk/nuxt. Для всех фреймворков обеспечьте доступ к изображениям по /api/litavello-media/{id} с проверкой публикации либо используйте доступный HTTPS CDN.

[English](README.md) · [Litavello](https://github.com/npawcompany/litavello/blob/main/README.ru.md)

## Компактная выдача v2

Запрашивайте `GET /api/v2/{project}/content/posts` для ленты и `GET /api/v2/{project}/content/posts/launch?format=json&fields=title,content,fields` для статьи. Передавайте Bearer только на сервере. Метод SDK `posts()` получает 10 карточек без текста, `post(slug)` получает JSON. При прямом запросе одной статьи по умолчанию возвращается объект с HTML. Для прежнего набора полей используйте `format=legacy`. Максимум 30 карточек или 5 полных статей за запрос, до 1 МиБ до сжатия. При 413 уменьшите limit или выберите нужные поля. Для редактирования передавайте document. Поле content служит для отображения. Лимиты — 50 000 символов, 100 блоков, 256 КиБ содержимого вместе с дополнительными полями. Загружайте медиа отдельно.

```js
const news = litavello({
  url, project, token, pageSize: 10, cacheEntries: 8,
  content: { classes: { heading: 'news-title', quote: 'pull-quote' } }
})
const page = await news.posts({ fields: 'slug,title,cover' })
const post = await news.post('launch', { fields: 'title,content,fields' })
const html = await news.post('launch', { format: 'html', fields: 'html' })
```

Массив content хранит порядок блоков. У заголовка есть level, у ссылки href, у изображения src и альтернативный текст в value. Значение value бывает строкой или массивом вложенных элементов, например bold и link. В fields каждое поле содержит type, label и value. Для своих компонентов задайте content.renderers.heading(node, index), для полей — content.fields.price(field). На клиенте используйте mapContent из litavello-sdk/content и выводите текст с экранированием. В Nuxt оставляйте результат SSR сериализуемым. Кэш SDK по умолчанию выключен. cacheEntries от 1 до 32 включает повторную проверку ETag в одном экземпляре клиента. Каждый запрос проходит авторизацию.

## Документы JSON и сервисные аккаунты

Запускайте клиент на сервере. Пример использует OAuth Client Credentials и том с ключами только для чтения. Для обычного ключа или внешнего JWT используйте параметр token со строкой или асинхронной функцией. Выберите один способ для каждого клиента.

```js
import { litavello, renderDocument } from 'litavello-sdk'
import { readFile } from 'node:fs/promises'
const api = litavello({
  url: 'https://cms.example.org',
  project: 'alpha',
  client: {
    service: 'cfg-site',
    secret: async () => (await readFile('/app/.rotations/website.token', 'utf8')).trim(),
    scopes: ['posts:read', 'seo:read']
  }
})
const story = await api.document('welcome')
```

В Vue передайте данные в `renderDocument(story, h, {heading: Heading, paragraph: Paragraph, bold: Bold})`. В React используйте React.createElement вместо h. Сопоставьте узлы и стили со своими компонентами. Они получают node и дочерние элементы. Для изображений и блоков без текста нужны отдельные компоненты.

Клиент редакции с доступом к черновикам получает рабочую версию через `await editor.editable('welcome')`. Сохраняйте измененный документ через `await editor.saveDocument('welcome', document, {state: 2, ifVersion: versionId})` с идентификатором текущей версии. При 409 загрузите актуальную версию и разрешите конфликт. Изменение уже опубликованной записи требует права публикации. Клиент сайта из примера имеет доступ только на чтение.

## Типизированный серверный клиент

Декларации TypeScript охватывают основной клиент, content, Nuxt, React и Next. Используйте режим разрешения модулей NodeNext или Bundler.

```ts
for await (const page of cms.pages({ limit: 20, fields: 'slug,title,tags' })) {
  for (const item of page.items) console.log(item.slug)
}
```

Итератор запрашивает по одной странице. Максимум 30 карточек или 5 полных статей за запрос. Теги кратких карточек нужно указать в списке полей. Если во время синхронизации добавляются статьи, границы страниц могут сместиться. Для удаления дублей запрашивайте ID.

Используйте HTTPS. Сертификат корпоративного центра можно смонтировать в контейнер сайта и указать путь в `NODE_EXTRA_CA_CERTS` до запуска Node. Если в изолированной сети Compose допускается незашифрованный трафик, задайте один фиксированный адрес, например `http://newsroom:3000`, в `url` и `trustedHttpOrigin`. Исключение действует для одного имени сервиса без точек и указанного порта. Учетные данные передаются открытым текстом. Не подставляйте адрес из входящего запроса. По умолчанию HTTP доступен только на локальной петле.

## Управление с сервера

Выделите отдельный ключ с минимальными правами. Вызовите `await client.manage.list({limit: 10})` для получения списка или `await client.manage.users.list()` для просмотра сотрудников. Никогда не отдавайте браузеру клиент управления. Параметр `mediaPath: '/news/media/'` меняет путь к изображениям в выдаче. Реализуйте этот маршрут на сайте по [примеру Next.js](https://github.com/npawcompany/litavello/tree/v0.15.0/examples/next).

## Метаданные статьи

Список и отдельная статья возвращают `wordCount` и `readingMinutes`. Для получения карточек соцсетей и заполненных профилей метаданных в полной статье нужны права `posts:read` и `seo:read`. В проектах могут быть свои поля. Проверяйте наличие значений.

```js
const article = await client.post(slug, { format: 'json' })
const { readingMinutes, wordCount, locale } = article
const answer = article.profiles?.aeo?.answer
const facts = article.profiles?.aio?.facts
const sources = article.profiles?.geo?.sources
const card = article.seo?.cards?.telegram
```
