import http from 'node:http'

import { createRequestListener } from 'remix/node-fetch-server'

import { router } from './app/router.ts'

const port = Number(process.env.PORT ?? 44100)
const host = process.env.HOST ?? '127.0.0.1'

const listener = createRequestListener((request) => router.fetch(request), {
  // nginx sets these itself, and nothing else can reach this port on the server.
  trustProxy: process.env.TRUST_PROXY === '1',
  onError(error) {
    console.error(error)
    return new Response('Something went wrong. Try again in a moment.', { status: 500 })
  },
})
const server = http.createServer(listener).listen(port, host, () => console.log(`http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`))

for (const s of ['SIGINT', 'SIGTERM'] as const) {
  process.on(s, () => {
    server.close(() => process.exit(0))
    // An answer under way gets a moment to finish.
    setTimeout(() => process.exit(0), 10_000).unref()
  })
}
