export function initials(name=''){
 return name.trim().split(/\s+/u).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()||'?'
}
export function portrait(d:any){
 return d?.avatar??d?.avatars?.[d.actor]??''
}
export function memberRole(m:any){
 return m.denied?.length?'member:'+m.id:m.role
}
const requires:Record<string,string[]>={
 write:['drafts'],history:['drafts'],submit:['drafts'],review:['drafts'],publish:['drafts'],export:['drafts'],
 restore:['history','write'],import:['write','media','cats']
}
export function eligible(key:string,rights:string[],denied:string[]){
 return (requires[key]||[]).every(r=>rights.includes(r)&&!denied.includes(r)&&eligible(r,rights,denied))
}
export const personalLimit={days:90,requests:60,keys:5}
export function personalScopes(rights:string[]){
 const scopes=['me:read']
 if(rights.includes('read'))scopes.push('posts:read','seo:read','categories:read','media:read','profiles:read','types:read','rss:read')
 if(rights.includes('drafts')){
  scopes.push('drafts:read')
  if(rights.includes('write'))scopes.push('posts:write')
 }
 if(rights.includes('media'))scopes.push('media:write')
 return scopes
}
