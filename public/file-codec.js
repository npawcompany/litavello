// Shared by Nuxt, the API, and the standalone reference. No locale assumptions in the data.
export const formats = {
  'utf-8':'UTF-8', 'utf-8-bom':'UTF-8 + BOM', 'utf-16le':'UTF-16 LE + BOM',
  'utf-16be':'UTF-16 BE + BOM', 'windows-1251':'Windows-1251',
  'windows-1252':'Windows-1252', 'koi8-r':'KOI8-R', 'ibm866':'CP866'
}
const markers={'utf-8-bom':[239,187,191],'utf-16le':[255,254],'utf-16be':[254,255]}
const legacy=['windows-1251','windows-1252','koi8-r','ibm866']
const tables=new Map()
const encoder=new TextEncoder()
export const maxBytes=24000000
export function preferences(){
 try{
  const {out,input}=JSON.parse(localStorage.getItem('lita:encoding')||'{}')
  return {out:Object.hasOwn(formats,out)?out:'utf-8',input:Object.hasOwn(formats,input)?input:'auto'}
 }catch{return {out:'utf-8',input:'auto'}}
}
function table(charset){
 if(!tables.has(charset)){
  const d=new TextDecoder(charset,{fatal:true}),map=new Map()
  for(let i=0;i<256;i++){
   try{const c=d.decode(Uint8Array.of(i));if(c!=='\ufffd')map.set(c,i)}catch{}
  }
  tables.set(charset,map)
 }
 return tables.get(charset)
}
function wide(text,little){
 const result=new Uint8Array(text.length*2+2),view=new DataView(result.buffer)
 view.setUint16(0,0xfeff,little)
 for(let i=0;i<text.length;i++)view.setUint16(i*2+2,text.charCodeAt(i),little)
 return result
}
export function encode(text,encoding='utf-8',json=false){
 if(!Object.hasOwn(formats,encoding))throw Error('encoding')
 if(typeof text.isWellFormed==='function'&&!text.isWellFormed())throw Error('unicode')
 if(encoding==='utf-8'||encoding==='utf-8-bom')return encoder.encode((encoding==='utf-8-bom'?'\ufeff':'')+text)
 if(encoding.startsWith('utf-16'))return wide(text,encoding==='utf-16le')
 const map=table(encoding)
 // Escape UTF-16 code units inside JSON, including both halves of supplementary characters.
 if(json)text=text.replace(/[^\x00-\x7f]/g,c=>map.has(c)?c:'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
 const bytes=new Uint8Array(text.length)
 for(let i=0;i<text.length;i++){
  const byte=map.get(text[i])
  if(byte===undefined)throw Error('unrepresentable')
  bytes[i]=byte
 }
 return bytes
}
export function encodeJson(value,encoding,indent=0){
 const text=JSON.stringify(value,null,indent)
 if(text.length>maxBytes||encoder.encode(text).length>maxBytes)throw Error('limit')
 const bytes=encode(text,encoding,true)
 if(bytes.length>maxBytes)throw Error('limit')
 return bytes
}
export function decodeFile(bytes,choice='auto',name=''){
 if(bytes.byteLength>maxBytes)throw Error('limit')
 const bom=Object.keys(markers).find(k=>markers[k].every((b,i)=>bytes[i]===b))
 let encoding=choice,guessed=false
 if(choice!=='auto'&&!Object.hasOwn(formats,choice))throw Error('encoding')
 if(bom){
  if(choice!=='auto'&&choice!==bom&&!(bom==='utf-8-bom'&&choice==='utf-8'))throw Error('conflict')
  encoding=bom
 }else if(choice==='auto'){
  const suffix=legacy.find(k=>name.toLowerCase().endsWith('.'+k+'.json'))
  if(bytes[0]===0&&bytes[1]!==0)encoding='utf-16be'
  else if(bytes[1]===0&&bytes[0]!==0)encoding='utf-16le'
  else if(suffix)encoding=suffix
  else{
   try{return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),encoding:'utf-8',guessed:false}}
   catch{encoding='windows-1251';guessed=true}
  }
 }
 const decoder=new TextDecoder(encoding==='utf-8-bom'?'utf-8':encoding,{fatal:true})
 return {text:decoder.decode(bytes),encoding,guessed}
}
export function parseFile(bytes,choice,name){
 const {text,encoding,guessed}=decodeFile(bytes,choice,name)
 const value=JSON.parse(text)
 if(encoder.encode(JSON.stringify(value)).length>maxBytes)throw Error('limit')
 return {value,encoding,guessed}
}
export function filename(base,ext,encoding){
 let safe=Array.from(String(base).normalize('NFC').replace(/[\x00-\x1f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,'_').trim()).slice(0,54).join('').replace(/[. ]+$/,'')||'litavello'
 if(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(safe))safe='_'+safe
 return safe+(legacy.includes(encoding)?'.'+encoding:'')+'.'+ext
}
export function downloadFile(value,base,ext='json',encoding=preferences().out){
 const json=ext==='json'
 const bytes=json?encodeJson(value,encoding,base.startsWith('openapi')?2:0):encode(value,encoding)
 const charset=encoding==='utf-8-bom'?'utf-8':encoding
 const type=json?(encoding==='utf-8'?'application/json':'application/octet-stream'):(ext==='html'?'text/html':ext==='txt'?'text/plain':'text/markdown')+'; charset='+charset
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bytes],{type}))
 a.download=filename(base,ext,encoding)
 document.body.appendChild(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
