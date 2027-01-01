import assert from 'node:assert/strict'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { AUTH_PATHS } from '../src/auth-routes.ts'

// Runs nginx/nginx-config in a real nginx, in front of a stub server: every /v1 route must reach the server (the
// glossary and admin routes each shipped without their nginx rule, and only production showed it). Without nginx on
// the machine it's skipped, except on CI.
const hasNginx = spawnSync('nginx', ['-v']).status === 0
const skip = hasNginx || process.env.CI ? false : 'nginx is not installed'

const listen = (s: Server): Promise<number> =>
  new Promise((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as AddressInfo).port)))

const freePort = async (): Promise<number> => {
  const s = createServer()
  const port = await listen(s)
  await new Promise((resolve) => s.close(resolve))
  return port
}

/** The deployed file on a local port: no TLS, no port-80 redirect, logs in `dir`, limits out of the way. */
const localConfig = (dir: string, port: number, upstream: number, web: number): string => {
  const site = readFileSync(new URL('../nginx/nginx-config', import.meta.url), 'utf8')
    .replace(/\nserver \{\s*listen 80;[^}]*\}/, '')
    .replaceAll('listen 443 ssl;', `listen 127.0.0.1:${port};`)
    .replace(/^\s*(ssl_\w+|include) .*;$/gm, '')
    .replace(/rate=\d+r\/[sm]/g, 'rate=1000r/s')
    .replaceAll('/var/log/nginx', dir)
    .replaceAll('127.0.0.1:3002', `127.0.0.1:${upstream}`)
    .replaceAll('127.0.0.1:3003', `127.0.0.1:${web}`)
  const temp = ['client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'].map((t) => `${t}_temp_path ${join(dir, t)};`).join('\n')
  return `daemon off;\npid ${join(dir, 'nginx.pid')};\nerror_log stderr;\nevents {}\nhttp {\n${temp}\n${site}\n}\n`
}

describe('nginx', { skip }, () => {
  let dir: string
  let base: string
  let upstream: Server
  let web: Server
  let nginx: ChildProcess
  let output = ''

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ackshually-nginx-'))
    const stub = (name: string): Server =>
      createServer((req, res) => {
        let bytes = 0
        req.on('data', (c: Buffer) => (bytes += c.length))
        req.on('end', () => {
          res.setHeader('x-reached', `${name}${req.method} ${req.url} ${bytes}`)
          res.end()
        })
      })
    upstream = stub('')
    web = stub('web: ')
    const port = await freePort()
    writeFileSync(join(dir, 'nginx.conf'), localConfig(dir, port, await listen(upstream), await listen(web)))
    base = `http://127.0.0.1:${port}`
    nginx = spawn('nginx', ['-p', dir, '-c', join(dir, 'nginx.conf')])
    nginx.on('error', (e) => (output += String(e)))
    nginx.stderr?.on('data', (d: Buffer) => (output += d.toString()))
    for (let i = 0; ; i++) {
      if (await fetch(`${base}/health`).then((r) => r.ok, () => false)) return
      assert.ok(i < 50, `nginx didn't start: ${output}`)
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  })

  after(() => {
    nginx?.kill()
    upstream?.close()
    web?.close()
    if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })

  const call = async (method: string, path: string, bytes = 0): Promise<{ status: number; reached: string | null }> => {
    const r = await fetch(base + path, { method, ...(bytes ? { body: new Uint8Array(bytes) } : {}) })
    await r.arrayBuffer()
    return { status: r.status, reached: r.headers.get('x-reached') }
  }

  it('forwards every route the server has, and any it gets later', async () => {
    const id = 'a'.repeat(64)
    const routes: [string, string][] = [
      ['POST', '/v1/messages'],
      ['POST', '/v1/answer'],
      ['PUT', '/v1/rulebooks'],
      ['HEAD', `/v1/rulebooks/${id}`],
      ['GET', `/v1/rulebooks/${id}`],
      ['DELETE', `/v1/rulebooks/${id}`],
      ['GET', `/v1/rulebooks/${id}/pdf`],
      ['POST', '/v1/rulebooks/glossary'],
      ...[...AUTH_PATHS].map((p): [string, string] => ['POST', p]),
      ['GET', '/v1/me'],
      ['GET', '/v1/admin/usage'],
      ['PUT', '/v1/admin/caps'],
      ['POST', '/v1/not/written/yet'],
    ]
    for (const [method, path] of routes) {
      const reached = { status: 200, reached: `${method} ${path} 0` }
      assert.deepEqual(await call(method, `/api${path}`), reached)
      // Where the first app builds look for it.
      assert.deepEqual(await call(method, path), reached)
    }
  })

  it('gives everything outside /v1/ to the web version', async () => {
    for (const path of ['/', '/admin', '/v2/answer', '/api/answer']) assert.deepEqual(await call('GET', path), { status: 200, reached: `web: GET ${path} 0` })
    for (const path of ['/health', '/privacy']) assert.deepEqual(await call('GET', path), { status: 200, reached: `GET ${path} 0` })
    assert.equal((await call('POST', '/books', 40 * 1024 * 1024)).status, 200)
  })

  it('keeps the API at the old address, and sends its pages and www to the new one', async () => {
    const at = (host: string, path: string, method = 'GET'): Promise<[number | undefined, string | undefined]> =>
      new Promise((resolve, reject) => {
        const req = request(base + path, { method, headers: { host } }, (res) => {
          res.resume()
          resolve([res.statusCode, (res.headers.location ?? res.headers['x-reached']) as string | undefined])
        })
        req.on('error', reject)
        req.end()
      })
    for (const host of ['ackshually.app', 'ackshually.badyass.xyz']) {
      for (const path of ['/v1/answer', '/api/v1/answer', '/v1/auth/refresh', '/v1/messages'])
        assert.deepEqual(await at(host, path, 'POST'), [200, `POST ${path.replace('/api', '')} 0`])
      assert.deepEqual(await at(host, '/health'), [200, 'GET /health 0'])
    }
    for (const path of ['/', '/join/a_B-9?x=1', '/privacy']) {
      const moved = [301, `https://ackshually.app${path}`]
      assert.deepEqual(await at('ackshually.badyass.xyz', path), moved)
      assert.deepEqual(await at('www.ackshually.app', path), moved)
    }
    assert.deepEqual(await at('ackshually.app', '/join/a_B-9'), [200, 'web: GET /join/a_B-9 0'])
    assert.deepEqual(await at('ackshually.app', '/privacy'), [200, 'GET /privacy 0'])
  })

  it('takes big bodies only where the app sends them', async () => {
    const mb = 1024 * 1024
    assert.equal((await call('PUT', '/v1/rulebooks', 40 * mb)).status, 200)
    assert.equal((await call('POST', '/v1/messages', 20 * mb)).status, 200)
    // A question with photos.
    for (const path of ['/v1/answer', '/api/v1/answer']) assert.equal((await call('POST', path, 6 * mb)).status, 200)
    for (const [path, bytes] of [['/v1/answer', 9 * mb], ['/v1/auth/apple', 100 * 1024]] as const) {
      // nginx may close the connection while the body is still on its way.
      const r = await call('POST', path, bytes).catch(() => ({ status: 413, reached: null }))
      assert.deepEqual(r, { status: 413, reached: null }, path)
    }
  })
})
