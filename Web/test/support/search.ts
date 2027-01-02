import { readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

import { type Inspector, mutoolInspector } from '../../../Server/src/find/finder.ts'

// A stand-in for Brave Search and the sites it finds: each name in `web` is a game's list of files. No key, no network.

const made = readFileSync('../evals/fixtures/fake-rulebook.pdf')

/** Titles and what's there: a rulebook, or a dead link. "slow": it takes a while. */
export type FakeWeb = Record<string, { title: string; dead?: boolean; slow?: boolean }[]>

export async function startSearch(web: FakeWeb, hasTool: boolean) {
  const asked: string[] = []
  const listen = async (s: http.Server) => (await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)), `http://127.0.0.1:${(s.address() as AddressInfo).port}`)
  const site = http.createServer((req, res) => {
    const [, game, n] = decodeURIComponent(req.url!).split('/')
    const f = web[game!]?.[parseInt(n!)]
    if (!f || f.dead) return void res.writeHead(404).end()
    setTimeout(() => res.end(Buffer.concat([made, Buffer.from(`\n%TITLE ${f.title}`)])), f.slow ? 700 : 0)
  })
  const at = await listen(site)
  const brave = http.createServer((req, res) => {
    const q = new URL(req.url!, at).searchParams.get('q')!
    asked.push(q)
    const game = Object.keys(web).find((g) => q.toLowerCase().startsWith(g.toLowerCase()))
    if (q.startsWith('broken')) return void res.writeHead(500).end()
    res.end(JSON.stringify({ web: { results: (game ? web[game]! : []).map((f, i) => ({ title: f.title, url: `${at}/${encodeURIComponent(game!)}/${i}.pdf` })) } }))
  })
  const base = await listen(brave)
  const real = mutoolInspector({ bin: 'mutool', memoryBytes: 0 })
  // The files are one made-up rulebook each time: the title keeps them from being taken for copies.
  const inspector: Inspector = async (pdf, dir) => {
    const title = readFileSync(pdf, 'latin1').split('%TITLE ')[1] ?? ''
    if (!hasTool) for (const n of [0, 1]) writeFileSync(path.join(dir, `${n}.jpg`), '')
    const read = hasTool ? await real(pdf, dir) : { pages: 4, texts: ['x'.repeat(300)] }
    return read && { ...read, texts: [...read.texts, title] }
  }
  return {
    asked,
    env: { BRAVE_API_KEY: 'k', BRAVE_BASE_URL: base, SEARCHES_PER_DAY: '1000', SEARCHES_PER_DAY_TOTAL: '1000' },
    options: { inspector, isAllowedAddress: () => true, rulebooks: [] },
    stop: () => [site, brave].forEach((s) => (s.closeAllConnections(), s.close())),
  }
}
export type Search = Awaited<ReturnType<typeof startSearch>>
