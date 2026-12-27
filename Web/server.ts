import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { networkInterfaces } from 'node:os'

import { createRequestListener } from 'remix/node-fetch-server'

import { makeAllPreviews } from './app/previews.ts'
import { router } from './app/router.ts'

const port = Number(process.env.PORT ?? 44100)
const host = process.env.HOST ?? '127.0.0.1'

await makeAllPreviews()

// The same port answers http and https (a TLS connection starts with byte 0x16): browsers only give the microphone to
// https pages. The certificate is made here, so each browser warns once and has to be told to go on.
const listener = createRequestListener((request) => router.fetch(request))
const plain = http.createServer(listener)
const secure = https.createServer(certificate(), listener)

net
  .createServer((socket) => {
    socket.on('error', () => socket.destroy())
    socket.once('data', (first) => {
      socket.pause()
      socket.unshift(first)
      ;(first[0] === 0x16 ? secure : plain).emit('connection', socket)
      process.nextTick(() => socket.resume())
    })
  })
  .listen(port, host, () => {
    const at = host === '0.0.0.0' ? lanAddresses() : [host]
    for (const a of ['localhost', ...at]) console.log(`http://${a}:${port}   https://${a}:${port} (microphone)`)
  })
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => process.exit(0))

function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flatMap((i) => i ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address)
}

function certificate(): { key: Buffer; cert: Buffer } {
  const names = ['DNS:localhost', 'IP:127.0.0.1', ...lanAddresses().map((a) => `IP:${a}`)].join(',')
  const dir = '.cache/certificate'
  const file = `${dir}/${names.replace(/[^a-z0-9.]+/gi, '-')}`
  if (!existsSync(`${file}.crt`)) {
    mkdirSync(dir, { recursive: true })
    const subject = ['-subj', '/CN=ackshually trial', '-addext', `subjectAltName=${names}`, '-addext', 'extendedKeyUsage=serverAuth']
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-keyout', `${file}.key`, '-out', `${file}.crt`, ...subject], { stdio: 'ignore' })
  }
  return { key: readFileSync(`${file}.key`), cert: readFileSync(`${file}.crt`) }
}
