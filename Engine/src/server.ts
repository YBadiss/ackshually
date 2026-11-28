import { createHash } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { Turn } from './answer/contract.ts'
import { type ClaudeConfig, ClaudeProvider, RulebookCache } from './answer/provider.ts'
import { type BookRole, joinRulebooks, type RulebookContents } from './books/contents.ts'
import { matcherHighlighter, withHighlights } from './highlights.ts'
import { defaultSelectionOptions, type PageSelectionMode, type PageSelectionOptions } from './retrieval/pageIndex.ts'
import type { RulebookIndex } from './retrieval/rulebook.ts'

// A sketch of the engine behind HTTP, for web/Android clients: the client uploads its rulebooks once, then asks
// questions by reference and gets the answer and its highlights as one stream. Not the deployed `Server/` (no
// app tokens, limits or usage log yet); see README.
//
//   PUT  /v1/rulebooks            body: the PDF          → {"id": sha256, "pages": n}
//   POST /v1/answer               {books:[{id,title,role}], gameTitle, notInPlay?, question, history?, pages?}
//                                 → NDJSON: one engine event per line (answer events + "highlight")
//   POST /v1/highlight            {books, gameTitle, page, quote} → the match outcome (re-highlight, no model call)
//
// Answering and highlighting stay separate modules; this endpoint is the one place that composes them.

interface BookRef {
  id: string
  title: string
  role: BookRole
}

interface Store {
  pdfs: Map<string, Uint8Array>
  /** Joined documents by book ids + not-in-play, so a game's later questions reuse the parse and the bytes. */
  documents: Map<string, Promise<{ pdf: Uint8Array; contents: RulebookContents; rulebook: RulebookIndex }>>
}

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length
    if (size > max) throw new HttpError(413, 'request too large')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

const json = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

export function createEngineServer(config: ClaudeConfig, maxPDFBytes = 64 * 1024 * 1024): Server {
  const rulebooks = new RulebookCache(8)
  const provider = new ClaudeProvider(config, rulebooks)
  const store: Store = { pdfs: new Map(), documents: new Map() }

  const document = (books: BookRef[], gameTitle: string, notInPlay: string[]) => {
    if (!Array.isArray(books) || books.length === 0) throw new HttpError(400, 'books: at least one')
    const key = JSON.stringify([books.map((b) => [b.id, b.title, b.role]), gameTitle, notInPlay])
    let d = store.documents.get(key)
    if (!d) {
      d = (async () => {
        const sources = books.map((b) => {
          const pdf = store.pdfs.get(b.id)
          if (!pdf) throw new HttpError(404, `unknown rulebook ${b.id}: PUT it first`)
          return { title: b.title, role: b.role, pdf }
        })
        const joined = await joinRulebooks(sources, gameTitle, notInPlay)
        if (!joined) throw new HttpError(422, 'not a readable PDF')
        return { pdf: joined.pdf, contents: joined.contents, rulebook: await rulebooks.get(joined.pdf) }
      })()
      store.documents.set(key, d)
      d.catch(() => store.documents.delete(key))
    }
    return d
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = (req.url ?? '/').split('?')[0]
    if (req.method === 'GET' && path === '/health') return json(res, 200, { ok: true })
    if (req.method === 'PUT' && path === '/v1/rulebooks') {
      const pdf = new Uint8Array(await readBody(req, maxPDFBytes))
      const id = createHash('sha256').update(pdf).digest('hex')
      let rb: RulebookIndex
      try {
        rb = await rulebooks.get(pdf)
      } catch {
        throw new HttpError(422, 'not a readable PDF')
      }
      store.pdfs.set(id, pdf)
      return json(res, 200, { id, pages: rb.pageCount })
    }
    if (req.method === 'POST' && path === '/v1/highlight') {
      const b = JSON.parse((await readBody(req, 1 << 20)).toString('utf8'))
      const d = await document(b.books, b.gameTitle ?? '', b.notInPlay ?? [])
      if (typeof b.quote !== 'string' || !Number.isInteger(b.page)) throw new HttpError(400, 'page and quote required')
      return json(res, 200, d.rulebook.matcher.match(b.quote, b.page))
    }
    if (req.method === 'POST' && path === '/v1/answer') {
      const b = JSON.parse((await readBody(req, 1 << 20)).toString('utf8'))
      if (typeof b.question !== 'string' || !b.question.trim()) throw new HttpError(400, 'question required')
      const d = await document(b.books, b.gameTitle ?? '', b.notInPlay ?? [])
      const pages: PageSelectionMode =
        b.pages === 'auto' || typeof b.pages === 'object'
          ? { kind: 'automatic', options: defaultSelectionOptions(typeof b.pages === 'object' ? (b.pages as Partial<PageSelectionOptions>) : {}) }
          : { kind: 'full' }
      const history: Turn[] = Array.isArray(b.history) ? b.history : []
      const events = provider.answer({
        pdf: d.pdf,
        documentTitle: d.contents.gameTitle || b.books[0].title,
        question: b.question,
        history,
        pageSelection: pages,
        rulebook: d.rulebook,
        contents: d.contents.needsPromptNote ? d.contents : null,
      })
      res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' })
      let closed = false
      res.on('close', () => (closed = true))
      try {
        for await (const e of withHighlights(events, matcherHighlighter(d.rulebook.matcher))) {
          if (closed) break
          res.write(JSON.stringify(e) + '\n')
        }
      } catch (e) {
        res.write(JSON.stringify({ type: 'error', message: String(e) }) + '\n')
      }
      return void res.end()
    }
    throw new HttpError(404, 'not found')
  }

  return createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      if (res.headersSent) return void res.end()
      json(res, e instanceof HttpError ? e.status : e instanceof SyntaxError ? 400 : 500, { error: e instanceof Error ? e.message : String(e) })
    })
  })
}
