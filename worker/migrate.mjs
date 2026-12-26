import {connect, close} from '../server/database/repository.mjs'
try {
  const applied = await connect()
  console.log(applied.length ? 'Applied ' + applied.join(', ') : 'Database is current')
} finally { await close() }
