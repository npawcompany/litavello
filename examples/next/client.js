import {nextNews} from 'litavello-sdk/next'
export const client=()=>nextNews({
  url:process.env.LITAVELLO_URL,
  project:process.env.LITAVELLO_PROJECT,
  token:process.env.LITAVELLO_TOKEN,
  mediaPath:'/api/media/'
})
