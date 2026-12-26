'use client'
import {useState,useEffect} from 'react'
export function useNews(query={},endpoint='/api/news'){
 const url=endpoint+'?'+new URLSearchParams(query)
 const [state,set]=useState({loading:true})
 useEffect(()=>{
 const ctrl=new AbortController()
 set({loading:true})
 fetch(url,{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(data=>{if(!ctrl.signal.aborted)set({loading:false,data})}).catch(error=>{if(!ctrl.signal.aborted)set({loading:false,error})})
 return ()=>ctrl.abort()
 },[url])
 return state
}

import {mapArticle} from './content.mjs'
export {mapContent,mapArticle} from './content.mjs'
export function useArticle(slug,{format='json',endpoint='/api/news',content={}}={}) {
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))throw Error('Invalid slug')
  const state=useNews({format},endpoint+'/'+slug)
  return {...state,data:mapArticle(state.data,content)}
}
