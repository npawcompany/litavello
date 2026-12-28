import type {Article,Query,Page,Format,Mapping,Seo} from './index.mjs'
export {mapArticle,mapContent} from './content.mjs'
interface NewsResult<T> {
  data:{value:T|null|undefined}
  error:{value:unknown}
  status:{value:'idle'|'pending'|'success'|'error'}
  refresh():Promise<void>
}
export function useNews<T=Page>(query?:Query,endpoint?:string):NewsResult<T> & Promise<NewsResult<T>>
export function useArticle<T=Article>(slug:string,options?:{format?:Format,endpoint?:string,content?:Mapping}):NewsResult<T> & Promise<NewsResult<T>>
export function useNewsSeo(post:{seo:Seo},variant?:'vk'|'telegram'):void
