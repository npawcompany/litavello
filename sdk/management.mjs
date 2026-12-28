// Fixed paths protect the server credential. None of these methods is a browser proxy.
export function management(request,safe){
  const id=value=>{
    if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(value))throw Error('Invalid identifier')
    return value
  }
  const send=(path,data,method='POST',q={})=>request('manage/'+path,q,data,method)
  const resource=name=>({
    list:()=>send(name,undefined,'GET'),
    create:data=>send(name,data),
    update:(key,data)=>send(name+'/'+id(key),data,'UPDATE'),
    remove:key=>send(name+'/'+id(key),undefined,'DELETE')
  })
  return {
    users:resource('users'),services:resource('services'),roles:resource('roles'),webhooks:resource('webhooks'),types:resource('types'),
    list:q=>send('posts',undefined,'GET',{status:'all',format:'summary',...q}),
    read:slug=>send('posts/'+safe(slug),undefined,'GET',{status:'all',format:'document'}),
    remove:slug=>send('posts/'+safe(slug),undefined,'DELETE'),
    workflow:(op,article,extra={})=>{
      if(!['submit','approve','return','release','rollback','unpublish'].includes(op)||!article.version)throw Error('Expected a workflow action and current version')
      return send('workflow',{...extra,op,id:article.id,version:article.version})
    },
    upload:(name,src)=>send('media',{name,src}),
    updateMedia:(key,data)=>send('media/'+id(key),data,'UPDATE'),
    importDrafts:bundle=>send('import',bundle,'POST',{mode:'skip'}),
    versions:key=>send('versions/'+id(String(key)),undefined,'GET'),
    audit:()=>send('audit',undefined,'GET')
  }
}
