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
  return migrate({sql, lite})
}
export async function close() {
  if (sql) await sql.end({timeout: 5})
  lite?.close()
}
export const getProject = async id => sql
  ? (await sql`SELECT data FROM litavello WHERE id=${id}`)[0]
  : lite.prepare('SELECT data FROM litavello WHERE id=?').get(id)

export const projectRows = async () => sql
  ? sql`SELECT data FROM litavello ORDER BY id`
  : lite.prepare('SELECT data FROM litavello ORDER BY id').all()

export async function writeProject(id, rev, next, data, create) {
  if (sql) return (create
    ? await sql`INSERT INTO litavello(id,rev,data) VALUES(${id},${next},${data}) ON CONFLICT DO NOTHING`
    : await sql`UPDATE litavello SET data=${data},rev=${next} WHERE id=${id} AND rev=${rev}`).count
  return (create
    ? lite.prepare('INSERT OR IGNORE INTO litavello(id,rev,data) VALUES(?,?,?)').run(id,next,data)
    : lite.prepare('UPDATE litavello SET data=?,rev=? WHERE id=? AND rev=?').run(data,next,id,rev)).changes
}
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
