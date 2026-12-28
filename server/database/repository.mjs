import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import postgres from 'postgres'
import { migrate } from './migrations.mjs'

let sql, lite
export async function connect() {
  if (process.env.DATABASE_URL) {
    sql = postgres(process.env.DATABASE_URL, {max: Number(process.env.LITA_DB_POOL || 5)})
  } else {
    mkdirSync('.data', {recursive: true})
    lite = new DatabaseSync('.data/news.db')
    lite.exec('PRAGMA busy_timeout=10000')
  }
  const applied=await migrate({sql,lite})
  await accessStore()
  return applied
}
export async function close() {
  if (sql) await sql.end({timeout: 5})
  lite?.close()
}
// Auxiliary access store has its own additive bootstrap. Existing 0.10 rows retain
// their keys until the transaction that moves them has committed.
const accessSchema=[
  'CREATE TABLE IF NOT EXISTS litavello_passwords(project text PRIMARY KEY, records text NOT NULL)',
  'CREATE TABLE IF NOT EXISTS litavello_keys(project text, hash text, position integer, data text NOT NULL, PRIMARY KEY(project,hash))',
  'CREATE TABLE IF NOT EXISTS litavello_grants(hash text PRIMARY KEY, project text, parent text, expires bigint, scopes text)',
  'CREATE TABLE IF NOT EXISTS litavello_limits(bucket text PRIMARY KEY, hits integer, expires bigint)',
  'CREATE TABLE IF NOT EXISTS litavello_access(project text, credential text, at bigint, event text, status integer, resource text)',
  'CREATE INDEX IF NOT EXISTS litavello_access_recent ON litavello_access(project,at DESC)',
  'CREATE INDEX IF NOT EXISTS litavello_grants_expiry ON litavello_grants(expires)'
]
function atomicLite(fn){
  lite.exec('BEGIN IMMEDIATE')
  try{const result=fn();lite.exec('COMMIT');return result}
  catch(error){lite.exec('ROLLBACK');throw error}
}
function keysLite(id,keys){
  lite.prepare('DELETE FROM litavello_keys WHERE project=?').run(id)
  const insert=lite.prepare('INSERT INTO litavello_keys VALUES(?,?,?,?)')
  keys.forEach((k,i)=>insert.run(id,k.hash,i,JSON.stringify(k)))
}
async function keysPg(tx,id,keys){
  await tx`DELETE FROM litavello_keys WHERE project=${id}`
  if(keys.length)await tx`INSERT INTO litavello_keys ${tx(keys.map((k,position)=>({project:id,hash:k.hash,position,data:JSON.stringify(k)})))}`
}
async function accessStore(){
  if(sql)return sql.begin(async tx=>{
    await tx`select pg_advisory_xact_lock(76192010)`
    for(const statement of accessSchema)await tx.unsafe(statement)
    for(const {id,data} of await tx`SELECT id,data FROM litavello WHERE data::jsonb ? 'keys' FOR UPDATE`){
      const {keys,...rest}=JSON.parse(data)
      await keysPg(tx,id,keys)
      await tx`UPDATE litavello SET data=${JSON.stringify(rest)} WHERE id=${id}`
    }
  })
  atomicLite(()=>{
    for(const statement of accessSchema)lite.exec(statement)
    for(const {id,data} of lite.prepare("SELECT id,data FROM litavello WHERE json_type(data,'$.keys') IS NOT NULL").all()){
      const {keys,...rest}=JSON.parse(data)
      keysLite(id,keys)
      lite.prepare('UPDATE litavello SET data=? WHERE id=?').run(JSON.stringify(rest),id)
    }
  })
}
const projects=async (id)=>sql
  ? sql`SELECT p.data,c.records, (SELECT json_agg(k.data ORDER BY position) FROM litavello_keys k WHERE k.project=p.id) AS tokens FROM litavello p LEFT JOIN litavello_passwords c ON c.project=p.id WHERE ${id??null}::text IS NULL OR p.id=${id??null} ORDER BY p.id`
  : lite.prepare('SELECT p.data,c.records,(SELECT json_group_array(data ORDER BY position) FROM litavello_keys WHERE project=p.id) tokens FROM litavello p LEFT JOIN litavello_passwords c ON c.project=p.id WHERE ? IS NULL OR p.id=? ORDER BY p.id').all(id??null,id??null)
function hydrate(row){
  if(!row)return
  const data=JSON.parse(row.data)
  if(row.records)data.passwordRecords=JSON.parse(row.records)
  data.keys=(typeof row.tokens==='string'?JSON.parse(row.tokens):row.tokens||[]).map(x=>JSON.parse(x))
  return {data:JSON.stringify(data)}
}
export const getProject=async (id,fast=false)=>fast
  ? hydrate(sql
    ? (await sql`SELECT p.data,c.records FROM litavello p LEFT JOIN litavello_passwords c ON c.project=p.id WHERE p.id=${id}`)[0]
    : lite.prepare('SELECT p.data,c.records FROM litavello p LEFT JOIN litavello_passwords c ON c.project=p.id WHERE p.id=?').get(id))
  : hydrate((await projects(id))[0])
export const projectRows=async()=> (await projects()).map(hydrate)
export async function writeProject(id,rev,next,data,create,keys,passwords){
  return writeProjects([{id,rev,next,data,create,keys,passwords}])
}
// Use a single commit for a group login, including key revocations and audit.
export async function writeProjects(rows){
  const conflict=new Error('Revision conflict')
  const ordered=rows.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
  try{
    if(sql)await sql.begin(async tx=>{
      for(const {id,rev,next,data,create,keys,passwords} of ordered){
        const records=JSON.stringify(passwords||{})
        const changed=(create
          ? await tx`INSERT INTO litavello(id,rev,data) VALUES(${id},${next},${data}) ON CONFLICT DO NOTHING`
          : await tx`UPDATE litavello SET data=${data},rev=${next} WHERE id=${id} AND rev=${rev}`).count
        if(changed){
          await keysPg(tx,id,keys)
          await tx`INSERT INTO litavello_passwords(project,records) VALUES(${id},${records}) ON CONFLICT(project) DO UPDATE SET records=excluded.records`
        }
        if(!changed)throw conflict
      }
    })
    else atomicLite(()=>{
      for(const {id,rev,next,data,create,keys,passwords} of ordered){
        const records=JSON.stringify(passwords||{})
        const changed=(create
          ? lite.prepare('INSERT OR IGNORE INTO litavello(id,rev,data) VALUES(?,?,?)').run(id,next,data)
          : lite.prepare('UPDATE litavello SET data=?,rev=? WHERE id=? AND rev=?').run(data,next,id,rev)).changes
        if(changed){
          keysLite(id,keys)
          lite.prepare('INSERT OR REPLACE INTO litavello_passwords(project,records) VALUES(?,?)').run(id,records)
        }
        if(!changed)throw conflict
      }
    })
    return true
  }catch(err){
    if(err===conflict)return false
    throw err
  }
}
export const keyByHash=async(project,hash,rev)=>sql
  ? (await sql`SELECT k.data FROM litavello_keys k JOIN litavello p ON p.id=k.project WHERE project=${project} AND hash=${hash} AND p.rev=${rev}`)[0]
  : lite.prepare('SELECT k.data FROM litavello_keys k JOIN litavello p ON p.id=k.project WHERE project=? AND hash=? AND p.rev=?').get(project,hash,rev)
export async function queryAccess(statement,args=[]){
  if(!sql)return lite.prepare(statement).all(...args)
  let n=0
  return sql.unsafe(statement.replace(/\?/g,()=>'$'+(++n)),args)
}
export async function recordAccess(project,credential,event,status,resource){
  const now=Date.now()
  await queryAccess('INSERT INTO litavello_access VALUES (?,?,?,?,?,?)',[project,credential,now,event,status,resource])
  if(Math.random()<0.02){
    await queryAccess('DELETE FROM litavello_access WHERE at<?',[now-86400000*Number(process.env.LITA_AUDIT_DAYS||30)])
    await queryAccess('DELETE FROM litavello_limits WHERE expires<?',[now])
    await queryAccess('DELETE FROM litavello_grants WHERE expires<?',[now])
  }
}
export const recentAccess=project=>queryAccess('SELECT credential,at,event,status,resource FROM litavello_access WHERE project=? ORDER BY at DESC LIMIT 100',[project])
export const lastAccess=project=>queryAccess('SELECT credential,max(at) AS last_used,count(*) AS requests FROM litavello_access WHERE project=? AND status>=200 AND status<400 GROUP BY credential',[project])
export const sessionById = async sid => sql
  ? (await sql`SELECT data FROM litavello_sessions WHERE sid=${sid}`)[0]
  : lite.prepare('SELECT data FROM litavello_sessions WHERE sid=?').get(sid)
export const activeSessions = async now => sql
  ? sql`SELECT data FROM litavello_sessions WHERE expires>${now}`
  : lite.prepare('SELECT data FROM litavello_sessions WHERE expires>?').all(now)
export const deleteSession = async (sid, now) => sql
  ? sql`DELETE FROM litavello_sessions WHERE sid=${sid} OR expires<=${now}`
  : lite.prepare('DELETE FROM litavello_sessions WHERE sid=? OR expires<=?').run(sid,now)
export const insertSession = async (sid, expires, data) => sql
  ? sql`INSERT INTO litavello_sessions VALUES(${sid},${expires},${data})`
  : lite.prepare('INSERT INTO litavello_sessions VALUES(?,?,?)').run(sid,expires,data)
export const increment = async (project, day) => sql
  ? sql`INSERT INTO litavello_traffic VALUES(${project},${day},1) ON CONFLICT(project,day) DO UPDATE SET hits=litavello_traffic.hits+1`
  : lite.prepare('INSERT INTO litavello_traffic VALUES(?,?,1) ON CONFLICT(project,day) DO UPDATE SET hits=hits+1').run(project,day)
export const trafficRows = async (project, start) => sql
  ? sql`SELECT day,hits FROM litavello_traffic WHERE project=${project} AND day>=${start}`
  : lite.prepare('SELECT day,hits FROM litavello_traffic WHERE project=? AND day>=?').all(project,start)

export const projectIds = async () => sql
  ? sql`SELECT id FROM litavello ORDER BY id`
  : lite.prepare('SELECT id FROM litavello ORDER BY id').all()
