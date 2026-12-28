export interface DocumentNode {
  id?: string
  kind?: string
  type?: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: {type: string, attrs?: Record<string, unknown>}[]
  content?: DocumentNode[]
  [key: string]: unknown
}
export interface ArticleDocument {
  format: 'litavello.document/1'
  mode: 'blocks' | 'rich'
  content: DocumentNode[]
}
export interface ContentNode {
  type: string
  value?: string | ContentNode[]
  className?: string
  src?: string
  href?: string
  [property: string]: unknown
}
export interface Field { type: string, label: string, value: unknown }
export interface Mapping {
  classes?: Record<string, string>
  renderers?: Record<string, (node: ContentNode, index: number) => unknown>
  fields?: Record<string, (field: Field) => unknown>
}
export function mapContent(nodes: ContentNode[], options?: Pick<Mapping,'classes'>): ContentNode[]
export function mapContent(nodes: ContentNode[], options: Mapping): unknown[]
export function mapArticle<T>(article: T, options?: Pick<Mapping,'classes'>): T
export function mapArticle<T>(article: T, options: Mapping): Omit<T,'fields'|'content'> & {content?: unknown[], fields?: Record<string,unknown>}
export function renderDocument<T>(doc: ArticleDocument, create: (component: T, properties: {key:string, node:DocumentNode}, children: unknown) => unknown, components: Record<string,T>): unknown[]
