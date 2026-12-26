import {empty} from '../shared/model'

// Created only when the user chooses the sample on the welcome screen.
export function initial(){
 const d:any=empty('sample','Litavello Studio','studio.example')
 const stories=[
  ['studio-news','Studio news','Inside our studio','A tour of our new space, from the library to the courtyard.','Take a look around','The reading room opens onto a quiet garden. Stop by the front desk for a map.'],
  ['design-notes','Design notes','Designing for daylight','How our team chooses materials, textures and colours for a bright room.','Start with a sample','Check the surface in the morning and in the afternoon before choosing a finish.'],
  ['open-day','Events','Open studio day','Meet the team and see how a project develops from an idea to a first model.','Plan your visit','The workshop starts at 11 am. Please bring a sketchbook.'],
  ['materials','Design notes','A guide to natural materials','An introduction to wood, stone and linen in interior design.','Compare finishes','Place samples next to each other and photograph them in natural light.']
 ]
 d.cats=[...new Set(stories.map(x=>x[1]))]
 d.media=['1.jpg','2.jpg','3.jpg','4.jpg']
 d.posts=stories.map(([slug,cat,title,desc,heading,body],i)=>{
   const time=Date.now()-(i+1)*86400000
   return {id:1001+i,slug,cat,title,desc,locale:'en',type:'article',time,when:new Date(i===2?Date.now()+7*86400000:time).toISOString(),
     state:i===3?2:1,stage:i===3?'draft':'released',scheduled:i===2,img:d.media[i],alt:title,
     meta:title,og:'',noindex:false,tags:[],fields:{},author:'Studio',profiles:{},social:{},
     body:'<p>'+desc+'</p><h2>'+heading+'</h2><p>'+body+'</p>'}
 })
 return d
}
