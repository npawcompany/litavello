import { createHash } from 'node:crypto'

// Append only. Each change must be valid for both SQLite and PostgreSQL.
const steps = [
  ['001-baseline', [
    'CREATE TABLE IF NOT EXISTS litavello(id text primary key, rev integer, data text)',
    'CREATE TABLE IF NOT EXISTS litavello_sessions(sid text primary key, expires bigint, data text)',
    'CREATE TABLE IF NOT EXISTS litavello_traffic(project text, day text, hits integer not null, primary key(project,day))'
  ]],
  ['002-session-expiry', [
    'CREATE INDEX IF NOT EXISTS litavello_sessions_expiry ON litavello_sessions(expires)'
  ]]
].map(([id, statements]) => ({
  id, statements, checksum: createHash('sha256').update(JSON.stringify(statements)).digest('hex')
}))

async function apply(exec, rows, insert) {
  await exec('CREATE TABLE IF NOT EXISTS litavello_migrations(id text primary key, checksum text not null, applied_at bigint not null)')
  const history = await rows()
  for (const [i, row] of history.entries()) {
    if (steps[i]?.id !== row.id || steps[i].checksum !== row.checksum)
      throw new Error('Unexpected database migration history at ' + row.id)
  }
  for (const step of steps.slice(history.length)) {
    for (const statement of step.statements) await exec(statement)
    await insert(step.id, step.checksum, Date.now())
  }
  return steps.slice(history.length).map(s => s.id)
}

export async function migrate({ sql, lite }) {
  if (sql) return sql.begin(async tx => {
    await tx`select pg_advisory_xact_lock(76192009)`
    return apply(s => tx.unsafe(s),
      () => tx`SELECT id, checksum FROM litavello_migrations ORDER BY id`,
      (id, sum, at) => tx`INSERT INTO litavello_migrations VALUES(${id},${sum},${at})`)
  })
  lite.exec('BEGIN IMMEDIATE')
  try {
    const applied = await apply(s => lite.exec(s),
      () => lite.prepare('SELECT id, checksum FROM litavello_migrations ORDER BY id').all(),
      (...args) => lite.prepare('INSERT INTO litavello_migrations VALUES(?,?,?)').run(...args))
    lite.exec('COMMIT')
    return applied
  } catch (error) {
    lite.exec('ROLLBACK')
    throw error
  }
}
