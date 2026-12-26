# Litavello SDK 0.8.0

Install the local sdk directory using npm install /absolute/path/to/sdk or run npm pack in this directory. The core and Next modules run on the server. React and Nuxt call your own /api/news proxy. Never bundle credentials into browser code. The Post update helper sends the UPDATE override to support both the gateway and direct Nuxt connections.

    import {litavello} from '@litavello/sdk'
    const config={url:process.env.LITAVELLO_URL,project:process.env.LITAVELLO_PROJECT,token:process.env.LITAVELLO_TOKEN}
    const api=litavello(config)
    const feed=await api.posts({page:1,limit:10})
    const article=await api.post('news')
    const rss=await api.rss({limit:10})

The client also exposes categories(), profiles() and draft(payload, optionalSlug). For Nuxt import useNews and useNewsSeo from @litavello/sdk/nuxt. Call await useNews({page:1}) and useNewsSeo(article,useRoute().query.card). See ../examples/nuxt. For React import useNews from @litavello/sdk/react and read data, loading and error inside a component. For the Next.js App Router import nextNews from @litavello/sdk/next. Return nextNews(config).metadata(slug,variant) from generateMetadata. See README.md for complete snippets. Proxy /api/litavello-media/{id} using a reader token or provide public CDN URLs.

[Русский](README.ru.md) · [Litavello](../README.md)
