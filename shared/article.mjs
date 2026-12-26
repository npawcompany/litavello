// A document is an ordered array. Plain values stay strings until inline formatting is needed.
import { parseDocument } from 'htmlparser2'

const tags = {
  p:'paragraph', blockquote:'quote', pre:'code', code:'inlineCode', a:'link',
  strong:'bold', b:'bold', em:'italic', i:'italic', u:'underline', s:'strike',
  mark:'highlight', br:'break', hr:'divider', img:'image', li:'item',
  table:'table', thead:'head', tbody:'body', tfoot:'foot', tr:'row', td:'cell', th:'header',
  summary:'summary', details:'accordion', figure:'figure', figcaption:'caption', cite:'cite'
}
const url = s => typeof s === 'string' && /^(?:https?:\/\/|mailto:|\/(?!\/)|#|[0-9]+\.jpg$)/i.test(s) && !/[\s\\<>"]/.test(s) ? s : ''
const span = n => Number.isInteger(+n) && +n > 1 && +n <= 1000 ? +n : undefined
function rich(html) {
  const source = parseDocument(html || '').children
  let count = 0
  function visit(nodes, depth) {
    if (depth > 24) throw Object.assign(Error('Article nesting exceeds 24 levels'),{statusCode:422})
    const result = []
    for (const node of nodes) {
      if (++count > 6000) throw Object.assign(Error('Too many formatted text fragments'),{statusCode:422})
      if (node.type === 'text') {
        if (depth || node.data.trim()) result.push({type:'text', value:node.data})
        continue
      }
      if (node.type !== 'tag') continue
      const {name, attribs:a} = node
      const heading = /^h[1-6]$/.test(name)
      const list = name === 'ul' || name === 'ol'
      const type = heading ? 'heading' : list ? 'list' : tags[name]
      const children = visit(node.children, depth+1)
      if (!type) { result.push(...children); continue }
      const value = children.length === 1 && children[0].type === 'text' ? children[0].value
        : !children.length ? '' : children
      const out = {type, value}
      if (heading) out.level = Number(name[1])
      if (list) out.ordered = name === 'ol'
      if (name === 'a') out.href = url(a.href)
      if (name === 'img') { out.src = url(a.src); out.value = a.alt || '' }
      if (a.title) out.title = a.title
      if (name === 'td' || name === 'th') {
        if (span(a.colspan)) out.colspan = +a.colspan
        if (span(a.rowspan)) out.rowspan = +a.rowspan
      }
      const align = a.style?.match(/(?:^|;)\s*text-align:\s*(left|right|center|justify)\s*(?:;|$)/i)
      if (align) out.align = align[1].toLowerCase()
      result.push(out)
    }
    return result
  }
  return visit(source,0)
}

function block({kind:type, text:value='', extra='', items=[], url:src=''}) {
  switch (type) {
    case 'heading': return {type, value, level:2}
    case 'quote': return {type, value, cite:extra}
    case 'image': return {type, value, src:url(src), caption:extra}
    case 'gallery': return {type, value:items.map(src=>({type:'image',src:url(src),value}))}
    case 'faq': case 'accordion': return {type,value,answer:extra}
    case 'columns': return {type,value:[value,extra].map(value=>({type:'paragraph',value}))}
    case 'list': return {type,ordered:false,value:value.split('\n').map(value=>({type:'item',value}))}
    case 'table': return {type,value:value.split('\n').map(row=>({type:'row',value:row.split('|').map(value=>({type:'cell',value}))}))}
    case 'related': case 'form': case 'video': case 'file': case 'cta':
      return {type,value:value||src,href:url(src)}
    default: return {type,value}
  }
}

export function articleContent(article) {
  return article.blocks?.length ? article.blocks.map(block) : rich(article.html)
}
export function articleFields(values, definitions=[]) {
  const byKey = new Map(definitions.map(f=>[f.key,f]))
  return Object.fromEntries(Object.entries(values || {}).map(([key,value])=>{
    const field = byKey.get(key)
    return [key,{type:field?.kind || (typeof value === 'object' ? 'json' : typeof value), label:field?.label || key, value}]
  }))
}
