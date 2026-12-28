import {client} from '../../../client'
export default async function media(req,res){
 if(req.method!=='GET')return res.status(405).end()
 if(!/^[a-z0-9-]+$/.test(req.query.id))return res.status(404).end()
 try{
  const file=await client().media(req.query.id)
  const mime=file.headers.get('content-type')
  if(!/^image\/(png|jpeg|webp|avif)$/.test(mime))return res.status(415).end()
  res.setHeader('Content-Type',mime)
  res.setHeader('Cache-Control','private,no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.end(Buffer.from(await file.arrayBuffer()))
 }catch(e){res.status(e.status===404?404:502).end()}
}
