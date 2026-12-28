import {inspectStorage,probeStorage,migrateBatch,scanFiles} from '../utils/system'
import {current,rootUser,projectById,fail} from '../utils/store'
import {backupStatus,runBackups} from '../utils/backups'
import {validSlug} from '../../shared/model'
export default defineEventHandler(async e=>{
  setHeader(e,'cache-control','private, no-store')
  if(getHeader(e,'x-litavello')!=='console'||!rootUser(await current(e)))fail(403,'Owner session required')
  const b=await readBody(e)
  if(typeof b?.id!=='string'||!validSlug(b.id)||!['status','backup','system','scan','probe','migrate'].includes(b.action))fail(422,'Invalid request')
  const d=await projectById(b.id)
  if(!d||d.trashedAt)fail(404,'Project unavailable')
  if(b.action==='scan')return scanFiles(d)
  if(b.action==='probe'){
    try{await probeStorage(d);return {ok:true}}catch{fail(503,'Storage check failed')}
  }
  if(b.action==='migrate')await migrateBatch(d,b)
  if(['system','migrate'].includes(b.action))return inspectStorage(d)
  if(b.action==='backup')await runBackups(d.id)
  return {backup:await backupStatus(d.id),database:process.env.DATABASE_URL?'PostgreSQL':'SQLite',
    cache:process.env.REDIS_URL?Number(process.env.LITA_CACHE_SECONDS||0):0}
})
