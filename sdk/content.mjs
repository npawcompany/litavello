// No HTML generation. Consumers choose their own components and CSS.
export function mapContent(nodes, {classes={},renderers={}}={}) {
  return nodes.map((node,index)=>{
    const value = Array.isArray(node.value) ? mapContent(node.value,{classes,renderers}) : node.value
    const mapped = {...node,value}
    if(Object.hasOwn(classes,node.type)) mapped.className=classes[node.type]
    return Object.hasOwn(renderers,node.type) ? renderers[node.type](mapped,index) : mapped
  })
}
export function mapArticle(article,options={}) {
  if(!article?.content) return article
  const post = {...article,content:mapContent(article.content,options)}
  if(article.fields && options.fields) post.fields=Object.fromEntries(
    Object.entries(article.fields).map(([key,field])=>[key,Object.hasOwn(options.fields,key)?options.fields[key](field):field])
  )
  return post
}
