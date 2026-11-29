import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { rasterize } from '../../Engine/src/ocr/rasterize.ts'
import { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'
import { hashToken } from '../src/auth.ts'
import { loadConfig } from '../src/config.ts'
import { createApp } from '../src/server.ts'
import { mutoolCommand, mutoolShrinker, type Shrinker, shrinkPDF } from '../src/shrink.ts'
import { RateLimiter, Store } from '../src/store.ts'

// Big rulebooks are shrunk on arrival, and only kept shrunk when every page reads the same.

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')
/** The fixture with 100 KB of comment after it: the same book, bigger (a stand-in for print-quality images). */
const big = new Uint8Array(Buffer.concat([fixture, Buffer.from('\n%' + 'x'.repeat(100_000) + '\n')]))
/** "Shrinks" `big` back to the fixture. */
const toFixture: Shrinker = async () => fixture

const index = (pages: string[]) => ({ pageCount: pages.length, pageTexts: pages }) as unknown as RulebookIndex
const parseAs = (pages: string[]) => async () => index(pages)

describe('shrinkPDF', () => {
  const original = index(['The first player', 'Effects'])
  const pdf = new Uint8Array(1000)
  const shrink = (shrinker: Shrinker | null, parse = parseAs(['The  first\nplayer', 'Effects']), aboveBytes = 100) =>
    shrinkPDF(pdf, original, { shrinker, aboveBytes, parse })

  it('keeps a small book, or every book when shrinking is off', async () => {
    assert.equal((await shrink(toFixture, undefined, 1000)).outcome, 'small')
    assert.equal((await shrink(null)).outcome, 'off')
  })

  it('keeps the original when the tool fails, gains little, or changes the words', async () => {
    assert.equal((await shrink(async () => null)).outcome, 'failed')
    assert.equal((await shrink(async () => new Uint8Array(950))).outcome, 'no gain')
    // Ghostscript's failure: ligatures dropped from the text layer.
    const lost = await shrink(async () => new Uint8Array(100), parseAs(['The rst player', 'Eects']))
    assert.equal(lost.outcome, 'text changed')
    assert.equal(lost.pdf, pdf)
    assert.equal((await shrink(async () => new Uint8Array(100), parseAs(['The first player']))).outcome, 'text changed')
    assert.equal((await shrink(async () => new Uint8Array(100), async () => { throw new Error('unreadable') })).outcome, 'failed')
  })

  it('keeps the smaller copy when every page reads the same (whitespace aside)', async () => {
    const s = await shrink(async () => new Uint8Array(100))
    assert.equal(s.outcome, 'shrunk')
    assert.equal(s.pdf.length, 100)
  })
})

describe('mutool command', () => {
  it('on Linux: capped memory, killed first when memory runs out; elsewhere as is', () => {
    const [cmd, argv] = mutoolCommand('mutool', ['clean', 'in.pdf', 'out.pdf'], 500 * 1024 * 1024, 'linux')
    assert.equal(cmd, '/bin/sh')
    assert.match(argv[1]!, /oom_score_adj/)
    assert.deepEqual(argv.slice(2), ['sh', String(500 * 1024), 'mutool', 'clean', 'in.pdf', 'out.pdf'])
    assert.deepEqual(mutoolCommand('mutool', ['clean'], 500 * 1024 * 1024, 'darwin'), ['mutool', ['clean']])
    assert.deepEqual(mutoolCommand('mutool', ['clean'], 0, 'linux'), ['mutool', ['clean']])
  })
})

const hasMutool = (() => {
  try {
    execFileSync('mutool', ['clean'], { stdio: 'pipe' })
  } catch (e) {
    return /subsample-dpi/.test(String((e as { stderr?: Buffer }).stderr ?? ''))
  }
  return false
})()

describe('mutool', { skip: hasMutool ? false : 'no mutool with image subsampling (brew install mupdf-tools)' }, () => {
  it('subsamples a 600 dpi scan, and leaves the text of a text PDF as it was', async () => {
    const shrinker = mutoolShrinker({ bin: 'mutool', dpi: 200, timeoutMs: 30_000, memoryBytes: 0 })
    const scan = await rasterize(fixture, 600)
    const scanned = await shrinkPDF(scan, await RulebookIndex.open(scan), { shrinker, aboveBytes: 0, parse: RulebookIndex.open })
    assert.equal(scanned.outcome, 'shrunk')
    assert.ok(scanned.pdf.length < scan.length / 2, `${scan.length} → ${scanned.pdf.length}`)

    const out = await shrinker(fixture)
    assert.ok(out)
    const [a, b] = [await RulebookIndex.open(fixture), await RulebookIndex.open(out)]
    assert.deepEqual(b.pageTexts, a.pageTexts)
  })

  it('a missing tool is a failure, not an error', async () => {
    assert.equal(await mutoolShrinker({ bin: 'no-such-mutool', dpi: 200, timeoutMs: 5000, memoryBytes: 0 })(fixture), null)
  })
})

describe('shrinking at the routes', () => {
  const TOKEN = 'ack_test-token'
  let app: Server
  let site: Server
  let base: string
  let siteBase: string
  let auth: Record<string, string> = {}

  before(async () => {
    site = createServer((_req, res) => void res.end(big))
    await new Promise<void>((r) => site.listen(0, '127.0.0.1', r))
    siteBase = `http://127.0.0.1:${(site.address() as AddressInfo).port}`
    const config = loadConfig({ DEV_TOKENS: `test-phone:${hashToken(TOKEN)}`, ANTHROPIC_API_KEY: 'sk-ant-real', OCR_WORKERS: '0', SHRINK_ABOVE_MB: '0.05' })
    app = createApp(config, new Store(':memory:'), {
      limiter: new RateLimiter(100),
      isAllowedAddress: (a) => a === '127.0.0.1',
      shrinker: toFixture,
    })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const s = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
    auth = { authorization: `Bearer ${((await s.json()) as { token: string }).token}` }
  })

  after(() => {
    app.close()
    site.close()
  })

  it('an upload is kept shrunk under the id of the bytes the app sent', async () => {
    const up = await (await fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: big })).json()
    assert.equal(up.id, sha256(big))
    assert.equal(up.pages, 4)
    assert.equal((await fetch(`${base}/v1/rulebooks/${sha256(big)}`, { method: 'HEAD', headers: auth })).status, 200)
    const kept = new Uint8Array(await (await fetch(`${base}/v1/rulebooks/${sha256(big)}/pdf`, { headers: auth })).arrayBuffer())
    assert.deepEqual(kept, fixture)
  })

  it('a Find Online download comes back shrunk, known by the copy\'s id', async () => {
    const res = await fetch(`${base}/v1/rulebooks/fetch`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ url: `${siteBase}/rules.pdf`, game: 'Power Plant Rush' }),
    })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('x-rulebook-id'), sha256(fixture))
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), fixture)
  })
})
