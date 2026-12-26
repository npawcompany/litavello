import {createServer} from 'node:net'
import {once} from 'node:events'

// Reserve all requested ports together so the gateway and app get distinct numbers.
export async function loopbackPorts(count=1) {
  const probes=[]
  try {
    for(let i=0;i<count;i++) {
      const probe=createServer()
      probes.push(probe)
      probe.listen(0,'127.0.0.1')
      await once(probe,'listening')
    }
    return probes.map(probe=>String(probe.address().port))
  } finally {
    await Promise.all(probes.map(probe=>new Promise(resolve=>probe.close(resolve))))
  }
}
