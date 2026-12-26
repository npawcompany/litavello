import {useFetch,useSeoMeta,useHead} from '#imports'
export const useNews=(query={},endpoint='/api/news')=>useFetch(endpoint,{query})
export function useNewsSeo(p,variant){
 const s=p.seo,c=['vk','telegram'].includes(variant)?s.cards[variant]:s.og,t=s.cards.twitter
 useSeoMeta({title:s.title,description:s.description,robots:s.robots,ogTitle:c.title,ogType:'article',ogDescription:c.description,ogImage:c.image,ogImageAlt:c.alt,ogUrl:c.url,twitterCard:'summary_large_image',twitterTitle:t.title,twitterDescription:t.description,twitterImage:t.image,twitterImageAlt:t.alt})
 useHead({link:[{rel:'canonical',href:s.canonical},...Object.entries(s.hreflang||{}).map(([hreflang,href])=>({rel:'alternate',hreflang,href}))],script:[{type:'application/ld+json',textContent:JSON.stringify(s.jsonLd).replaceAll('<','\\u003c')}]})
}
