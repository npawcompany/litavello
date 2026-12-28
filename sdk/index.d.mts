import type {ArticleDocument, ContentNode, Mapping} from './content.mjs'
export * from './content.mjs'
export type Format = 'summary' | 'json' | 'html' | 'legacy' | 'document' | 'markdown' | 'text'
export interface Query {
  format?: Format
  page?: number
  limit?: number
  fields?: string
  locale?: string
  type?: string
  q?: string
  slug?: string
  id?: number
  category?: string
  tag?: string
  author?: string
  since?: string
  from?: string
  to?: string
  updatedFrom?: string
  updatedTo?: string
  hasImage?: boolean
  indexed?: boolean
  minSeo?: number
  maxSeo?: number
  sort?: 'title'|'publishedAt'|'updatedAt'|'seo'|'id'
  order?: 'asc'|'desc'
}
export interface SocialCard {
  title:string
  description:string
  image:string
  alt:string
  url:string
}
export interface Seo {
  title:string
  description:string
  canonical:string
  robots:string
  hreflang?: Record<string,string>
  og:SocialCard
  cards:Record<'og'|'vk'|'telegram'|'twitter',SocialCard>
  jsonLd:Record<string,unknown>
}
export interface Article {
  id:number
  slug:string
  title:string
  type:string
  readingMinutes:number
  wordCount:number
  locale:string
  category:string
  url:string
  cover:string
  alt:string
  publishedAt:string
  updatedAt:string
  seo?: Seo | Pick<Seo,'description'>
  status?:'draft'|'scheduled'|'published'
  profiles?:Record<string,Record<string,unknown>> & {
    geo?:Partial<Record<'summary'|'entities'|'sources',string>>
    aio?:Partial<Record<'summary'|'context'|'facts',string>>
    aeo?:Partial<Record<'question'|'answer'|'steps',string>>
  }
  tags?:string[]
  author?:string
  document?:ArticleDocument
  content?:ContentNode[]
  fields?:Record<string,unknown>
  html?:string
  text?:string
  markdown?:string
  version?:string
}
export interface Page<T=Article> {items:T[], total:number, page:number, limit:number}
export type Secret=string|(()=>string|Promise<string>)
export type Connection = {
  url:string
  project:string
  mediaPath?:string
  trustedHttpOrigin?:string
  format?:Format
  pageSize?:number
  cacheEntries?:number
  content?:Mapping
} & ({token:Secret, client?:never}|{client:{service:string,secret:Secret,scopes?:string[]},token?:never})
export interface Saved {slug:string,state:1|2,id:number}
type Input=Record<string,unknown>
export interface Resource {
  list():Promise<Input[]>
  create(data:Input):Promise<Input>
  update(id:string,data:Input):Promise<Input>
  remove(id:string):Promise<{removed:true}>
}
export interface Management {
  users:Resource
  services:Resource
  roles:Resource
  webhooks:Resource
  types:Resource
  list(query?:Query & {status?:'all'|'draft'|'published'|'scheduled'}):Promise<Page<Partial<Article>>>
  read(slug:string):Promise<Article>
  remove(slug:string):Promise<{removed:true}>
  workflow(op:'submit'|'approve'|'return'|'release'|'rollback'|'unpublish',article:Pick<Article,'id'|'version'>,extra?:Input):Promise<Input>
  upload(name:string,src:string):Promise<{url:string,id:string}>
  updateMedia(id:string,data:Input):Promise<Input>
  importDrafts(bundle:Input):Promise<{saved:number,skipped:number}>
  versions(id:number):Promise<Input[]>
  audit():Promise<Input[]>
}
export interface Client {
  manage:Management
  media(id:string):Promise<Response>
  posts(query:Query & {fields:string}):Promise<Page<Partial<Article>>>
  posts(query?:Query):Promise<Page>
  pages(query?:Query):AsyncGenerator<Page<Partial<Article>>>
  post(slug:string, query:Query & {fields:string}):Promise<Partial<Article>>
  post(slug:string, query?:Query):Promise<Article>
  document(slug:string):Promise<ArticleDocument>
  editable(slug:string):Promise<ArticleDocument>
  saveDocument(slug:string, document:ArticleDocument, metadata?:Record<string,unknown>):Promise<Saved>
  draft(data:Record<string,unknown>,slug?:string):Promise<Saved>
  rss(query?:Query):Promise<string>
  categories():Promise<string[]>
  profiles():Promise<Record<string,unknown>[]>
  track(slug:string,event:string,channel:string):Promise<unknown>
  analytics():Promise<unknown>
}
export function litavello(connection:Connection):Client
