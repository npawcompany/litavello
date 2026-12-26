import {getProject} from '../database/repository.mjs'
import {sessionRedis} from '../utils/redisSessions'
import {startup} from '../utils/store'

export default defineEventHandler(async e=>{
  setHeader(e,'cache-control','no-store')
  try{
    await startup()
    await Promise.all([getProject('__readiness__'),sessionRedis()?.ping()])
    return {ready:true}
  }catch{
    setResponseStatus(e,503)
    return {ready:false}
  }
})
