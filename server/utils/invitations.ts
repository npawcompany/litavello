import {invitationConfig} from '../../deploy/config'

// Deliver only after the member and verifier have been committed. Keep the link
// out of audit entries, webhook history, retry queues and provider error logs.
export async function deliverInvitation(d:any,result:any,ru:boolean){
 const mail=invitationConfig()
 if(!mail||!result.temporaryPassword)return
 const email=d.members.find((m:any)=>m.id===result.id)?.email
 if(!email)return
 const hash=new URLSearchParams({invite:result.temporaryPassword,project:d.id,email})
 const link=mail.origin+'/?lang='+(ru?'ru':'en')+'#'+hash
 const subject=ru?'Приглашение в Litavello':'Your Litavello invitation'
 const text=ru?
  'Вас пригласили в проект '+d.id+'. Создайте пароль по одноразовой ссылке в течение 24 часов. Если вы не ожидали приглашение, проигнорируйте письмо.\n\n'+link:
  'You have been invited to '+d.id+'. Create a password using this one-time link within 24 hours. If you did not expect this invitation, ignore this email.\n\n'+link
 result.delivery='failed'
 try{
  const response=await fetch(mail.endpoint,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
   headers:{'content-type':'application/json',authorization:'Bearer '+mail.token},
   body:JSON.stringify({from:mail.from,to:[email],subject,text})
  })
  await response.body?.cancel()
  if(response.ok){
   delete result.temporaryPassword
   result.delivery='accepted'
  }
 }catch{ /* The administrator can still copy the original link. */ }
}
