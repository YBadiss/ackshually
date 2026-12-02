import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { loadConfig, type Config } from '../src/config.ts'
import { checkURL, downloadPDF, FetchRefused, isPDF, isPublicAddress, matchesBook } from '../src/find/download.ts'
import { checkRow, RowLineParser } from '../src/find/rows.ts'
import { searchRequestBody, defaultSearchOptions } from '../src/find/search.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'

// Find Online (#57): the row checks, the SSRF guard, the PDF validator and both routes end to end, against a fake
// Anthropic upstream and a fake publisher site on loopback (no key, no network).

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const fixtureID = createHash('sha256').update(fixture).digest('hex')
const seen = JSON.stringify({ results: ['https://ledergames.com/pages/resources', 'https://cdn.shopify.com/s/files/root-law.pdf', 'https://boardgamegeek.com/boardgame/237182/root'] }).toLowerCase()
const row = (o: Record<string, unknown> = {}) => ({
  game: 'Root',
  title: 'Law of Root',
  role: 'core',
  url: 'https://cdn.shopify.com/s/files/root-law.pdf',
  kind: 'pdf',
  version: 'Oct 2025',
  language: 'en',
  isOfficial: true,
  isCurrent: true,
  note: null,
  ...o,
})

describe('search rows', () => {
  it('keeps an official row, with the domain taken from the URL', () => {
    const c = checkRow(row({ sourceDomain: 'ledergames.com' }), seen)
    assert.ok('row' in c)
    assert.equal(c.row.sourceDomain, 'cdn.shopify.com')
    assert.equal(c.row.downloadable, true)
    assert.equal(c.row.role, 'core')
    assert.equal(c.row.game, 'Root')
  })

  it('refuses rehosts, unseen hosts and non-web URLs', () => {
    const reason = (o: Record<string, unknown>, s = seen) => {
      const c = checkRow(row(o), s)
      return 'rejected' in c ? c.rejected : 'kept'
    }
    assert.equal(reason({ url: 'https://www.scribd.com/document/1/root' }, seen + 'scribd.com'), 'rehost')
    assert.equal(reason({ url: 'https://drive.google.com/file/d/x' }, seen + 'drive.google.com'), 'rehost')
    assert.equal(reason({ url: 'https://files.example.org/root.pdf' }), 'unseen host')
    assert.equal(reason({ url: 'https://www.calameo.com/read/1' }, seen + 'calameo.com'), 'rehost')
    assert.equal(reason({ url: 'https://fr.docplayer.fr/1-root.html' }, seen + 'docplayer.fr'), 'rehost')
    assert.equal(reason({ url: 'ftp://ledergames.com/root.pdf' }), 'not http(s)')
    assert.equal(reason({ url: 'https://user:pw@ledergames.com/root.pdf' }), 'credentials in url')
    assert.equal(reason({ title: '  ' }), 'no title')
    assert.equal(checkRow('nope', seen).hasOwnProperty('rejected'), true)
  })

  it("keeps a file on another site (a retailer, a rules site), official or not: information for the app, not a filter (#102)", () => {
    const shop = 'https://media.play-in.com/pdf/rules_games/root_vf_regles_fr.pdf'
    const official = checkRow(row({ url: shop, language: 'fr', note: "Matagot's file, hosted by Play-in" }), seen + 'media.play-in.com')
    assert.ok('row' in official)
    assert.equal(official.row.isOfficial, true)
    assert.equal(official.row.downloadable, true)
    assert.equal(official.row.sourceDomain, 'media.play-in.com')
    const fan = checkRow(row({ url: shop, isOfficial: false, note: 'Fan translation' }), seen + 'media.play-in.com')
    assert.ok('row' in fan)
    assert.equal(fan.row.isOfficial, false)
    assert.equal(fan.row.downloadable, true)
    const unsure = checkRow(row({ url: shop, isOfficial: 'yes' }), seen + 'media.play-in.com')
    assert.ok('row' in unsure)
    assert.equal(unsure.row.isOfficial, false)
  })

  it('makes BoardGameGeek a link, never a download', () => {
    const c = checkRow(row({ url: 'https://boardgamegeek.com/boardgame/237182/root', isOfficial: true, kind: 'pdf' }), seen)
    assert.ok('row' in c)
    assert.equal(c.row.downloadable, false)
    assert.equal(c.row.isOfficial, false)
  })

  it('flags old versions and reads role synonyms', () => {
    const c = checkRow(row({ role: 'Add-on', isCurrent: false, note: 'Sep 2024; a newer Oct 2025 version exists' }), seen)
    assert.ok('row' in c)
    assert.equal(c.row.role, 'add_on')
    assert.equal(c.row.isCurrent, false)
  })

  it('parses lines across deltas, skips prose, fences, bad JSON and duplicates', () => {
    const p = new RowLineParser()
    const text = ['I searched Leder Games.\n```json\n', JSON.stringify(row()), '\n{"title": "broken",\n', JSON.stringify(row()), '\n- ', JSON.stringify(row({ title: 'Learning to Play', url: 'https://ledergames.com/pages/resources' })), ',\n```'].join('')
    const out = [] as ReturnType<RowLineParser['push']>
    for (let i = 0; i < text.length; i += 7) out.push(...p.push(text.slice(i, i + 7), () => seen))
    out.push(...p.finish(() => seen))
    assert.deepEqual(out.map((r) => r.title), ['Law of Root', 'Learning to Play'])
    assert.deepEqual(p.rejected.map((r) => r.reason), ['bad json'])
  })

  it('keeps the last line without a newline, and breaks lines between tool calls', () => {
    const p = new RowLineParser()
    assert.deepEqual(p.push('Searching', () => seen), [])
    p.breakLine()
    p.push(JSON.stringify(row()), () => seen)
    assert.equal(p.finish(() => seen).length, 1)
  })

  it('builds the one request shape: capped web search and fetch, blocked rehosts', () => {
    const body = searchRequestBody('Azul', defaultSearchOptions({ apiKey: 'k' }), null)
    const tools = body.tools as Record<string, unknown>[]
    assert.deepEqual(tools.map((t) => t.type), ['web_search_20260209', 'web_fetch_20260209'])
    assert.ok((tools[0]!.max_uses as number) <= 8)
    assert.ok((tools[0]!.blocked_domains as string[]).includes('scribd.com'))
    assert.equal(body.model, 'claude-sonnet-5-5')
  })

  it('asks for the players\' language (#102), English when the client sends none', () => {
    const user = (language: string | null) => (searchRequestBody('Root', defaultSearchOptions({ apiKey: 'k' }), null, null, language).messages as { content: string }[])[0]!.content
    assert.equal(user('fr'), 'Game and expansions: Root\nLanguage: French (fr)')
    assert.equal(user(null), 'Game and expansions: Root\nLanguage: English (en)')
  })

  it("normalises a row's language: a region dropped, \"multi\" kept, anything else unknown", () => {
    const lang = (language: unknown) => (checkRow(row({ language }), seen) as { row: { language: string | null } }).row.language
    assert.equal(lang('fr-FR'), 'fr')
    assert.equal(lang('DE'), 'de')
    assert.equal(lang('multi'), 'multi')
    assert.equal(lang('French'), null)
    assert.equal(lang(null), null)
  })
})

describe('download guard', () => {
  it('knows public from private addresses', () => {
    for (const a of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a00:1', '64:ff9b::a00:1', 'nonsense']) {
      assert.equal(isPublicAddress(a), false, a)
    }
    for (const a of ['93.184.215.14', '1.1.1.1', '2606:4700:4700::1111', '::ffff:1.1.1.1']) assert.equal(isPublicAddress(a), true, a)
  })

  it('refuses non-web schemes, local names, private literals, odd ports and rehosts before connecting', () => {
    for (const u of ['file:///etc/passwd', 'ftp://example.com/x.pdf', 'gopher://x', 'http://localhost/x.pdf', 'http://printer.local/x', 'http://127.0.0.1/x.pdf', 'http://[::1]/x', 'http://[::ffff:127.0.0.1]/x', 'http://169.254.169.254/latest/meta-data', 'http://10.0.0.1/x', 'https://example.com:8443/x.pdf', 'https://u:p@example.com/x.pdf', 'https://www.scribd.com/x.pdf', 'not a url']) {
      assert.throws(() => checkURL(u), FetchRefused, u)
    }
    assert.equal(checkURL('https://ledergames.com/root.pdf').hostname, 'ledergames.com')
  })

  it('refuses a name that resolves to loopback (checked at connect time)', async () => {
    await assert.rejects(downloadPDF('http://localhost./x.pdf', { maxBytes: 1e6, maxRedirects: 2, timeoutMs: 5000 }), (e: FetchRefused) => e.userMessage === "Can't download from that address")
  })

  describe('against a fake publisher', () => {
    let site: Server
    let base: string
    const loopback = (a: string) => a === '127.0.0.1'
    const opts = { maxBytes: 200_000, maxRedirects: 2, timeoutMs: 2000, isAllowedAddress: loopback }
    before(async () => {
      site = createServer((req: IncomingMessage, res: ServerResponse) => {
        const path = req.url ?? '/'
        if (path === '/rules.pdf') return void res.end(fixture)
        if (path === '/hop') return void res.writeHead(302, { location: '/rules.pdf' }).end()
        if (path === '/loop') return void res.writeHead(302, { location: '/loop' }).end()
        if (path === '/inside') return void res.writeHead(302, { location: 'http://10.0.0.1/rules.pdf' }).end()
        if (path === '/meta') return void res.writeHead(301, { location: 'http://169.254.169.254/latest/meta-data' }).end()
        if (path === '/page') return void res.writeHead(200, { 'content-type': 'text/html' }).end('<html>' + 'x'.repeat(4000))
        if (path === '/big') {
          res.write('%PDF-1.7\n')
          return void res.end(Buffer.alloc(300_000))
        }
        if (path === '/blocked') return void res.writeHead(403, { 'cf-mitigated': 'challenge', 'content-type': 'text/html' }).end('<html>challenge')
        if (path === '/slow') return void setTimeout(() => res.end(fixture), 5000)
        res.writeHead(404).end()
      })
      await new Promise<void>((r) => site.listen(0, '127.0.0.1', r))
      base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`
    })
    after(() => site.close())

    const refused = (path: string, message: RegExp) => assert.rejects(downloadPDF(base + path, opts), (e: FetchRefused) => message.test(e.userMessage))

    it('downloads a PDF, following a redirect', async () => {
      const d = await downloadPDF(base + '/hop', opts)
      assert.deepEqual(d.bytes, fixture)
      assert.equal(d.finalURL, base + '/rules.pdf')
    })
    it('refuses a redirect to a private address', async () => {
      await refused('/inside', /Can't download/)
      await refused('/meta', /Can't download/)
    })
    it('caps redirects', () => refused('/loop', /Too many redirects/))
    it('refuses a web page', () => refused('/page', /Not a PDF/))
    it('refuses a file over the size cap', () => refused('/big', /Too big/))
    it('gives up on a slow site', () => refused('/slow', /took too long/))
    it('reports a missing file', () => refused('/gone', /gone/))
    it('says to open a bot-checked site in the browser', () =>
      assert.rejects(downloadPDF(base + '/blocked', opts), (e: FetchRefused) => e.openInBrowser && /Open it in Safari/.test(e.userMessage)))
    it('gives every refusal a stable code for the app to translate (#102)', async () => {
      const code = (path: string) => downloadPDF(base + path, opts).then(() => 'ok', (e: FetchRefused) => ({ code: e.code, params: e.params }))
      assert.deepEqual(await code('/page'), { code: 'not_pdf', params: {} })
      assert.deepEqual(await code('/gone'), { code: 'file_gone', params: {} })
      assert.deepEqual(await code('/blocked'), { code: 'site_blocked', params: {} })
      assert.deepEqual(await code('/loop'), { code: 'too_many_redirects', params: {} })
      const big = await code('/big')
      assert.equal(typeof big === 'object' && big.code, 'too_big')
      assert.equal(typeof big === 'object' && typeof big.params.maxMB, 'number')
    })
  })
})

describe('PDF checks', () => {
  it('reads the magic bytes', () => {
    assert.equal(isPDF(fixture), true)
    assert.equal(isPDF(new TextEncoder().encode('<!doctype html>')), false)
    assert.equal(isPDF(new TextEncoder().encode('\n\n%PDF-1.4')), true)
  })
  it('matches the book on its first pages or its file name', () => {
    assert.equal(matchesBook(['Power Grid Recharged'], '', 'https://x.com/files/PowerGrid_Recharged_EN.pdf'), true)
    assert.equal(matchesBook(['Root'], 'The Law of Root, a game of woodland might', 'https://x.com/a.pdf'), true)
    assert.equal(matchesBook(['Dune: Imperium'], '', 'https://x.com/dune-imperium-rulebook.pdf'), true)
    assert.equal(matchesBook(['Azul'], 'Welcome to Power Grid', 'https://x.com/rules.pdf'), false)
  })
})

// ── The routes ──────────────────────────────────────────────────────────────

const TOKEN = 'ack_test-token'
type SSE = Record<string, unknown>
const sse = (events: SSE[]) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')

/** A search that searches once, reads a page, pauses, then writes its rows (split mid-line) in the second turn. */
function searchTurns(site: string): string[] {
  const line = (o: Record<string, unknown>) => JSON.stringify(row(o)) + '\n'
  const rows =
    line({ title: 'Law of Root', url: `${site}/rules.pdf` }) +
    '{"title": "oops"\n' +
    line({ title: 'Root rehost', url: 'https://www.scribd.com/doc/1' }) +
    line({ title: 'Learning to Play (old)', url: `${site}/learning-2018.pdf`, isCurrent: false, note: '2018; a newer 2025 version exists' }) +
    line({ title: 'Root on BGG', url: 'https://boardgamegeek.com/boardgame/237182/root', kind: 'page', isOfficial: false })
  const first = sse([
    { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 2000, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'Publisher is Leder.' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: {} } },
    { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"query": "root rulebook' } },
    { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: ' pdf"}' } },
    { type: 'content_block_stop', index: 1 },
    { type: 'content_block_start', index: 2, content_block: { type: 'web_search_tool_result', tool_use_id: 'srv_1', content: [{ type: 'web_search_result', url: `${site}/resources`, title: 'Resources' }, { type: 'web_search_result', url: 'https://boardgamegeek.com/boardgame/237182/root', title: 'Root | BGG' }, { type: 'web_search_result', url: 'https://www.scribd.com/doc/1', title: 'Root rules' }] } },
    { type: 'content_block_stop', index: 2 },
    { type: 'content_block_start', index: 3, content_block: { type: 'server_tool_use', id: 'srv_2', name: 'web_fetch', input: { url: `${site}/resources` } } },
    { type: 'content_block_stop', index: 3 },
    { type: 'message_delta', delta: { stop_reason: 'pause_turn', container: { id: 'container_1' } }, usage: { input_tokens: 9000, output_tokens: 300, server_tool_use: { web_search_requests: 1 } } },
    { type: 'message_stop' },
  ])
  const second = sse([
    { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 9500, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    ...[0, 30, 95, 180, 260, 400].map((i, k, a) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: rows.slice(i, a[k + 1] ?? rows.length) } })),
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { input_tokens: 9500, output_tokens: 400 } },
    { type: 'message_stop' },
  ])
  return [first, second]
}

describe('find online routes', () => {
  let upstream: Server
  let site: Server
  let siteBase: string
  let app: Server
  let base: string
  let config: Config
  let store: Store
  let bodies: Record<string, unknown>[] = []
  let turns: string[] = []
  let upstreamStatus = 200
  let auth: Record<string, string> = {}

  before(async () => {
    site = createServer((req, res) => {
      if (req.url === '/rules.pdf') return void res.end(fixture)
      res.writeHead(200, { 'content-type': 'text/html' }).end('<html>' + 'x'.repeat(2000))
    })
    await new Promise<void>((r) => site.listen(0, '127.0.0.1', r))
    siteBase = `http://127.0.0.1:${(site.address() as AddressInfo).port}`
    upstream = createServer(async (req, res) => {
      let body = ''
      for await (const c of req) body += c
      bodies.push(JSON.parse(body))
      if (upstreamStatus !== 200) {
        res.writeHead(upstreamStatus, { 'content-type': 'application/json', 'retry-after': '9' })
        return void res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }))
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.end(turns.shift() ?? '')
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
    config = loadConfig({
      DEV_TOKENS: `test-phone:${hashToken(TOKEN)}`,
      ANTHROPIC_API_KEY: 'sk-ant-real',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
      OCR_WORKERS: '0',
    })
  })

  beforeEach(async () => {
    bodies = []
    turns = searchTurns(siteBase)
    upstreamStatus = 200
    store = new Store(':memory:')
    app?.close()
    app = createApp(config, store, { limiter: new RateLimiter(100), isAllowedAddress: (a) => a === '127.0.0.1' })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const s = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
    auth = { authorization: `Bearer ${((await s.json()) as { token: string }).token}`, 'content-type': 'application/json' }
  })

  after(() => {
    app.close()
    upstream.close()
    site.close()
  })

  const search = (body: unknown) => fetch(`${base}/v1/rulebooks/search`, { method: 'POST', headers: auth, body: JSON.stringify(body) })
  const fetchBook = (body: unknown) => fetch(`${base}/v1/rulebooks/fetch`, { method: 'POST', headers: auth, body: JSON.stringify(body) })

  it('streams checked rows, continues a paused turn, and counts the cost', async () => {
    const res = await search({ query: 'Root' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'application/x-ndjson')
    const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(events[0], { type: 'progress', stage: 'search', detail: 'root rulebook pdf' })
    // A tool input that came whole (dynamic filtering) is kept, not reset.
    assert.deepEqual(events[1], { type: 'progress', stage: 'read', detail: '127.0.0.1' })
    const rows = events.filter((e) => e.type === 'row').map((e) => e.row)
    // The bad JSON line and the rehost are dropped; the old version is flagged; BGG is a link.
    assert.deepEqual(rows.map((r) => r.title), ['Law of Root', 'Learning to Play (old)', 'Root on BGG'])
    assert.equal(rows[0].sourceDomain, '127.0.0.1')
    assert.equal(rows[1].isCurrent, false)
    assert.equal(rows[2].downloadable, false)
    assert.deepEqual(events.at(-1), { type: 'done', rows: 3 })

    // One request shape, built by the server; the second turn replays the first one's blocks.
    assert.equal(bodies.length, 2)
    const tools = bodies[0]!.tools as { type: string }[]
    assert.deepEqual(tools.map((t) => t.type), ['web_search_20260209', 'web_fetch_20260209'])
    const replay = (bodies[1]!.messages as { role: string; content: { type: string; input?: unknown; signature?: string }[] }[])[1]!
    assert.equal(replay.role, 'assistant')
    assert.deepEqual(replay.content.map((b) => b.type), ['thinking', 'server_tool_use', 'web_search_tool_result', 'server_tool_use'])
    assert.equal(bodies[1]!.container, 'container_1')
    assert.equal(replay.content[0]!.signature, 'sig')
    assert.deepEqual(replay.content[1]!.input, { query: 'root rulebook pdf' })
    // Both turns' tokens plus the search, against the client's daily spend.
    const expected = ((9000 + 9500) * 2 + (300 + 400) * 10) / 1e6 + 0.01
    assert.ok(Math.abs(store.spentToday('dev:test-phone') - expected) < 1e-9, String(store.spentToday('dev:test-phone')))
  })

  it("passes the players' language to the search, and refuses one that isn't a language code", async () => {
    const res = await search({ query: 'Root', language: 'fr-FR' })
    assert.equal(res.status, 200)
    await res.text()
    assert.match((bodies[0]!.messages as { content: string }[])[0]!.content, /Language: French \(fr\)$/)
    assert.equal((await search({ query: 'Root', language: 'français' })).status, 400)
  })

  it('refuses bad bodies and passes the API error through before any row', async () => {
    assert.equal((await search({ query: '' })).status, 400)
    assert.equal((await search({})).status, 400)
    assert.equal((await fetch(`${base}/v1/rulebooks/search`, { method: 'POST', headers: auth, body: '{nope' })).status, 400)
    upstreamStatus = 529
    const res = await search({ query: 'Azul' })
    assert.equal(res.status, 529)
    assert.equal(res.headers.get('retry-after'), '9')
    assert.equal((await res.json()).error.type, 'overloaded_error')
  })

  it('needs a session and stops at the daily cap', async () => {
    assert.equal((await fetch(`${base}/v1/rulebooks/search`, { method: 'POST', body: '{"query":"Azul"}' })).status, 401)
    assert.equal((await fetch(`${base}/v1/rulebooks/fetch`, { method: 'POST', body: '{"url":"https://x"}' })).status, 401)
    store.record({ client: 'dev:test-phone', status: 200, durationMs: 1, usage: { model: 'claude-sonnet-5-5', inputTokens: 0, outputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0 }, costUSD: 100 })
    assert.equal((await search({ query: 'Azul' })).status, 429)
  })

  it('downloads a ticked row, stores it by sha256 and returns the bytes', async () => {
    const res = await fetchBook({ url: `${siteBase}/rules.pdf`, game: 'Power Plant Rush', title: 'Rules' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'application/pdf')
    assert.equal(res.headers.get('x-rulebook-id'), fixtureID)
    assert.equal(res.headers.get('x-rulebook-pages'), '4')
    assert.equal(res.headers.get('x-rulebook-language'), 'en')
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), fixture)
    // Asking about it later needs no upload.
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 200)
  })

  const importBook = async (body: unknown) => {
    const res = await fetch(`${base}/v1/rulebooks/import`, { method: 'POST', headers: auth, body: JSON.stringify(body) })
    return { res, lines: (await res.text()).trim().split('\n').map((l) => JSON.parse(l)) }
  }

  it('imports a ticked row step by step: download, shrink, read, sorted, ready', async () => {
    const { res, lines } = await importBook({ url: `${siteBase}/rules.pdf`, game: 'Power Plant Rush', title: 'Rules', role: 'add_on' })
    assert.equal(res.headers.get('content-type'), 'application/x-ndjson')
    const steps = lines.map((l) => l.step)
    assert.deepEqual(steps.filter((s) => s !== 'download'), ['downloaded', 'shrink', 'read', 'sorted', 'ready'])
    assert.equal(lines.find((l) => l.step === 'downloaded').bytes, fixture.length)
    assert.equal(lines.find((l) => l.step === 'shrink').skipped, true, 'a small book is kept as it is')
    const sorted = lines.find((l) => l.step === 'sorted')
    assert.equal(sorted.role, 'add_on')
    assert.equal(sorted.game, 'Power Plant Rush')
    assert.equal(sorted.title, 'Rules')
    assert.ok(sorted.firstPages.length > 20, 'the first pages\' text, for the confirm step')
    const ready = lines.at(-1)
    assert.equal(ready.id, fixtureID)
    assert.equal(ready.pages, 4)
    assert.equal(sorted.language, 'en')
    assert.equal(ready.language, 'en')
    // The bytes are there for the app, and asking later needs no upload.
    const pdf = await fetch(`${base}/v1/rulebooks/${fixtureID}/pdf`, { headers: auth })
    assert.deepEqual(new Uint8Array(await pdf.arrayBuffer()), fixture)
  })

  it('reports where an import stopped, with the row\'s message', async () => {
    let { lines } = await importBook({ url: `${siteBase}/page`, game: 'Azul' })
    assert.deepEqual(lines.at(-1), { step: 'failed', at: 'download', code: 'not_pdf', params: {}, message: 'Not a PDF', openInBrowser: false })
    ;({ lines } = await importBook({ url: `${siteBase}/rules.pdf`, game: 'Azul', title: 'Azul Rulebook' }))
    assert.deepEqual(lines.at(-1), { step: 'failed', at: 'download', code: 'wrong_game', params: { game: 'Azul' }, message: "Doesn't look like Azul's rules", openInBrowser: false })
    ;({ lines } = await importBook({ url: 'http://10.0.0.1/rules.pdf', game: 'Azul' }))
    assert.equal(lines.at(-1).step, 'failed')
    assert.equal((await fetch(`${base}/v1/rulebooks/import`, { method: 'POST', headers: auth, body: '{}' })).status, 400)
  })

  it('fails a row with a short message: not a PDF, wrong book, private address', async () => {
    const msg = async (r: Response) => {
      const { error } = (await r.json()) as { error: { message: string; code?: string } }
      return { status: r.status, code: error.code, message: error.message }
    }
    assert.deepEqual(await msg(await fetchBook({ url: `${siteBase}/page`, game: 'Azul' })), { status: 422, code: 'not_pdf', message: 'Not a PDF' })
    assert.deepEqual(await msg(await fetchBook({ url: `${siteBase}/rules.pdf`, game: 'Azul', title: 'Azul Rulebook' })),
      { status: 422, code: 'wrong_game', message: "Doesn't look like Azul's rules" })
    assert.equal((await fetchBook({ url: 'http://10.0.0.1/rules.pdf', game: 'Azul' })).status, 400)
    assert.equal((await fetchBook({ url: 'file:///etc/passwd' })).status, 400)
    assert.equal((await fetchBook({})).status, 400)
  })
})
