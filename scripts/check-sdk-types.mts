// Compile against the packed SDK in a disposable NodeNext consumer.
import {litavello, type Connection, type ArticleDocument} from 'litavello-sdk'
import {mapContent} from 'litavello-sdk/content'
import {nextNews} from 'litavello-sdk/next'
import {useArticle} from 'litavello-sdk/react'
import {useNews} from 'litavello-sdk/nuxt'

const connection: Connection = {url:'https://cms.example.org',project:'news',token:async ()=>'fixture'}
const api=litavello(connection)
const item=await api.manage.read('article')
await api.manage.workflow('submit',item)
await api.manage.users.list()
const doc:ArticleDocument=await api.document('article')
await api.saveDocument('article',doc,{ifVersion:'fixture'})
for await(const batch of api.pages({fields:'title,tags',limit:5}))batch.items[0]?.title?.trim()
mapContent((await api.post('article')).content??[])
const story=await api.post('article')
story.readingMinutes.toFixed()
story.wordCount.toFixed()
story.profiles?.geo?.sources?.trim()
story.profiles?.aio?.facts?.trim()
story.profiles?.aeo?.answer?.trim()
const meta=await nextNews(connection).metadata('article','telegram')
meta.alternates.canonical.toUpperCase()
useArticle('article').data?.title.trim()
;(await useNews()).data.value?.items[0]?.slug.trim()
litavello({...connection,token:undefined,client:{service:'example',secret:'fixture'}})
// @ts-expect-error A service grant and a bearer token cannot be combined.
litavello({...connection,client:{service:'example',secret:'fixture'}})
// @ts-expect-error No untyped format fallback.
await api.posts({format:'xml'})
