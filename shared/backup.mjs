// Portable project gzip remains the plaintext. Authenticate version and project binding.
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
const magic=Buffer.from('LITA-BACKUP-1\n')
export function backupKey(text){
 const key=Buffer.from(text||'','base64')
 if(key.length!==32||key.toString('base64')!==text)throw Error('Invalid LITA_BACKUP_KEY')
 return key
}
export function sealBackup(id,plain,key){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.concat([magic,Buffer.from(id)]))
 const encrypted=Buffer.concat([cipher.update(plain),cipher.final()])
 return Buffer.concat([magic,iv,cipher.getAuthTag(),encrypted])
}
export function openBackup(id,data,key){
 const n=magic.length
 if(!data.subarray(0,n).equals(magic)||data.length<=n+28)throw Error('Invalid backup envelope')
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(n,n+12))
 cipher.setAAD(Buffer.concat([magic,Buffer.from(id)]))
 cipher.setAuthTag(data.subarray(n+12,n+28))
 return Buffer.concat([cipher.update(data.subarray(n+28)),cipher.final()])
}
