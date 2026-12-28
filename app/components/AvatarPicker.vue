<script setup lang="ts">
import {initials} from '../../shared/people'
const props=defineProps<{name:string}>()
const photo=defineModel<string>()
const picker=ref<HTMLInputElement>()
const warning=ref(''),working=ref(false)
async function upload(event:Event){
 const input=event.target as HTMLInputElement
 const file=input.files?.[0]
 input.value=''
 if(!file||working.value)return
 warning.value=''
 working.value=true
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880)throw Error()
  const bitmap=await createImageBitmap(file)
  try{
   const size=Math.min(bitmap.width,bitmap.height)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=128
   const ctx=canvas.getContext('2d')!
   ctx.fillStyle='#fff'
   ctx.fillRect(0,0,128,128)
   ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,128,128)
   const url=canvas.toDataURL('image/jpeg',0.82)
   if(url.length>32000)throw Error()
   photo.value=url
  }finally{bitmap.close()}
 }catch{warning.value='Выберите изображение JPEG, PNG или WebP до 5 МБ.'}
 finally{working.value=false}
}
</script>
<template>
<div class="bar wrap">
 <span class="portrait"><img v-if="photo" :src="photo" alt="" class="size-full rounded-full"><template v-else>{{initials(props.name)}}</template></span>
 <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref="picker" @change="upload">
 <UButton type="button" variant="soft" :loading="working" @click="picker?.click()">{{photo?'Изменить фото':'Загрузить фото'}}</UButton>
 <UButton v-if="photo" type="button" color="neutral" variant="ghost" :disabled="working" @click="photo='';warning=''">Удалить фото</UButton>
 <small v-if="warning" class="text-error" role="alert">{{warning}}</small>
</div>
</template>
