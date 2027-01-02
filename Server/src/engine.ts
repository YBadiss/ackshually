import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { type Answer, decodeAnswer, type Photo, type Turn } from '../../Engine/src/answer/contract.ts'
import { ClaudeProvider, defaultConfig, RulebookCache } from '../../Engine/src/answer/provider.ts'
import type { TokenUsage } from '../../Engine/src/answer/stream.ts'
import { type BookRole, joinRulebooks, type RulebookContents } from '../../Engine/src/books/contents.ts'
import { matcherHighlighter, withHighlights } from '../../Engine/src/highlights.ts'
import { defaultIndexOptions, defaultSelectionOptions, type PageSelectionMode } from '../../Engine/src/retrieval/pageIndex.ts'
import { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'
import { type BookIndex, bookIndexVersion, buildBookIndex } from '../../Engine/src/index/bookIndex.ts'
import { GameIndex, type Glossary, buildGlossary, glossaryVersion, mergeGlossaries } from '../../Engine/src/index/gameIndex.ts'
import type { ClaudeJSONConfig } from '../../Engine/src/index/claudeJSON.ts'
import { subjectUser } from './accounts.ts'
import type { BookArchive } from './bookArchive.ts'
import type { BookClaims } from './bookClaims.ts'
import { BookDisk } from './bookDisk.ts'
import { type MatchOutcome, QuoteMatcher } from '../../Engine/src/match/quoteMatcher.ts'
import type { OcrEngine } from '../../Engine/src/ocr/ocr.ts'
import type { Config } from './config.ts'
import { isReading, OcrQueue, type OcrStatus } from './ocr.ts'
import { PARTS_AT_ONCE, type Reading, RETRY_MS, secondsLeft, Turns } from './reading.ts'
import type { Use } from './spend.ts'
import { costUSD, emptyUsage, type Usage } from './usage.ts'
import { type PageDrawer, PagePictures } from './pagePictures.ts'
import { clip, SORT_PAGES, sortBooks, type SortFile, type SortGame } from './sort.ts'
import { type Shrinker, shrinkPDF } from './shrink.ts'
import { type BookLanguage, detectLanguage, languageCode } from './language.ts'
import type { Finder } from './find/finder.ts'
import { MAX_PHOTO_BYTES, MAX_PHOTOS, type Photos, sentPhotos } from './photos.ts'
import { SEARCH_USD } from './find/search.ts'

// The answer engine (Engine/) behind the app token: the app uploads a rulebook once and then asks by reference;
// the answer and its highlights come back as one stream. The server holds the API key; rulebooks are kept in
// memory for `rulebookTTLMinutes` after their last use, up to `rulebookCacheBytes` in all, and on disk
// (`rulebookDir`, bookDisk.ts) for `rulebookDiskDays`: a book that left memory comes back from disk. Each book gets
// a rule index once, after OCR, and answers go through it when every book in play has one (docs/index-report.md).
//
// Each book's language (#102: "fr", "multi", or null when unknown) is detected once from its text (language.ts), at
// upload, again after OCR when the text layer had too little text, and lazily on GET for a book
// kept from before; it's kept with the book's meta on disk. The engine doesn't use it: quotes are copied verbatim
// from the book, so they stay in its language. The answer is written in the app's language (`language` on
// /v1/answer, a line in the system prompt); without it (older apps), the prompt says nothing about language.
//
//   HEAD /v1/rulebooks/<sha256>   200 when the server has it (upload only what's missing), else 404; x-rulebook-language
//                                 when its language is known
//   GET  /v1/rulebooks/<sha256>   {id, present, ocr: {state, pages, done, firstPages?}, language}: the book's OCR progress
//                                 (S2) and language (#102); asking puts the book first in the OCR queue (it's the one on
//                                 screen)
//   GET  /v1/rulebooks/<sha256>/pdf  the book as the engine reads it: once OCR is done, the copy with the
//                                 invisible text layer (the app keeps it, for PDFKit search and selection). Takes a
//                                 Range, so the web version loads only the parts it shows
//   GET  /v1/rulebooks/<sha256>/pages     {pages: [{w, h}]}: the pages' sizes in points
//   GET  /v1/rulebooks/<sha256>/pages/<n> a picture of the page (JPEG), made ahead (pagePictures.ts); 0: a small one of the first
//   POST /v1/rulebooks/highlights {books, quotes: [{page, quote}]} → {outcomes}: where quotes of an answer given before
//                                 are, as in the answer's own "highlight" events (pages count through the books)
//   POST /v1/rulebooks/sort   {books: [{id, name}], games: [{id, title, books: [titles]}], game?} → {suggestions,
//                                 languages}: which game each new book belongs to (sort.ts). Waits for a scan's first pages
//   DELETE /v1/rulebooks/<sha256> the user removed the book: gives up the caller's claim (bookClaims.ts); the files, and
//                                 any OCR still running, go with the last claim
//   PUT  /v1/rulebooks            body: the PDF → {"id": sha256, "pages": n, "ocr": {…}, "language"}; a big one is kept shrunk
//                                 (shrink.ts) under the id of the bytes sent, like an OCR'd copy
//   POST /v1/rulebooks/find       {game, language} → NDJSON: {type: "found", id, title, site, pages, language, rank} for each PDF
//                                 found on the web, as it's ready, then {type: "done"} (find/finder.ts)
//   GET  /v1/rulebooks/found/<sha256>/<0|1>  the first page of one of them, small or big (JPEG); …/pdf: the file
//   POST /v1/rulebooks/found/<sha256>  keeps it, as if the caller had uploaded it; the same reply as PUT
//   POST /v1/answer               {books: [{id, title, role}], gameTitle, notInPlay?, question, photos? (JPEGs in base64), history? (last 10 kept; `photos`: earlier ones' ids),
//                                  pages?: "auto", language?: "fr" (the answer's, #102), spoken?: true (a short "spoken_answer" too), aloud?: boolean (asked out loud; without it, `spoken` means it: older apps), kinds?: true (the client knows
//                                  "needs_more" and steps' points)} → NDJSON, one engine event per line ("highlight" after each
//                                  evidence item; "error" if the stream fails after it started)
//   POST /v1/rulebooks/glossary   {books, gameTitle} → {terms: [...]}: the books' glossary terms (rulebook terms, then
//                                 table talk) for the app's voice input; [] until they are built (no model call)

export class HttpError extends Error {
  readonly status: number
  readonly type: string
  /** A stable code (and what its text needs) the app shows in its own language (#102); `message` is the English fallback. */
  readonly code?: string
  readonly params?: Record<string, string | number>
  constructor(status: number, type: string, message: string, o: { code?: string; params?: Record<string, string | number> } = {}) {
    super(message)
    this.status = status
    this.type = type
    this.code = o.code
    this.params = o.params
  }
}

/** Uploaded rulebooks by sha256, in memory, least recently used first out. A book's bytes can be replaced under
 *  the same id (its OCR'd copy); `version` counts the replacements. */
export class RulebookStore {
  private readonly entries = new Map<string, { pdf: Uint8Array; lastUsed: number; version: number }>()
  /** Called for each book dropped from memory (expired, evicted or deleted). */
  onDrop: (id: string) => void = () => {}
  /** Called when a book comes back from disk into memory. */
  onLoad: (id: string, pdf: Uint8Array) => void = () => {}
  /** Where books outlive memory; null: memory only. */
  disk: BookDisk | null = null
  private bytes = 0
  private readonly maxBytes: number
  private readonly ttlMs: number
  private readonly now: () => number

  constructor(maxBytes: number, ttlMs: number, now: () => number = Date.now) {
    this.maxBytes = maxBytes
    this.ttlMs = ttlMs
    this.now = now
  }

  get(id: string): Uint8Array | undefined {
    this.expire()
    const e = this.entries.get(id)
    if (!e) return this.load(id)
    e.lastUsed = this.now()
    this.entries.delete(id)
    this.entries.set(id, e)
    this.disk?.touch(id)
    return e.pdf
  }

  /** In memory or on disk, without loading it. */
  has(id: string): boolean {
    return this.entries.has(id) || (this.disk?.has(id) ?? false)
  }

  private load(id: string): Uint8Array | undefined {
    const pdf = this.disk?.readPDF(id)
    if (!pdf) return undefined
    this.remember(id, pdf)
    this.onLoad(id, pdf)
    return pdf
  }

  private remember(id: string, pdf: Uint8Array): void {
    this.entries.set(id, { pdf, lastUsed: this.now(), version: 0 })
    this.bytes += pdf.length
    while (this.bytes > this.maxBytes && this.entries.size > 1) this.drop(this.entries.keys().next().value!)
  }

  /** Keeps `pdf` under `id` (default: its own sha256; a shrunk upload keeps the id of the bytes the app sent). */
  put(pdf: Uint8Array, id: string = sha256(pdf)): string {
    if (!this.get(id)) {
      this.remember(id, pdf)
      this.disk?.writePDF(id, pdf)
    }
    return id
  }

  /** New bytes for a book the store has (its OCR'd copy); false when it was dropped meanwhile. */
  replace(id: string, pdf: Uint8Array): boolean {
    const e = this.entries.get(id)
    if (!e) return false
    this.bytes += pdf.length - e.pdf.length
    e.pdf = pdf
    e.version++
    this.disk?.writePDF(id, pdf)
    return true
  }

  version(id: string): number {
    return this.entries.get(id)?.version ?? -1
  }

  /** Nobody has the book any more: gone from memory and disk. */
  delete(id: string): boolean {
    const had = this.has(id)
    this.drop(id)
    this.disk?.delete(id)
    return had
  }

  get size(): number {
    return this.entries.size
  }

  private expire(): void {
    const cutoff = this.now() - this.ttlMs
    for (const [id, e] of this.entries) if (e.lastUsed < cutoff) this.drop(id)
  }

  private drop(id: string): void {
    const e = this.entries.get(id)
    if (!e) return
    this.bytes -= e.pdf.length
    this.entries.delete(id)
    this.onDrop(id)
  }
}

const sha256 = (pdf: Uint8Array): string => createHash('sha256').update(pdf).digest('hex')

interface BookRef {
  id: string
  title: string
  role: BookRole
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function books(v: unknown): BookRef[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) throw new HttpError(400, 'invalid_request_error', 'books: 1 to 12 books')
  return v.map((b) => {
    if (!isObj(b) || typeof b.id !== 'string' || !/^[0-9a-f]{64}$/.test(b.id) || typeof b.title !== 'string' || (b.role !== 'core' && b.role !== 'add_on')) {
      throw new HttpError(400, 'invalid_request_error', 'books: each needs id (sha256), title and role (core | add_on)')
    }
    return { id: b.id, title: b.title.slice(0, 200), role: b.role }
  })
}

function quoteList(v: unknown): { page: number; quote: string | null }[] {
  const ok = (q: unknown): q is { page: number; quote: string | null } => isObj(q) && Number.isInteger(q.page) && (q.quote === null || (typeof q.quote === 'string' && q.quote.length <= 4000))
  if (!Array.isArray(v) || v.length > 200 || !v.every(ok)) throw new HttpError(400, 'invalid_request_error', 'quotes: up to 200 of {page, quote}')
  return v
}

/** One range of `Range: bytes=…`, its end excluded; null for anything else (the whole file is then the right reply). */
export function byteRange(header: string | undefined, size: number): { start: number; end: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '')
  if (!m || (!m[1] && !m[2])) return null
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))
  const end = m[1] && m[2] ? Math.min(size, Number(m[2]) + 1) : size
  return start < end ? { start, end } : null
}

const strings = (v: unknown, name: string): string[] => {
  if (v === undefined) return []
  if (!Array.isArray(v) || v.length > 20 || v.some((s) => typeof s !== 'string' || s.length > 200)) throw new HttpError(400, 'invalid_request_error', `${name}: up to 20 short strings`)
  return v as string[]
}

/** The most recent turns sent upstream; older ones cost tokens and rarely matter. Same as Core's `AnswerRequest.maxHistoryTurns`. */
export const MAX_HISTORY_TURNS = 10
/** Past the cap, the oldest turns go this many at a time (Core's `historyDropStep`). */
export const HISTORY_DROP_STEP = 5

/** The turns kept of a session's `turns`: all up to `MAX_HISTORY_TURNS`, then the most recent 6 to 10, the first one
 *  moving every `HISTORY_DROP_STEP` questions so the prompt-cache prefix holds in between (a window sliding by one
 *  changed the start of the conversation every question). Same as Core's `AnswerRequest.keptHistory`. */
export function keptHistory<T>(turns: T[]): T[] {
  if (turns.length <= MAX_HISTORY_TURNS) return turns
  return turns.slice(Math.ceil((turns.length - MAX_HISTORY_TURNS) / HISTORY_DROP_STEP) * HISTORY_DROP_STEP)
}

/** The conversation so far, oldest first: `keptHistory` of it (older apps send every turn). */
async function history(v: unknown, photo: (id: string) => Promise<Photo | undefined>): Promise<Turn[]> {
  if (v === undefined) return []
  if (!Array.isArray(v)) throw new HttpError(400, 'invalid_request_error', 'history: an array of turns')
  return Promise.all(keptHistory(v).map(async (t) => {
    if (!isObj(t) || typeof t.question !== 'string' || typeof t.rawAssistantText !== 'string' || t.question.length > 2000 || t.rawAssistantText.length > 40_000) {
      throw new HttpError(400, 'invalid_request_error', 'history: each turn needs question and rawAssistantText')
    }
    let answer: Answer | null = null
    try {
      answer = t.answer ? decodeAnswer(t.answer) : null
    } catch {
      answer = null
    }
    const ids = Array.isArray(t.photos) ? t.photos.slice(0, MAX_PHOTOS).filter((id) => typeof id === 'string') : []
    const photos = (await Promise.all(ids.map(photo))).filter((p) => p !== undefined)
    return { question: t.question, photos, answer, rawAssistantText: t.rawAssistantText }
  }))
}

const countsPoints = (answer: unknown): boolean => ((answer as { steps?: { points?: number }[] } | null)?.steps ?? []).some((x) => x.points !== undefined)

export const engineUsage = (u: TokenUsage, model: string): Usage => ({
  model,
  inputTokens: u.inputTokens,
  outputTokens: u.outputTokens,
  cacheWrite5mTokens: u.cacheCreationInputTokens - u.cacheCreation1hInputTokens,
  cacheWrite1hTokens: u.cacheCreation1hInputTokens,
  cacheReadTokens: u.cacheReadInputTokens,
})

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const declared = Number(req.headers['content-length'] ?? 0)
  if (declared > max) throw new HttpError(413, 'request_too_large', 'Request is too large')
  const chunks: Buffer[] = []
  let size = 0
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length
    if (size > max) throw new HttpError(413, 'request_too_large', 'Request is too large')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

async function readJSON(req: IncomingMessage, max = 1 << 20): Promise<Record<string, unknown>> {
  try {
    const v = JSON.parse((await readBody(req, max)).toString('utf8'))
    if (!isObj(v)) throw new Error()
    return v
  } catch (e) {
    if (e instanceof HttpError) throw e
    throw new HttpError(400, 'invalid_request_error', 'Body is not a JSON object')
  }
}

/** Library changes (library.ts): the answer, after the session and game it belongs to. */
export type AnswerSave = Record<'games' | 'sessions' | 'turns', Record<string, unknown>[]>

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** The client read what was sent, or is gone. */
const drained = (res: ServerResponse): Promise<void> =>
  new Promise((resolve) => {
    const done = (): void => {
      res.off('drain', done).off('close', done)
      resolve()
    }
    if (res.destroyed) return resolve()
    res.on('drain', done).on('close', done)
  })

/** `save` in a question: where its answer goes in the asker's library. Checked before the answer is paid for. */
function saveTarget(v: unknown): { id: string; asked: string; session: Record<string, unknown>; game: Record<string, unknown> | null } | null {
  if (v === undefined || v === null) return null
  const item = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && UUID.test(String((x as { id?: unknown }).id))
  const s = v as Record<string, unknown>
  if (!item(s) || typeof s.asked !== 'string' || Number.isNaN(Date.parse(s.asked)) || !item(s.session) || (s.game != null && !item(s.game))) {
    throw new HttpError(400, 'invalid_request_error', 'save: {id, asked, session: {id, …}, game?: {id, …}}')
  }
  return { id: String(s.id).toLowerCase(), asked: s.asked, session: s.session, game: (s.game as Record<string, unknown> | undefined) ?? null }
}

/** How long a suggestion waits for scans to be read. */
const SORT_WAIT_MS = 45_000

function sortRequest(b: Record<string, unknown>): { files: { id: string; name: string }[]; games: SortGame[] } {
  const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
  const isFile = (f: unknown): f is { id: string; name: string } => isObj(f) && text(f.id, 64) && /^[0-9a-f]{64}$/.test(f.id) && text(f.name, 300)
  const isGame = (g: unknown): g is SortGame => isObj(g) && text(g.id, 64) && text(g.title, 300) && Array.isArray(g.books) && g.books.length <= 50 && g.books.every((t) => text(t, 300))
  const { books: files, games } = b
  if (!Array.isArray(files) || files.length < 1 || files.length > 30 || !files.every(isFile) || !Array.isArray(games) || games.length > 1000 || !games.every(isGame)) {
    throw new HttpError(400, 'invalid_request_error', 'books: 1 to 30 of {id, name}; games: [{id, title, books}]')
  }
  return { files, games }
}

export interface EngineDeps {
  config: Config
  /** Who has each book: it is kept until the last one removes it, or until it expires. */
  claims: BookClaims
  /** Called once per answer with what it cost (also when the client hung up: what was seen so far). */
  record: (r: { client: string; use: Use; status: number; durationMs: number; usage: Usage; costUSD: number }) => void
  log: (fields: Record<string, unknown>) => void
  /** OCR for pages without a text layer; null turns it off. */
  ocr?: OcrEngine | null
  /** Makes the archive that keeps accounts' books for good, on this disk; absent: no accounts. */
  archive?: (disk: BookDisk) => BookArchive
  /** Saves an answer to the account's library; absent: no accounts. */
  saveAnswer?: (client: string, changes: AnswerSave) => Promise<void>
  /** Keeps questions' photos; null or absent: no accounts, photos are used once. */
  photos?: Photos | null
  /** Shrinks big rulebooks on arrival (shrink.ts); null or absent: kept as they come. */
  shrinker?: Shrinker | null
  /** Draws pages for the web version (pagePictures.ts); null or absent: no pictures. */
  drawer?: PageDrawer | null
  /** Pauses between tries at reading a book the model didn't answer about; default `RETRY_MS`. */
  retryMs?: number[]
  /** Finds rulebooks on the web; null or absent: off. */
  finder?: Finder | null
}

/** A book's `.index.json`: its index for these bytes, and its glossary once built. */
interface KeptIndex {
  bytes: string
  index: BookIndex
  glossary?: Glossary
}

export class EngineRoutes {
  readonly rulebooks: RulebookStore
  readonly ocr: OcrQueue
  private readonly parsed = new RulebookCache(8)
  private readonly providers = new Map<string, ClaudeProvider>()
  private readonly documents = new Map<string, Promise<{ pdf: Uint8Array; contents: RulebookContents; rulebook: RulebookIndex }>>()
  private readonly deps: EngineDeps
  private readonly pictures: PagePictures | null
  private readonly matchers = new Map<string, QuoteMatcher>()
  /** Books on disk; null when the server keeps them in memory only. */
  readonly disk: BookDisk | null
  /** Accounts' books, for good; null without accounts or without a disk. */
  readonly archive: BookArchive | null
  /** Answers being written that will be saved, by client and id: they finish even when the client is gone. */
  private readonly saving = new Map<string, { stopped: boolean }>()
  private readonly answering = new Set<Promise<void>>()
  /** Rule indexes by book id (loaded from disk or built), and the books being indexed. */
  private readonly indexes = new Map<string, KeptIndex>()
  private readonly indexing = new Map<string, { since: number; done: Promise<void> }>()
  /** Books the model couldn't read, after every retry: until someone tries again. */
  private readonly failed = new Set<string>()
  private readonly parts = new Turns(PARTS_AT_ONCE)
  /** The indexed books waiting for their glossary, one at a time; the indexes don't wait for it. */
  private glossaryChain: Promise<void> = Promise.resolve()
  private readonly glossaryWanted = new Set<string>()
  private readonly hashes = new Map<string, { version: number; length: number; sha: string }>()
  private readonly gameIndexes = new WeakMap<RulebookIndex, { index: GameIndex; glossaries: number }>()
  /** Each book's detected language, once known (also on disk, in its meta). */
  private readonly languages = new Map<string, BookLanguage>()
  /** Books uploaded since the start (ids only), to tell a re-upload after expiry from a new book in the logs. */
  private readonly everSeen = new Set<string>()

  constructor(deps: EngineDeps, now: () => number = Date.now) {
    this.deps = deps
    this.pictures = deps.drawer ? new PagePictures(deps.drawer, deps.log) : null
    this.rulebooks = new RulebookStore(deps.config.rulebookCacheBytes, deps.config.rulebookTTLMinutes * 60_000, now)
    this.ocr = new OcrQueue({
      engine: deps.ocr ?? null,
      readers: 2,
      log: deps.log,
      // The OCR'd copy takes the upload's place; documents joined from the old bytes are rebuilt on next use.
      onDone: (id, pdf) => {
        const entry = this.bookIndex(id) && this.indexes.get(id)
        this.rulebooks.replace(id, pdf)
        // The same pages, now with their words: the index stands.
        if (entry) this.keepIndex(id, { ...entry, bytes: this.bytesHash(id, pdf) })
      },
      // Kept with the book, so a restart doesn't read it again; its glossary was waiting for the words.
      onFinished: (id, status) => {
        if (status.state !== 'failed') this.disk?.updateMeta(id, { ocr: status })
        void this.archive?.save(id)
        this.wantGlossary(id)
        // The OCR'd text can tell the language the upload's text layer couldn't.
        if (!this.languages.has(id)) void this.language(id)
      },
    })
    this.rulebooks.onDrop = (id) => {
      this.ocr.cancel(id)
      this.languages.delete(id)
      this.failed.delete(id)
    }
    const c = deps.config
    this.disk = c.rulebookDir ? new BookDisk(c.rulebookDir, c.rulebookDiskDays, now) : null
    this.rulebooks.disk = this.disk
    this.archive = (this.disk && deps.archive?.(this.disk)) ?? null
    // Back from disk: its OCR outcome as it was (or read it again), and its index if it has none yet.
    this.rulebooks.onLoad = (id, pdf) => {
      const meta = this.disk?.readMeta<{ ocr?: OcrStatus }>(id)
      if (meta?.ocr && this.ocr.enabled) this.ocr.restore(id, meta.ocr)
      else this.ocr.add(id, pdf)
      this.wantIndex(id)
    }
    if (this.disk) {
      const removed = this.disk.sweep((id) => this.archive?.mayExpire(id) ?? true)
      for (const id of removed) deps.claims.drop(id)
      if (removed.length) deps.log({ event: 'rulebook_swept', count: removed.length })
    }
  }

  /** The book's language (#102): kept, or detected from its text now and kept. Unknown (null) while OCR still has
   *  pages to read isn't kept: the OCR'd text decides. */
  async language(id: string): Promise<BookLanguage> {
    if (this.languages.has(id)) return this.languages.get(id)!
    const kept = this.disk?.readMeta<{ language?: BookLanguage }>(id)?.language
    if (kept !== undefined) {
      this.languages.set(id, kept)
      return kept
    }
    const pdf = this.rulebooks.get(id)
    if (!pdf) return null
    let found: BookLanguage
    try {
      found = detectLanguage((await this.parsed.get(pdf)).pageTexts)
    } catch {
      return null
    }
    const state = this.ocrStatus(id).state
    if (found !== null || (state !== 'checking' && state !== 'queued' && state !== 'reading')) {
      this.languages.set(id, found)
      this.disk?.updateMeta(id, { language: found })
      void this.archive?.save(id)
    }
    return found
  }

  // MARK: Rule index (docs/index-report.md)

  private get jsonConfig(): ClaudeJSONConfig {
    const c = this.deps.config
    return { apiKey: c.anthropicApiKey, baseURL: c.anthropicBaseURL, anthropicVersion: c.anthropicVersion, timeoutMs: 180_000 }
  }

  /** The book's index for its current bytes, if built, and its glossary if that is too. */
  private bookIndex(id: string): { index: BookIndex; glossary: Glossary | null } | null {
    const pdf = this.rulebooks.get(id)
    if (!pdf) return null
    let e = this.indexes.get(id)
    if (!e) {
      e = this.disk?.readIndex<KeptIndex>(id)
      if (e) this.indexes.set(id, e)
    }
    if (!e || e.index.version !== bookIndexVersion || e.bytes !== this.bytesHash(id, pdf)) return null
    return { index: e.index, glossary: e.glossary?.version === glossaryVersion ? e.glossary : null }
  }

  /** sha256 of the book's current bytes, hashed once per version (an OCR'd copy is a new version). */
  private bytesHash(id: string, pdf: Uint8Array): string {
    const v = this.rulebooks.version(id)
    const h = this.hashes.get(id)
    if (h && h.version === v && h.length === pdf.length) return h.sha
    const sha = sha256(pdf)
    this.hashes.set(id, { version: v, length: pdf.length, sha })
    return sha
  }

  /** Index the book when it has no index yet, then write its glossary. Side by side with its OCR: the model sees the
   *  scanned pages themselves. */
  private wantIndex(id: string): void {
    if (!this.deps.config.indexBooks || this.indexing.has(id)) return
    if (this.bookIndex(id)) return this.wantGlossary(id)
    this.failed.delete(id)
    const since = Date.now()
    const done = (async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          await this.buildIndex(id)
          return
        } catch (e) {
          this.deps.log({ event: 'book_index_failed', id: id.slice(0, 12), attempt: attempt + 1, error: String(e).slice(0, 300) })
          const pause = (this.deps.retryMs ?? RETRY_MS)[attempt]
          if (pause === undefined) return void this.failed.add(id)
          await new Promise((r) => setTimeout(r, pause).unref())
          if (!this.rulebooks.has(id)) return
        }
      }
    })().finally(() => {
      this.indexing.delete(id)
      this.wantGlossary(id)
    })
    this.indexing.set(id, { since, done })
  }

  /** Whether the book can be asked about yet. */
  private async reading(id: string): Promise<Reading> {
    const pdf = this.rulebooks.get(id)
    const pages = pdf ? (await this.parsed.get(pdf)).pageCount : 0
    const ready: Reading = { state: 'ready', pages, seconds: 0 }
    if (!this.deps.config.indexBooks) return ready
    const ocr = this.ocrStatus(id)
    const indexed = this.bookIndex(id) !== null
    if (indexed && !isReading(ocr)) return ready
    if (!indexed && this.failed.has(id)) return { state: 'failed', pages, seconds: 0 }
    if (!indexed) this.wantIndex(id)
    const since = (Date.now() - (this.indexing.get(id)?.since ?? Date.now())) / 1000
    return { state: 'reading', pages, seconds: secondsLeft({ pages, indexed, since, ocr }) }
  }

  private async buildIndex(id: string): Promise<void> {
    if (this.bookIndex(id)) return
    const pdf = this.rulebooks.get(id)
    if (!pdf) return
    const rb = await this.parsed.get(pdf)
    const index = await buildBookIndex({ ...this.jsonConfig, networkRetries: 2 }, pdf, rb.pageTexts, rb.pageTexts[0]?.trim().split('\n')[0]?.slice(0, 80) || 'rulebook', {
      concurrency: PARTS_AT_ONCE,
      turn: this.parts.take,
    })
    // Its words may have been added meanwhile (OCR): the same pages.
    const now = this.rulebooks.get(id)
    if (now) this.keepIndex(id, { bytes: this.bytesHash(id, now), index })
    const u = engineUsage(index.usage, index.model)
    const cost = costUSD(u)
    this.deps.record({ client: 'server:index', use: 'read', status: 200, durationMs: index.ms, usage: u, costUSD: cost })
    this.deps.log({ event: 'book_index', id: id.slice(0, 12), pages: index.pageCount, figures: index.pages.reduce((n, p) => n + p.figures.length, 0), durationMs: index.ms, costUSD: cost })
  }

  private keepIndex(id: string, entry: KeptIndex): void {
    this.indexes.set(id, entry)
    this.disk?.writeIndex(id, entry)
    void this.archive?.save(id)
  }

  /** Resolves when every book asked for is indexed and has its glossary (tests). */
  async indexed(): Promise<void> {
    while (this.indexing.size) await Promise.all([...this.indexing.values()].map((i) => i.done))
    await this.glossaryChain
  }

  private wantGlossary(id: string): void {
    // It starts from the book's first words: a scan's aren't there yet.
    if (this.glossaryWanted.has(id) || this.bookIndex(id)?.glossary !== null || isReading(this.ocrStatus(id))) return
    this.glossaryWanted.add(id)
    this.glossaryChain = this.glossaryChain.then(async () => {
      try {
        await this.buildGlossary(id)
      } catch (e) {
        this.deps.log({ event: 'glossary_failed', id: id.slice(0, 12), error: String(e).slice(0, 300) })
      } finally {
        this.glossaryWanted.delete(id)
      }
    })
  }

  private async buildGlossary(id: string): Promise<void> {
    const pdf = this.rulebooks.get(id)
    const book = this.bookIndex(id)
    if (!pdf || !book || book.glossary) return
    const entry = this.indexes.get(id)!
    const glossary = await buildGlossary(this.jsonConfig, (await this.parsed.get(pdf)).pageTexts, book.index)
    const u = engineUsage(glossary.usage, glossary.model)
    const cost = costUSD(u)
    this.deps.record({ client: 'server:index', use: 'read', status: 200, durationMs: glossary.ms, usage: u, costUSD: cost })
    this.deps.log({ event: 'glossary', id: id.slice(0, 12), entries: glossary.entries.length, durationMs: glossary.ms, costUSD: cost })
    // Indexed again meanwhile (OCR'd copy): that index gets its own.
    if (this.indexes.get(id) !== entry) return
    const kept: KeptIndex = { ...entry, glossary }
    this.keepIndex(id, kept)
  }

  /** The books' game index, when every book is indexed; with the glossaries built so far. */
  private async gameIndex(refs: BookRef[], d: { contents: RulebookContents; rulebook: RulebookIndex }): Promise<GameIndex | null> {
    if (!this.deps.config.indexBooks) return null
    const books = []
    for (const [i, r] of refs.entries()) {
      const book = this.bookIndex(r.id)
      if (!book || book.index.pageCount !== d.contents.parts[i]?.pageCount) {
        this.wantIndex(r.id)
        return null
      }
      if (!book.glossary) this.wantGlossary(r.id)
      books.push({ title: r.title, role: r.role, index: book.index, glossary: book.glossary?.entries ?? null })
    }
    const glossaries = books.filter((b) => b.glossary).length
    const cached = this.gameIndexes.get(d.rulebook)
    if (cached?.glossaries === glossaries) return cached.index
    // Per joined document (a new one when a book's bytes change): built again as its glossaries arrive.
    const index = new GameIndex(d.rulebook, d.contents, books)
    this.gameIndexes.set(d.rulebook, { index, glossaries })
    return index
  }

  /** `pdf`, or its shrunk copy when it's big (parsed either way; the original must already parse). */
  private async shrink(pdf: Uint8Array, rulebook: RulebookIndex, client: string) {
    const c = this.deps.config
    const started = Date.now()
    const s = await shrinkPDF(pdf, rulebook, { shrinker: this.deps.shrinker ?? null, aboveBytes: c.shrinkAboveBytes, parse: (p) => this.parsed.get(p) })
    if (s.outcome !== 'small') this.deps.log({ event: 'shrink', client, outcome: s.outcome, bytes: pdf.length, keptBytes: s.pdf.length, durationMs: Date.now() - started })
    return s
  }

  private ocrStatus(id: string): OcrStatus {
    return this.ocr.status(id)
  }

  private provider(model: string): ClaudeProvider {
    let p = this.providers.get(model)
    if (!p) {
      const c = this.deps.config
      p = new ClaudeProvider(
        defaultConfig({ kind: 'apiKey', key: c.anthropicApiKey }, { model, baseURL: c.anthropicBaseURL, maxTokens: Math.min(16000, c.maxTokens) }),
        this.parsed,
      )
      this.providers.set(model, p)
    }
    return p
  }

  /** The books joined (one book: its own bytes), parsed once per set and reused for the game's next questions. */
  private document(refs: BookRef[], gameTitle: string, notInPlay: string[]) {
    const key = JSON.stringify([refs.map((b) => [b.id, this.rulebooks.version(b.id), b.title, b.role]), gameTitle, notInPlay])
    const pdfs = refs.map((b) => {
      const pdf = this.rulebooks.get(b.id)
      if (!pdf) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${b.id}: upload it first`)
      return pdf
    })
    let d = this.documents.get(key)
    if (!d) {
      d = (async () => {
        const joined = await joinRulebooks(refs.map((b, i) => ({ title: b.title, role: b.role, pdf: pdfs[i]! })), gameTitle, notInPlay)
        if (!joined) throw new HttpError(422, 'invalid_request_error', 'Not a readable PDF')
        if (pdfs.length === 1) return { pdf: joined.pdf, contents: joined.contents, rulebook: await this.parsed.get(joined.pdf) }
        // The books were parsed when they arrived: their pages, end to end, are the joined document's.
        const parts = await Promise.all(pdfs.map((p) => this.parsed.get(p)))
        return { pdf: joined.pdf, contents: joined.contents, rulebook: new RulebookIndex(joined.pdf, parts.flatMap((r) => r.pages)) }
      })()
      this.documents.set(key, d)
      if (this.documents.size > 16) this.documents.delete(this.documents.keys().next().value!)
      d.catch(() => this.documents.delete(key))
    }
    return d
  }

  /** Finds quotes in the books' pages, end to end: the pages an answer's evidence counts in. */
  private async matcher(refs: BookRef[]): Promise<QuoteMatcher> {
    const pdfs = refs.map((r) => this.rulebooks.get(r.id))
    const key = refs.map((r) => `${r.id} ${this.rulebooks.version(r.id)}`).join()
    let m = this.matchers.get(key)
    if (!m) {
      const parts = await Promise.all(pdfs.map((p) => this.parsed.get(p!)))
      m = new QuoteMatcher(parts.flatMap((r) => r.pages))
      this.matchers.set(key, m)
      if (this.matchers.size > 8) this.matchers.delete(this.matchers.keys().next().value!)
    }
    return m
  }

  /** Resolves when the answers under way and what's being saved are done. */
  async settled(): Promise<void> {
    await Promise.allSettled(this.answering)
    await this.archive?.settled()
  }

  /**
   * Whether the client can use the book, which is then in memory or on disk. For an account, only a book it has (it
   * uploaded it once), back from the archive when the disk has forgotten it: to anyone else, the server doesn't say it
   * has the book. For a developer token, any book that's here.
   */
  private async open(id: string, client: string): Promise<boolean> {
    if (!this.archive || !subjectUser(client)) return this.rulebooks.has(id)
    if (!(await this.archive.has(id, client))) return false
    const here = this.rulebooks.has(id)
    if (!here && !(await this.archive.restore(id))) return false
    // Back from the archive: it's this account's, not a book from before claims.
    this.deps.claims.add(id, client, here)
    return true
  }

  /** The caller has the book, without bringing it here. */
  private async mayRead(id: string, client: string): Promise<boolean> {
    return this.archive && subjectUser(client) ? this.archive.has(id, client) : this.rulebooks.has(id)
  }

  private async opened(id: string, client: string): Promise<Uint8Array> {
    const pdf = (await this.open(id, client)) ? this.rulebooks.get(id) : undefined
    if (!pdf) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${id}: upload it first`)
    return pdf
  }

  /** `{pages: [{w, h}]}`, kept with the pictures: a book opens in the browser without being read here again. */
  private pageSizes(id: string, client: string): Promise<string> {
    return this.sizes(id, () => this.opened(id, client))
  }

  private async sizes(id: string, read: () => Promise<Uint8Array> | Uint8Array): Promise<string> {
    const kept = this.disk && join(this.disk.picturesDir(id), 'sizes.json')
    if (kept && existsSync(kept)) return readFile(kept, 'utf8')
    const { pages } = await this.parsed.get(await read())
    const sizes = JSON.stringify({ pages: pages.map((p) => ({ w: p.width, h: p.height })) })
    if (kept && this.disk!.has(id)) {
      await mkdir(this.disk!.picturesDir(id), { recursive: true })
      await writeFile(kept, sizes)
    }
    return sizes
  }

  /** The pictures of a book that's here, before anyone opens it. Doesn't count as a use of the book. */
  private async drawAhead(id: string): Promise<void> {
    const disk = this.disk
    if (!disk?.has(id) || !this.pictures) return
    try {
      const { pages } = JSON.parse(await this.sizes(id, () => disk.read(id, '.pdf')!)) as { pages: unknown[] }
      await this.pictures.ahead({ id, pdf: disk.file(id), dir: disk.picturesDir(id), pageCount: pages.length })
    } catch (e) {
      this.deps.log({ event: 'pages_failed', id: id.slice(0, 12), error: String(e).slice(0, 300) })
    }
  }

  /** At the start: the books that came before their pictures were made ahead, one at a time. */
  async drawAllAhead(): Promise<void> {
    if (this.pictures) for (const id of this.disk?.ids() ?? []) await this.drawAhead(id)
  }

  private async sendPicture(res: ServerResponse, id: string, page: number, client: string): Promise<void> {
    const dir = this.disk?.picturesDir(id)
    let file = dir && this.pictures?.drawn(dir, page)
    if (!file && dir && this.pictures) {
      await this.opened(id, client)
      const book = { id, pdf: this.disk!.file(id), dir }
      file = page === 0 ? await this.pictures.cover(book) : await this.pictures.get({ ...book, pageCount: (JSON.parse(await this.pageSizes(id, client)) as { pages: unknown[] }).pages.length }, page)
    }
    if (!file) throw new HttpError(404, 'not_found_error', 'No picture of this page')
    const jpeg = await readFile(file)
    res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': String(jpeg.length), 'cache-control': 'private, max-age=31536000, immutable' })
    res.end(jpeg)
  }

  /** `sent` is the hash of the server's own copy of the book: whoever has those bytes got them as someone who has the book. */
  private async isCopy(id: string, sent: string): Promise<boolean> {
    if (!this.rulebooks.has(id)) await this.archive?.restore(id)
    const kept = this.rulebooks.get(id)
    return kept !== undefined && this.bytesHash(id, kept) === sent
  }

  /** Gives up the client's claim on a book; its files here go with the last one. An account still has it (archive). */
  private release(id: string, client: string): void {
    if (!this.deps.claims.release(id, client, this.rulebooks.has(id))) return
    this.rulebooks.delete(id)
    this.languages.delete(id)
  }

  /** The client is gone (a deleted account): gives up all its books. */
  releaseAll(client: string): void {
    for (const id of this.deps.claims.of(client)) this.release(id, client)
    this.deps.finder?.forget(client)
    void this.archive?.forget(client)
  }

  /** Keeps a PDF that arrived (uploaded, or found on the web) as the client's book. `as`: the book it says it is. */
  private async keep(pdf: Uint8Array, client: string, o: { as?: string; started: number }): Promise<{ id: string; pages: number; ocr: OcrStatus; language: BookLanguage }> {
    const { as, started } = o
    const receivedMs = Date.now() - started
    // The app knows the book by the sha256 of what it first sent, whatever the server keeps. A device that only has
    // the server's copy (OCR'd) names the book (`PUT /v1/rulebooks/<id>`).
    const sent = sha256(pdf)
    const id = as ?? sent
    if (id !== sent && !(await this.open(id, client)) && !(await this.isCopy(id, sent))) {
      throw new HttpError(409, 'invalid_request_error', "These bytes aren't this book's", { code: 'other_book' })
    }
    // Kept from before: that copy is already shrunk and read (OCR). Without the database, it's processed again.
    if (this.archive && subjectUser(client) && !this.rulebooks.has(id) && (await this.archive.restore(id).catch(() => false))) this.deps.claims.add(id, client, false)
    let kept = this.rulebooks.get(id)
    let pages: number
    if (kept) {
      this.deps.claims.add(id, client, true)
      pages = (await this.parsed.get(kept)).pageCount
    } else {
      let rulebook: RulebookIndex
      try {
        rulebook = await this.parsed.get(pdf)
      } catch {
        throw new HttpError(422, 'invalid_request_error', 'Not a readable PDF')
      }
      // Claimed before the slow part: a DELETE that comes during it counts, and the book isn't kept.
      this.deps.claims.add(id, client, this.rulebooks.has(id))
      const s = await this.shrink(pdf, rulebook, client)
      kept = s.pdf
      pages = s.rulebook.pageCount
      if (this.deps.claims.claimed(id)) this.rulebooks.put(kept, id)
    }
    const known = this.everSeen.has(id)
    this.everSeen.add(id)
    if (this.rulebooks.has(id)) {
      this.ocr.add(id, kept)
      this.wantIndex(id)
      void this.drawAhead(id)
    }
    const language = await this.language(id)
    // The reply says the book is safe, unless the database is down: then it's saved later (`catchUp`).
    if (this.archive && subjectUser(client)) await this.archive.save(id)
    // receivedMs: the upload itself (the body arriving); durationMs adds parsing and shrinking. known: the server
    // had this book before (expired or restarted since), so the app sent it again.
    this.deps.log({ event: 'rulebook', client, id: id.slice(0, 12), bytes: pdf.length, keptBytes: kept.length, pages, receivedMs, durationMs: Date.now() - started, known, language })
    return { id, pages, ocr: this.ocrStatus(id), language }
  }

  /** Looks for a game's rulebooks (our list, then the web), and sends each one that opens. */
  private async find(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const finder = this.deps.finder
    if (!finder) throw new HttpError(404, 'not_found_error', 'Not found')
    const b = await readJSON(req)
    const game = typeof b.game === 'string' ? b.game.trim() : ''
    const language = languageCode(b.language)
    if (!game || game.length > 100 || !language) throw new HttpError(400, 'invalid_request_error', 'game: 1 to 100 characters; language: "en"')
    const abort = new AbortController()
    res.on('close', () => abort.abort())
    const started = Date.now()
    const send = (line: object): void => {
      if (!res.headersSent) res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
      if (!res.destroyed) res.write(`${JSON.stringify(line)}\n`)
    }
    let status = 200
    let searched = false
    try {
      ;({ searched } = await finder.find(client, game, language, (f) => send({ type: 'found', ...f }), abort.signal))
      send({ type: 'done' })
      res.end()
    } catch (e) {
      status = e instanceof HttpError ? e.status : 500
      if (!abort.signal.aborted && status >= 500) this.deps.log({ event: 'find_failed', client, error: String((e as Error).message ?? e).slice(0, 300) })
      if (!res.headersSent) throw e
      send({ type: 'error', code: 'search_failed' })
      res.end()
    } finally {
      // A game on our own list costs nothing.
      if (searched) this.deps.record({ client, use: 'find', status, durationMs: Date.now() - started, usage: { ...emptyUsage(), model: 'brave-search' }, costUSD: SEARCH_USD })
    }
  }

  /** Handles an engine route for an authenticated client; false when the path isn't one. */
  async handle(req: IncomingMessage, res: ServerResponse, path: string, client: string): Promise<boolean> {
    const head = /^\/v1\/rulebooks\/([0-9a-f]{64})$/.exec(path)
    if ((req.method === 'HEAD' || req.method === 'GET') && head) {
      const id = head[1]!
      const has = (await this.open(id, client)) && this.rulebooks.get(id) !== undefined
      // The app checks with HEAD before it uploads, and skips the upload when the book is here.
      if (has && req.method === 'HEAD') this.deps.claims.add(id, client, true)
      else if (has) this.deps.claims.keep(id, client)
      if (has && req.method === 'GET') this.ocr.want(id)
      if (!has && req.method === 'HEAD') this.deps.log({ event: 'rulebook_missing', client, id: id.slice(0, 12), known: this.everSeen.has(id) })
      // A book kept from before languages were detected gets one now (the app asks after it opens a game).
      const language = has ? await this.language(id) : null
      res.writeHead(has ? 200 : 404, { 'content-type': 'application/json', ...(language ? { 'x-rulebook-language': language } : {}) })
      res.end(req.method === 'GET' ? JSON.stringify({ id, present: has, ...(has ? { ocr: this.ocrStatus(id), language, reading: await this.reading(id) } : {}) }) : undefined)
      return true
    }
    const again = /^\/v1\/rulebooks\/([0-9a-f]{64})\/read$/.exec(path)
    if (req.method === 'POST' && again) {
      const id = again[1]!
      if (!(await this.open(id, client))) throw new HttpError(404, 'not_found_error', 'Unknown rulebook')
      this.failed.delete(id)
      this.wantIndex(id)
      res.writeHead(204)
      res.end()
      return true
    }
    if (req.method === 'DELETE' && head) {
      // An account's book that isn't saved yet (the database is down) stays until it is.
      if (!subjectUser(client) || (this.archive?.mayExpire(head[1]!) ?? true)) this.release(head[1]!, client)
      res.writeHead(204)
      res.end()
      return true
    }
    const file = /^\/v1\/rulebooks\/([0-9a-f]{64})\/pdf$/.exec(path)
    if (req.method === 'GET' && file) {
      const pdf = (await this.open(file[1]!, client)) ? this.rulebooks.get(file[1]!) : undefined
      if (!pdf) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${file[1]}: upload it first`)
      this.deps.claims.keep(file[1]!, client)
      // Its bytes change when it's OCR'd: the web version's parts must all be of the same file.
      const etag = `"${this.bytesHash(file[1]!, pdf).slice(0, 32)}"`
      const headers = { 'content-type': 'application/pdf', 'accept-ranges': 'bytes', etag, 'x-ocr-state': this.ocrStatus(file[1]!).state }
      const part = !req.headers['if-range'] || req.headers['if-range'] === etag ? byteRange(req.headers.range, pdf.length) : null
      if (part) {
        res.writeHead(206, { ...headers, 'content-length': String(part.end - part.start), 'content-range': `bytes ${part.start}-${part.end - 1}/${pdf.length}` })
        res.end(pdf.subarray(part.start, part.end))
        return true
      }
      res.writeHead(200, { ...headers, 'content-length': String(pdf.length) })
      res.end(pdf)
      return true
    }
    const page = /^\/v1\/rulebooks\/([0-9a-f]{64})\/pages(?:\/(\d{1,4}))?$/.exec(path)
    if (req.method === 'GET' && page) {
      const id = page[1]!
      if (!(await this.mayRead(id, client))) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${id}: upload it first`)
      if (page[2]) await this.sendPicture(res, id, Number(page[2]), client)
      else {
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        res.end(await this.pageSizes(id, client))
      }
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/highlights') {
      const b = await readJSON(req)
      const refs = books(b.books)
      const quotes = quoteList(b.quotes)
      const open = await Promise.all(refs.map((r) => this.open(r.id, client)))
      const missing = refs[open.indexOf(false)]
      if (missing) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${missing.id}: upload it first`)
      const matcher = await this.matcher(refs)
      const outcomes: (MatchOutcome | null)[] = quotes.map((q) => (q.quote ? matcher.match(q.quote, q.page) : null))
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ outcomes }))
      return true
    }
    if (req.method === 'PUT' && (head || path === '/v1/rulebooks')) {
      const started = Date.now()
      const pdf = new Uint8Array(await readBody(req, this.deps.config.maxPDFBytes))
      const reply = await this.keep(pdf, client, { as: head?.[1], started })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(reply))
      return true
    }
    if (path === '/v1/rulebooks/find' && req.method === 'POST') {
      await this.find(req, res, client)
      return true
    }
    const found = /^\/v1\/rulebooks\/found\/([0-9a-f]{64})(?:\/(0|1|pdf))?$/.exec(path)
    if (found && (req.method === 'POST' ? !found[2] : req.method === 'GET' && found[2])) {
      const [, id, part] = found as unknown as [string, string, string | undefined]
      const bytes = part === '0' || part === '1' ? await this.deps.finder?.picture(client, id, Number(part)) : await this.deps.finder?.pdf(client, id)
      if (!bytes) throw new HttpError(404, 'not_found_error', 'Search again', { code: 'search_again' })
      if (part) {
        res.writeHead(200, { 'content-type': part === 'pdf' ? 'application/pdf' : 'image/jpeg', 'content-length': String(bytes.length), 'cache-control': 'private, max-age=1800' })
        res.end(bytes)
      } else {
        const reply = await this.keep(new Uint8Array(bytes), client, { started: Date.now() })
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify(reply))
      }
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/sort') {
      const reply = await this.sort(await readJSON(req), client)
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(reply))
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/glossary') {
      const b = await readJSON(req)
      const refs = books(b.books)
      const open = await Promise.all(refs.map((r) => this.open(r.id, client)))
      const known = !subjectUser(client) || open.every(Boolean)
      const entries = known ? mergeGlossaries(refs.map((r) => ({ role: r.role, glossary: this.bookIndex(r.id)?.glossary?.entries }))) : []
      const terms = [...new Set([...entries.map((e) => e.means), ...entries.flatMap((e) => e.says)])]
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ terms }))
      return true
    }
    if (req.method === 'POST' && path === '/v1/answer') {
      const done = this.answer(req, res, client)
      this.answering.add(done)
      try {
        await done
      } finally {
        this.answering.delete(done)
      }
      return true
    }
    // The person stopped it: unlike a lost connection, it ends here and isn't saved.
    if (req.method === 'POST' && path === '/v1/answer/stop') {
      const { id } = await readJSON(req)
      const run = this.saving.get(`${client} ${String(id).toLowerCase()}`)
      if (run) run.stopped = true
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ stopped: run !== undefined }))
      return true
    }
    return false
  }

  /** Suggests the game of each new book, on its name and first pages. */
  private async sort(b: Record<string, unknown>, client: string): Promise<{ suggestions: unknown[]; languages: Record<string, BookLanguage | null> }> {
    const { files: asked, games } = sortRequest(b)
    const until = Date.now() + SORT_WAIT_MS
    const files = await Promise.all(
      asked.map(async ({ id, name }): Promise<SortFile> => {
        await this.opened(id, client)
        this.ocr.want(id)
        // A scan has no words until the server has read them; one it can't read in time goes by its name.
        const unread = (): boolean => {
          const s = this.ocrStatus(id)
          return s.firstPages === undefined && (s.state === 'checking' || s.state === 'queued' || s.state === 'reading')
        }
        while (unread() && Date.now() < until) await new Promise((r) => setTimeout(r, 200))
        const { pageCount, pageTexts } = await this.parsed.get(await this.opened(id, client))
        return { id, name, pageCount, text: clip(this.ocrStatus(id).firstPages || pageTexts.slice(0, SORT_PAGES).join('\n')) }
      }),
    )
    const c = this.deps.config
    const r = await sortBooks({ ...this.jsonConfig, timeoutMs: 30_000 }, [...c.sortModels][0]!, c.sortMaxTokens, files, games, typeof b.game === 'string' ? b.game : undefined).catch((e: unknown) => {
      this.deps.log({ event: 'sort_failed', client, error: String(e).slice(0, 300) })
      throw new HttpError(502, 'api_error', 'No suggestion', { code: 'no_suggestion' })
    })
    const u = engineUsage(r.usage, r.model)
    const cost = costUSD(u)
    this.deps.record({ client, use: 'find', status: 200, durationMs: r.ms, usage: u, costUSD: cost })
    this.deps.log({ event: 'sort', client, books: files.length, durationMs: r.ms, costUSD: cost })
    return { suggestions: r.value, languages: Object.fromEntries(await Promise.all(files.map(async (f) => [f.id, await this.language(f.id)] as const))) }
  }

  private async answer(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const started = Date.now()
    // Its photos in base64, and what a question without any can hold.
    const b = await readJSON(req, 2 * MAX_PHOTOS * MAX_PHOTO_BYTES)
    const c = this.deps.config
    const photos = sentPhotos(b.photos)
    const user = subjectUser(client)
    if (typeof b.question !== 'string' || !b.question.trim() || b.question.length > 2000) throw new HttpError(400, 'invalid_request_error', 'question: 1 to 2000 characters')
    const save = this.deps.saveAnswer && subjectUser(client) ? saveTarget(b.save) : null
    // Ours to choose: the `model` older apps send is ignored.
    const model = c.answerModel
    const answerLanguage = b.language === undefined || b.language === null ? null : languageCode(b.language)
    if (b.language != null && !answerLanguage) throw new HttpError(400, 'invalid_request_error', 'language: an ISO 639-1 code ("fr")')
    const refs = books(b.books)
    const gameTitle = typeof b.gameTitle === 'string' ? b.gameTitle.slice(0, 200) : ''
    const t0 = Date.now()
    for (const [i, open] of (await Promise.all(refs.map((r) => this.open(r.id, client)))).entries()) {
      if (!open) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${refs[i]!.id}: upload it first`)
    }
    // Every book is here (else a 404 above).
    for (const r of refs) this.deps.claims.add(r.id, client, true)
    // The apps wait for it themselves; one from before says to try again in a moment.
    for (const r of b.pages === 'auto' ? [] : refs) {
      if ((await this.reading(r.id)).state !== 'ready') throw new HttpError(503, 'overloaded_error', 'I’m still reading this one. Try again in a minute.', { code: 'still_reading' })
    }
    const d = await this.document(refs, gameTitle, strings(b.notInPlay, 'notInPlay'))
    // Stage timings (ms since the request started), logged with the answer: docs/index-report.md.
    const timing: Record<string, number> = { documentMs: Date.now() - t0, readMs: t0 - started }
    let highlightMs = 0
    const index = b.pages === 'auto' ? null : await this.gameIndex(refs, d)
    const pages: PageSelectionMode =
      b.pages === 'auto'
        ? { kind: 'automatic', options: defaultSelectionOptions() }
        : index
          ? { kind: 'index', options: defaultIndexOptions({ singleBookAsPDF: c.indexWholeText ? 'photos' : 'always', wholeTextTokens: c.indexWholeTokens }) }
          : { kind: 'full' }
    timing.indexMs = Date.now() - started - timing.documentMs! - timing.readMs!
    // One that can't be read back is left out: its question still has the words.
    const turns = await history(b.history, async (id) => (user ? this.deps.photos?.get(user, id).catch(() => undefined) : undefined))
    const events = this.provider(model).answer({
      pdf: d.pdf,
      documentTitle: d.contents.gameTitle || refs[0]!.title,
      question: b.question,
      photos,
      history: turns,
      pageSelection: pages,
      rulebook: d.rulebook,
      contents: d.contents.needsPromptNote ? d.contents : null,
      index,
      answerLanguage,
      spoken: b.spoken === true,
      kinds: b.kinds === true,
    })
    let closed = false
    res.on('close', () => (closed = true))
    const run = { stopped: false }
    const runKey = save && `${client} ${save.id}`
    if (runKey) this.saving.set(runKey, run)
    let result: { answer: unknown; rawText: string; usage: unknown; model: string } | null = null
    let usage: Usage | null = null
    let status = 200
    let opened = false
    let retrieval: Record<string, unknown> = {}
    let routeUsage: Usage | null = null
    const matcher = matcherHighlighter(d.rulebook.matcher)
    const highlighter = {
      highlight: (e: Parameters<typeof matcher.highlight>[0]) => {
        const h0 = performance.now()
        try {
          return matcher.highlight(e)
        } finally {
          highlightMs += performance.now() - h0
        }
      },
    }
    const mark = (k: string): void => {
      timing[k] ??= Date.now() - started
    }
    try {
      for await (const e of withHighlights(events, highlighter)) {
        if (e.type === 'first_token') mark('firstTokenMs')
        else if (e.type === 'verdict') mark('verdictMs')
        else if (e.type === 'step' && e.index === 0) mark('step1Ms')
        else if (e.type === 'highlight' && e.target.kind === 'step' && e.target.step === 0) mark('highlight1Ms')
        else if (e.type === 'completed') {
          mark('completedMs')
          const ri = e.result.retrieval
          if (ri) {
            retrieval = {
              pagesSent: ri.selection.isFullDocument ? d.rulebook.pageCount : ri.selection.pages.length,
              prepareMs: Math.round(ri.prepareSeconds * 1000),
              excerptBytes: ri.excerptBytes,
              fellBack: ri.fellBackToFullDocument || ri.fallbackAfterSeconds !== null,
              ...(ri.selection.reason ? { reason: ri.selection.reason } : {}),
              ...(ri.strategy ? { strategy: ri.strategy } : {}),
              ...(ri.route ? { routeMs: Math.round(ri.route.seconds * 1000) } : {}),
            }
            routeUsage = ri.route ? engineUsage(ri.route.usage, ri.route.model) : null
          }
        }
        if (!opened && !closed) {
          res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' })
          opened = true
        }
        if (e.type === 'completed') {
          usage = engineUsage(e.result.usage, e.result.model)
          result = e.result
        }
        // Nobody's there: stop paying for it, unless it's to be saved.
        if (run.stopped || (closed && !save)) break
        if (!closed && !res.write(JSON.stringify(e) + '\n')) await drained(res)
      }
    } catch (e) {
      // Before the first event: Anthropic's error (status, message) in its own shape, as the proxy route does.
      const api = e as { status?: number; body?: string; retryAfter?: number | null }
      if (!opened) {
        status = api.status && api.status >= 400 ? api.status : 502
        let body = api.body ?? ''
        try {
          JSON.parse(body)
        } catch {
          body = JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'Could not reach the model provider' } })
        }
        res.writeHead(status, { 'content-type': 'application/json', ...(api.retryAfter ? { 'retry-after': String(api.retryAfter) } : {}) })
        res.end(body)
      } else {
        res.write(JSON.stringify({ type: 'error', message: String((e as Error).message ?? e) }) + '\n')
      }
      this.deps.log({ event: 'engine_error', client, error: String(e) })
    } finally {
      if (!res.writableEnded) res.end()
      const u = usage ?? engineUsage({ inputTokens: 0, outputTokens: 0, cacheCreationInputTokens: 0, cacheReadInputTokens: 0, cacheCreation1hInputTokens: 0 }, model)
      const cost = costUSD(u)
      const durationMs = Date.now() - started
      const aloud = typeof b.aloud === 'boolean' ? b.aloud : b.spoken === true
      const use: Use = aloud ? 'night' : countsPoints(result?.answer) ? 'score' : 'question'
      this.deps.record({ client, use, status, durationMs, usage: u, costUSD: cost })
      // The page router's call is its own model: its own row.
      if (routeUsage) this.deps.record({ client, use, status, durationMs: (retrieval.routeMs as number) ?? 0, usage: routeUsage, costUSD: costUSD(routeUsage) })
      this.deps.log({
        event: 'answer',
        client,
        status,
        completed: usage !== null,
        durationMs,
        costUSD: cost,
        ...u,
        photos: photos.length || undefined,
        books: refs.length,
        pageCount: d.rulebook.pageCount,
        documentBytes: d.pdf.length,
        pagesMode: pages.kind,
        followUp: (Array.isArray(b.history) && b.history.length > 0) || undefined,
        ...timing,
        highlightMs: Math.round(highlightMs),
        pagesSent: d.rulebook.pageCount,
        ...retrieval,
      })
      if (photos.length && user && this.deps.photos && result?.answer && !run.stopped) {
        await this.deps.photos.keep(user, photos).catch((e: unknown) => this.deps.log({ event: 'photo_save_failed', client, error: String((e as Error).message ?? e).slice(0, 300) }))
      }
      // After the reply: a slow or missing database never delays an answer. The device has it too, and sends it if this fails.
      if (save && result?.answer && !run.stopped) {
        const turn = { id: save.id, session: save.session.id, asked: save.asked, question: b.question, photos: photos.length ? photos.map((p) => p.id) : null, answer: result.answer, rawText: result.rawText, books: refs.map((r) => r.id), model: result.model, usage: result.usage }
        await this.deps.saveAnswer!(client, { games: save.game ? [save.game] : [], sessions: [save.session], turns: [turn] }).catch((e: unknown) =>
          this.deps.log({ event: 'answer_save_failed', client, error: String((e as Error).message ?? e).slice(0, 300) }),
        )
      }
      if (runKey && this.saving.get(runKey) === run) this.saving.delete(runKey)
    }
  }
}
