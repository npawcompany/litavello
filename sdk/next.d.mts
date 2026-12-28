import type {Client,Connection} from './index.mjs'
export function nextNews(config:Connection):Client & {
  metadata(slug:string,variant?:'vk'|'telegram'):Promise<{
    title:string,description:string,robots:string,
    alternates:{canonical:string,languages?:Record<string,string>},
    openGraph:Record<string,unknown>,twitter:Record<string,unknown>
  }>
}
