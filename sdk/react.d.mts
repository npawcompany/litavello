import type {Article,Query,Page,Format,Mapping} from './index.mjs'
export {mapArticle,mapContent} from './content.mjs'
export interface NewsState<T> {loading:boolean, data?:T, error?:Error}
export function useNews<T=Page>(query?:Query,endpoint?:string):NewsState<T>
export function useArticle<T=Article>(slug:string,options?:{format?:Format,endpoint?:string,content?:Mapping}):NewsState<T>
