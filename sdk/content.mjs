// No HTML generation. Consumers choose their own components and CSS.
export function mapContent(nodes, {classes={},renderers={}}={}) {
  return nodes.map((node,index)=>{
    const value = Array.isArray(node.value) ? mapContent(node.value,{classes,renderers}) : node.value
    const mapped = {...node,value}
    if(Object.hasOwn(classes,node.type)) mapped.className=classes[node.type]
    return Object.hasOwn(renderers,node.type) ? renderers[node.type](mapped,index) : mapped
  })
}
// Pass React.createElement or Vue h and a local allowlist of component types.
export function renderDocument(doc,create,components){
  if(doc?.format!=='litavello.document/1'||!['rich','blocks'].includes(doc.mode))throw Error('Unsupported document')
  const visit=(node,index)=>{
    const key=node.id||String(index)
    if(node.type==='text'){
      return (node.marks||[]).reduceRight((value,mark)=>{
        if(!Object.hasOwn(components,mark.type))return value
        return create(components[mark.type],{key,node:mark},value)
      },node.text)
    }
    const name=node.kind||node.type
    const children=node.content?.map(visit)??node.text
    return Object.hasOwn(components,name)?create(components[name],{node,key},children):children
  }
  return doc.content.map(visit)
}
export function mapArticle(article,options={}) {
  if(!article?.content) return article
  const post = {...article,content:mapContent(article.content,options)}
  if(article.fields && options.fields) post.fields=Object.fromEntries(
    Object.entries(article.fields).map(([key,field])=>[key,Object.hasOwn(options.fields,key)?options.fields[key](field):field])
  )
  return post
}
