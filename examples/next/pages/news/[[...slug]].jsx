import Head from 'next/head'
import Link from 'next/link'
import {client} from '../../client'

export async function getServerSideProps({params,query,res}){
 res.setHeader('Cache-Control','private,no-store')
 const parts=params?.slug||[]
 if(parts.length>1||parts.length&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(parts[0]))return {notFound:true}
 const page=Number(query.page||1)
 if(!Number.isSafeInteger(page)||page<1)return {notFound:true}
 try{
  const api=client()
  if(parts.length)return {props:{post:await api.post(parts[0],{format:'html'})}}
  const list=await api.posts({page,limit:10})
  return {props:{list}}
 }catch(e){
  if(e.status===404)return {notFound:true}
  res.statusCode=503
  return {props:{unavailable:true}}
 }
}

export default function News({list,post,unavailable}){
 if(unavailable)return <main>News temporarily unavailable</main>
 const seo=post?.seo
 return <main style={{maxWidth:760,margin:'3rem auto',padding:20,font:'17px/1.6 system-ui',overflowWrap:'anywhere'}}>
  <Head>
   <title>{seo?.title||post?.title||'News'}</title>
   {seo&&<meta name="description" content={seo.description}/>}
   {seo&&<link rel="canonical" href={seo.canonical}/>}
   {seo&&<meta name="robots" content={seo.robots}/>}
   {seo&&<meta property="og:title" content={seo.og.title}/>}
   {seo&&<meta property="og:image" content={seo.og.image}/>}
   {seo&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(seo.jsonLd).replaceAll('<','\\u003c')}}/>}
  </Head>
  <style>{'article img{max-width:100%;height:auto} a{color:#b43700} nav{display:flex;gap:16px}'}</style>
  {post?<article><Link href="/news">All news</Link><h1>{post.title}</h1>
   {post.cover&&<img src={post.cover} alt={post.alt}/>}
   {/* Only the sanitized HTML projection from the trusted CMS. */}
   <div dangerouslySetInnerHTML={{__html:post.html}}/>
  </article>:<>
   <h1>News</h1>
   {list.items.map(p=><article key={p.id}><h2><Link href={'/news/'+p.slug}>{p.title}</Link></h2>
    <p>{p.seo?.description}</p></article>)}
   <nav>{list.page>1&&<Link href={'/news?page='+(list.page-1)}>Previous</Link>}
   {list.page*list.limit<list.total&&<Link href={'/news?page='+(list.page+1)}>Next</Link>}</nav>
  </>}
 </main>
}
