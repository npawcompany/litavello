import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {migrate} from '../server/database/migrations.mjs'
const lite = new DatabaseSync(':memory:')
lite.exec("CREATE TABLE litavello(id text primary key, rev integer, data text); INSERT INTO litavello VALUES('alpha',7,'{}')")
assert.deepEqual(await migrate({lite}),['001-baseline','002-session-expiry'])
assert.deepEqual(await migrate({lite}),[])
assert.equal(lite.prepare('SELECT rev FROM litavello').get().rev,7)
lite.exec("UPDATE litavello_migrations SET checksum='changed'")
await assert.rejects(migrate({lite}),/Unexpected database/)
assert.equal(lite.isTransaction,false)
lite.close()
const broken = new DatabaseSync(':memory:')
broken.exec('CREATE TABLE litavello_sessions(sid text)')
await assert.rejects(migrate({lite:broken}),/expires/)
assert.equal(broken.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='litavello_migrations'").get().n,0)
broken.close()
console.log('OK: 0.8 upgrade, revision preservation, replay, drift and rollback')
