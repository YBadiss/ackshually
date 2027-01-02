import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { AccountServer, OWNER } from '../../../Server/test/support/account-server.ts'
import type { Use } from '../../../Server/src/spend.ts'
import { RateLimiter } from '../../../Server/src/store.ts'
import { emptyUsage } from '../../../Server/src/usage.ts'
import { testPostgres } from '../../../Server/test/support/postgres.ts'
import type { Google } from './google.ts'
import type { Model } from './model.ts'
import type { Search } from './search.ts'

// The real server (Server/) on a throwaway database, emails kept instead of sent: the tests and `npm run dev` use the
// contract as it is, not a copy of it.

export { OWNER }
/** Another admin: an email gets 5 codes an hour. */
export const ADMIN = 'admin@example.com'
export const postgres = await testPostgres()

export const hasTool = spawnSync('mutool', ['-v']).error === undefined
/** Without MuPDF (CI), pages are empty pictures. */
const drawer = async (_: string, pages: number[], to: string) => (pages.forEach((n) => writeFileSync(path.join(to, `${n}.jpg`), '')), true)

/** With a `model`: also keeps rulebooks, in a folder of its own, and asks it (support/model.ts) for the answers. */
export async function startApi(model?: Model, search?: Search, google?: Google, env: Record<string, string> = {}): Promise<AccountServer> {
  if (!postgres) throw new Error('Postgres is needed: brew install postgresql@17')
  const books = model && { RULEBOOK_DIR: mkdtempSync(path.join(tmpdir(), 'ackshually-web-')), INDEX_BOOKS: '0', ANTHROPIC_BASE_URL: model.base }
  const server = new AccountServer(await postgres.create(), { ADMIN_EMAILS: `${OWNER},${ADMIN}`, ...books, ...search?.env, ...google?.env, ...env }, undefined, { retryMs: [], ...search?.options, libraryLimiter: new RateLimiter(10_000), ...(hasTool ? {} : { drawer }) })
  if (books) process.on('exit', () => rmSync(books.RULEBOOK_DIR, { recursive: true, force: true }))
  return server.start()
}

/** Uploads rulebooks as the phone does; their ids. */
export function upload(api: AccountServer, token: string, pdfs: Uint8Array[]): Promise<string[]> {
  return Promise.all(
    pdfs.map(async (body) => {
      const r = await fetch(`${api.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body: body as BodyInit })
      if (!r.ok) throw new Error(`upload: ${r.status} ${await r.text()}`)
      return ((await r.json()) as { id: string }).id
    }),
  )
}

export async function save(api: AccountServer, token: string, changes: object): Promise<void> {
  const r = await api.call('POST', '/v1/library/changes', changes, token)
  if (r.status !== 200 || r.body.rejected.length) throw new Error(JSON.stringify(r.body))
}

/** A paid request some days ago, as the server keeps it. */
export function spend(api: AccountServer, client: string, use: Use, costUSD: number, daysAgo = 0): void {
  api.store.record({ client, use, status: 200, durationMs: 1, usage: emptyUsage(), costUSD })
  api.store.db.prepare(`UPDATE requests SET day = date('now', ?) WHERE id = (SELECT max(id) FROM requests)`).run(`-${daysAgo} days`)
}

/** A day Claude has read, and what it noted. */
export async function review(api: AccountServer, day: string, questions: number, notes: { user: string; turn: string; note: string }[]): Promise<void> {
  await api.query('INSERT INTO reviews (day, made, questions) VALUES ($1, now(), $2)', [day, questions])
  for (const [n, x] of notes.entries()) await api.query('INSERT INTO review_notes (day, user_id, turn_id, n, note) VALUES ($1, $2, $3, $4, $5)', [day, x.user, x.turn, n, x.note])
}

/** The web program, in this process, calling `api`. */
export async function startWeb(api: AccountServer, port = 0, host = '127.0.0.1'): Promise<{ base: string; stop(): Promise<void> }> {
  process.env.API_URL = api.base
  const [{ createRequestListener }, { router }] = await Promise.all([import('remix/node-fetch-server'), import('../../app/router.ts')])
  const server = http.createServer(createRequestListener((r) => router.fetch(r)))
  await new Promise<void>((r) => server.listen(port, host, r))
  return {
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop() {
      server.closeAllConnections()
      return new Promise((r) => server.close(() => r()))
    },
  }
}
