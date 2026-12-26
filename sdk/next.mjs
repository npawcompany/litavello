import {litavello} from './index.mjs'
export function nextNews(config){
 const api=litavello(config)
 return {...api,async metadata(slug,variant){
 const s=(await api.post(slug)).seo,c=['vk','telegram'].includes(variant)?s.cards[variant]:s.og,t=s.cards.twitter
 const card=x=>({title:x.title,description:x.description,images:x.image?[{url:x.image,alt:x.alt}]:[]})
 return {title:s.title,description:s.description,robots:s.robots,alternates:{canonical:s.canonical,languages:s.hreflang},openGraph:{...card(c),type:'article',url:c.url},twitter:{...card(t),card:'summary_large_image'}}
 }}
}
