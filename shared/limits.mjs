import { Parser } from 'htmlparser2'
export const maxCharacters = 50000
export const maxBytes = 256 * 1024
const encoder = new TextEncoder()
export function sizeOfArticle(p) {
  const {body='',blocks=[],fields={},img='',profiles={},social={}} = p
  let characters = 0
  function count(text) {
    for(const ch of text) characters++
  }
  if(blocks.length) {
    for(const b of blocks) {
      count(b.text || '')
      count(b.extra || '')
    }
  } else {
    // Count decoded Unicode text only. This is never used as HTML output.
    new Parser({ontext: count}, {decodeEntities:true}).end(body)
  }
  let nodes = blocks.length
  for(const b of blocks){
    if(b.kind==='gallery') {
      nodes+=b.items?.length||0
      characters+=Math.max(0,(b.items?.length||0)-1)*Array.from(b.text||'').length
    }
    if(b.kind==='table'||b.kind==='list') nodes+=1+(b.text||'').split(b.kind==='table'?/[|\n]/:/\n/).length
  }
  const bytes = encoder.encode(JSON.stringify([blocks.length ? blocks : body,fields,img,profiles,social])).length
  return {characters, bytes, over:nodes>6000 || characters>maxCharacters || bytes>maxBytes || blocks.length>100}
}
export function checkArticle(p) {
  if (sizeOfArticle(p).over) throw Object.assign(Error('Article limit exceeded (50,000 characters, 100 blocks, 6000 fragments or 256 KiB). Use media URLs.'),{statusCode:422})
}
