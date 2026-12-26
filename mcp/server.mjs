import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {createServer} from './factory.mjs'
await createServer().connect(new StdioServerTransport())
