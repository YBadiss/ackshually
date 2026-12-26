import { serve } from 'remix/node-fetch-server'
import { router } from './app/router.ts'

const server = await serve({ port: Number(process.env.PORT ?? 44100), hostname: process.env.HOST ?? '127.0.0.1', fetch: router.fetch })
console.log(`Listening on port ${server.port}`)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => process.exit(0))
