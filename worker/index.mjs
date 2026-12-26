import {mkdir,writeFile} from 'node:fs/promises'
import {createJiti} from 'jiti'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
const root = fileURLToPath(new URL('../',import.meta.url))
const loader = createJiti(import.meta.url,{alias:{'~~':root},fsCache:false})
const {startup,worker,shutdownWorker} = await loader.import('../server/utils/store.ts')
const controller = new AbortController()
for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>controller.abort())
const ms = Number(process.env.LITA_WORKER_MS || 5000)
if (!Number.isFinite(ms) || ms < 100) throw Error('Invalid LITA_WORKER_MS')
try {
  await startup()
  await mkdir('.data',{recursive:true})
  console.log('Litavello queue worker ready')
  while (!controller.signal.aborted) {
    if (process.env.LITA_WORKER !== 'off') {
      try {
        await worker()
        await writeFile('.data/worker-ready', String(Date.now()))
      } catch { console.warn('Queue update deferred') }
    }
    await delay(ms,undefined,{signal:controller.signal}).catch(e=>{if(e.name!=='AbortError')throw e})
  }
} finally { await shutdownWorker() }
