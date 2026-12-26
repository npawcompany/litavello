# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" width="34" alt="Litavello"> Подключение сайта через SDK

[Apinyan Gor](https://apinyan.pro) · [GitHub](https://github.com/npawcompany/litavello) · [MIT](LICENSE)

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.9.0/litavello-sdk-0.9.0.tgz
```

[Litavello](https://github.com/npawcompany/litavello/blob/main/README.md) · [Русский](https://github.com/npawcompany/litavello/blob/main/README.ru.md) · [Contributing](https://github.com/npawcompany/litavello/blob/main/CONTRIBUTING.md)

## Установка

Выполните npm install /путь/к/sdk в проекте компании или npm pack внутри sdk и установите полученный tgz. Пакет локальный. Серверные модули получают URL корня редакции, код проекта и токен из переменных окружения.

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
