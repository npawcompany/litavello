export const plain=(s='')=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
export const validSlug=(s:string)=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)
export const checks=(p:any)=>[['Заголовок SEO от 15 до 65 символов',p.meta.trim().length>=15&&p.meta.length<=65,25],['Описание от 70 до 160 символов',p.desc.trim().length>=70&&p.desc.length<=160,25],['Короткий адрес',validSlug(p.slug)&&p.slug.length<=75,20],['Обложка с описанием',(p.img||p.hasCover)&&p.alt.trim(),15],['Подзаголовок в тексте',p.hasHeading??/<h2[ >]/i.test(p.body),15]]
export const score=(p:any)=>checks(p).reduce((n,a)=>n+(a[1]?Number(a[2]):0),0)
