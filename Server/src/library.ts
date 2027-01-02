import { isDeepStrictEqual } from 'node:util'
import { HttpError } from './engine.ts'
import { MAX_PHOTOS } from './photos.ts'
import type { Postgres, Queryable } from './postgres.ts'
import { STARTER_BOOKS, STARTER_GAME, starterGame } from './starter.ts'

// The synced library (#141): games, their sessions and the questions asked. Every query is limited to one account, here
// and nowhere else.
//
//   GET  /v1/library/changes?since=<revision>  → {games, sessions, turns, revision, more}: what changed after `since`
//                                                 (0: everything), a page at a time; ask again from `revision` while `more`
//                                                 `&games=<n>`: how many the device has, sent or not (the starter
//                                                 game, below)
//   POST /v1/library/changes  {games?, sessions?, turns?} → {revision, rejected}
//
// An item sent is a patch: its id and the fields that changed; an absent field stays as it is, so a device that only
// opened a game can't undo another's rename. A new item needs its required fields. For one field, the last change the
// server receives wins. `deleted: true` hides an item and `deleted: false` brings it back; nothing is removed. Sending
// the same thing twice changes nothing. An item that can't be saved is listed in `rejected`, and the others still are.
//
// Items arrive in the order they last changed, so a page can hold a question before its session: a device shows the
// library once `more` is false.
//
// The starter game (starter.ts): the first time an account's library is read, Chess is put in it when there is no game,
// here or on the device that asks. Once per account, whatever the outcome (`users.starter`), so deleting it is for good.

export const MAX_LIBRARY_BODY = 8 * 1024 * 1024
const MAX_ITEMS = 500
/** A page ends at whichever comes first. */
const PAGE_ITEMS = 500
const PAGE_BYTES = 4 * 1024 * 1024

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const isUUID = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)

class Invalid extends Error {}

/** Postgres can't store NUL or half a surrogate pair; one in a model's text mustn't block a device's sync. */
export function storable<T>(v: T): T {
  if (typeof v === 'string') return v.replaceAll('\0', '').toWellFormed() as T
  if (Array.isArray(v)) return v.map(storable) as T
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [storable(k), storable(x)])) as T
  return v
}

// MARK: Fields

type Check = (v: unknown) => unknown
const text = (max: number): Check => (v) => {
  if (typeof v !== 'string' || v.length > max) throw new Invalid(`text up to ${max} characters`)
  return v
}
const date: Check = (v) => {
  const t = typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v) : null
  if (!t || Number.isNaN(t.getTime())) throw new Invalid('an ISO 8601 date')
  return t
}
const bool: Check = (v) => {
  if (typeof v !== 'boolean') throw new Invalid('true or false')
  return v
}
const object: Check = (v) => {
  if (!isObj(v)) throw new Invalid('an object')
  return v
}
const orNull = (check: Check): Check => (v) => (v === null ? null : check(v))
const uuid: Check = (v) => {
  if (!isUUID(v)) throw new Invalid('a UUID')
  return v.toLowerCase()
}
const bookID: Check = (v) => {
  if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) throw new Invalid('a sha256')
  return v
}
const list = (check: Check, max: number): Check => (v) => {
  if (!Array.isArray(v) || v.length === 0 || v.length > max) throw new Invalid(`a list of 1 to ${max}`)
  return v.map(check)
}
const LANGUAGE = text(20)
const book: Check = (v) => {
  if (!isObj(v)) throw new Invalid('a book')
  if (v.role !== 'core' && v.role !== 'add_on') throw new Invalid('role: core or add_on')
  return { id: bookID(v.id), title: text(300)(v.title), role: v.role, ticked: bool(v.ticked), language: orNull(LANGUAGE)(v.language ?? null) }
}
const books = list(book, 50)

interface Field {
  /** The column, and the name on the wire. */
  column: string
  name: string
  check: Check
  /** A new item needs it. */
  required?: boolean
  json?: boolean
  /** Set when the item is made; later patches can't change it. */
  fixed?: boolean
}
interface Kind {
  name: 'games' | 'sessions' | 'turns'
  table: string
  fields: Field[]
  parent?: { column: string; table: string }
}

const KINDS: Kind[] = [
  {
    name: 'games',
    table: 'games',
    fields: [
      { column: 'title', name: 'title', check: text(300), required: true },
      { column: 'added', name: 'added', check: date, required: true, fixed: true },
      { column: 'last_opened', name: 'lastOpened', check: date, required: true },
      { column: 'play_language', name: 'playLanguage', check: orNull(LANGUAGE) },
      { column: 'books', name: 'books', check: books, required: true, json: true },
    ],
  },
  {
    name: 'sessions',
    table: 'game_sessions',
    parent: { column: 'game_id', table: 'games' },
    fields: [
      { column: 'game_id', name: 'game', check: uuid, required: true, fixed: true },
      { column: 'started', name: 'started', check: date, required: true, fixed: true },
      { column: 'ended', name: 'ended', check: orNull(date) },
      { column: 'language', name: 'language', check: orNull(LANGUAGE) },
      { column: 'books', name: 'books', check: books, required: true, json: true },
    ],
  },
  {
    name: 'turns',
    table: 'turns',
    parent: { column: 'session_id', table: 'game_sessions' },
    fields: [
      { column: 'session_id', name: 'session', check: uuid, required: true, fixed: true },
      { column: 'asked', name: 'asked', check: date, required: true, fixed: true },
      { column: 'question', name: 'question', check: text(4000), required: true },
      { column: 'photos', name: 'photos', check: orNull(list(bookID, MAX_PHOTOS)), json: true },
      { column: 'answer', name: 'answer', check: object, required: true, json: true },
      { column: 'raw_text', name: 'rawText', check: text(200_000), required: true },
      { column: 'books', name: 'books', check: list(bookID, 50), required: true, json: true },
      // The thumbs up/down of older apps: kept, and read by nobody.
      { column: 'rating', name: 'rating', check: orNull(bool) },
      { column: 'model', name: 'model', check: orNull(text(100)) },
      { column: 'usage', name: 'usage', check: orNull(object), json: true },
    ],
  },
]

/** Whole seconds as Swift's `.iso8601` reads them; milliseconds only when there are some. */
const iso = (d: Date): string => d.toISOString().replace('.000Z', 'Z')
const wire = (v: unknown): unknown => (v instanceof Date ? iso(v) : v)

export interface LibraryPage {
  games: Json[]
  sessions: Json[]
  turns: Json[]
  revision: number
  more: boolean
}

export interface Rejected {
  kind: string
  id: string | null
  /** `invalid` (won't ever be accepted as it is) or `unknown_parent` (its game or session isn't on the server). */
  reason: 'invalid' | 'unknown_parent'
  message: string
}

const noAccount = (): HttpError => new HttpError(401, 'authentication_error', 'This account is gone')

export class Library {
  private readonly pg: Postgres
  private readonly now: () => number

  constructor(pg: Postgres, now: () => number = Date.now) {
    this.pg = pg
    this.now = now
  }

  /** `device`: how many games the device that asks has, and its languages (`Accept-Language`). */
  async changes(userID: string, since: number, device: { games?: number; languages?: string } = {}): Promise<LibraryPage> {
    return (await this.page(userID, since)) ?? (await this.start(userID, device).then(() => this.page(userID, since)))!
  }

  /** Decides on the starter game, once. */
  private async start(userID: string, device: { games?: number; languages?: string }): Promise<void> {
    await this.pg.tx(async (db) => {
      const user = (await db.query<{ revision: string; starter: Date | null }>('SELECT revision, starter FROM users WHERE id = $1 FOR UPDATE', [userID])).rows[0]
      if (!user) throw noAccount()
      if (user.starter) return
      const now = new Date(this.now())
      let revision = Number(user.revision)
      const own = (device.games ?? 0) > 0 || (await db.query('SELECT 1 FROM games WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1', [userID])).rowCount
      if (!own) {
        const { title, books } = starterGame(device.languages)
        await db.query('INSERT INTO games (user_id, id, title, added, last_opened, books, revision) VALUES ($1, $2, $3, $4, $4, $5, $6)', [userID, STARTER_GAME, title, now, JSON.stringify(books), ++revision])
        await db.query('INSERT INTO user_books (user_id, book, added) SELECT $1, unnest($2::text[]), $3 ON CONFLICT DO NOTHING', [userID, STARTER_BOOKS.map((b) => b.id), now])
      }
      await db.query('UPDATE users SET starter = $2, revision = $3 WHERE id = $1', [userID, now, revision])
    })
  }

  /** Undefined while the starter game isn't decided. */
  private async page(userID: string, since: number): Promise<LibraryPage | undefined> {
    // One snapshot for the three tables. Revisions are given out under the account's row lock, so none below the one
    // read here can still appear later.
    return this.pg.tx(async (db) => {
      const head = (await db.query<{ revision: string; starter: Date | null }>('SELECT revision, starter FROM users WHERE id = $1', [userID])).rows[0]
      if (!head) throw noAccount()
      if (!head.starter) return undefined
      const latest = Number(head.revision)
      // Which items make the page, from their sizes, before reading any of them.
      const sizes = await db.query<{ revision: string; bytes: string }>(
        `SELECT revision, bytes FROM (
           ${KINDS.map((k) => `(SELECT revision, pg_column_size(t.*)::bigint AS bytes FROM ${k.table} t WHERE user_id = $1 AND revision > $2 ORDER BY revision LIMIT ${PAGE_ITEMS})`).join(' UNION ALL ')}
         ) c ORDER BY revision LIMIT ${PAGE_ITEMS}`,
        [userID, since],
      )
      let to = since
      let bytes = 0
      for (const r of sizes.rows) {
        bytes += Number(r.bytes)
        if (to > since && bytes > PAGE_BYTES) break
        to = Number(r.revision)
      }
      const page: LibraryPage = { games: [], sessions: [], turns: [], revision: to, more: false }
      for (const k of KINDS) {
        const rows = await db.query<Json>(`SELECT * FROM ${k.table} WHERE user_id = $1 AND revision > $2 AND revision <= $3 ORDER BY revision`, [userID, since, to])
        page[k.name] = rows.rows.map((r) => ({ id: r.id, ...Object.fromEntries(k.fields.map((f) => [f.name, wire(r[f.column])])), deleted: r.deleted_at !== null }))
      }
      const rest = KINDS.map((k) => `EXISTS (SELECT 1 FROM ${k.table} WHERE user_id = $1 AND revision > $2)`).join(' OR ')
      page.more = (await db.query<{ more: boolean }>(`SELECT ${rest} AS more`, [userID, to])).rows[0]!.more
      if (!page.more) page.revision = Math.max(to, latest)
      return page
    }, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  }

  async apply(userID: string, body: Json): Promise<{ revision: number; rejected: Rejected[] }> {
    let count = 0
    for (const k of KINDS) {
      const items = body[k.name]
      if (items === undefined) continue
      if (!Array.isArray(items)) throw new HttpError(400, 'invalid_request_error', `${k.name} must be a list`)
      count += items.length
    }
    if (count > MAX_ITEMS) throw new HttpError(400, 'invalid_request_error', `Up to ${MAX_ITEMS} items at a time`)
    return this.pg.tx(async (db) => {
      // The lock: one change at a time per account, so revisions are in the order they become visible.
      const head = (await db.query<{ revision: string }>('SELECT revision FROM users WHERE id = $1 FOR UPDATE', [userID])).rows[0]
      if (!head) throw noAccount()
      const w: Write = { db, userID, revision: Number(head.revision), rejected: [] }
      const games = new Set<string>()
      // In order: a new session's game, or a question's session, can come in the same request.
      for (const k of KINDS) {
        for (const item of (body[k.name] as unknown[] | undefined) ?? []) {
          const row = await this.patch(w, k, item)
          if (row && k.name === 'sessions') games.add(row.game_id as string)
        }
      }
      for (const g of games) await this.keepOneOngoing(w, g)
      await db.query('UPDATE users SET revision = $2 WHERE id = $1', [userID, w.revision])
      return { revision: w.revision, rejected: w.rejected }
    })
  }

  /** Saves one item; its row, or undefined when it was refused. */
  private async patch(w: Write, k: Kind, raw: unknown): Promise<Json | undefined> {
    const id = isObj(raw) && isUUID(raw.id) ? raw.id.toLowerCase() : null
    const reject = (reason: Rejected['reason'], message: string): undefined => {
      w.rejected.push({ kind: k.name, id, reason, message })
    }
    if (!isObj(raw) || !id) return reject('invalid', 'id: a UUID')
    const item = storable(raw)
    const before = (await w.db.query<Json>(`SELECT * FROM ${k.table} WHERE user_id = $1 AND id = $2`, [w.userID, id])).rows[0]
    const row: Json = { ...before }
    for (const f of k.fields) {
      const v = item[f.name]
      if (v === undefined) {
        if (!before && f.required) return reject('invalid', `${f.name} is missing`)
        row[f.column] ??= null
        continue
      }
      try {
        const checked = f.check(v)
        if (!before || !f.fixed) row[f.column] = checked
      } catch (e) {
        if (!(e instanceof Invalid)) throw e
        return reject('invalid', `${f.name} must be ${e.message}`)
      }
    }
    // Opening a game is only ever later: an older date arriving late doesn't move it back.
    if (k.name === 'games' && before && (before.last_opened as Date) > (row.last_opened as Date)) row.last_opened = before.last_opened
    if (item.deleted !== undefined && typeof item.deleted !== 'boolean') return reject('invalid', 'deleted must be true or false')
    row.deleted_at = item.deleted === undefined ? (before?.deleted_at ?? null) : item.deleted ? (before?.deleted_at ?? new Date(this.now())) : null
    if (before && isDeepStrictEqual(before, row)) return before
    if (!before && k.parent) {
      const parent = await w.db.query(`SELECT 1 FROM ${k.parent.table} WHERE user_id = $1 AND id = $2`, [w.userID, row[k.parent.column]])
      if (!parent.rowCount) return reject('unknown_parent', `Its ${k.parent.table === 'games' ? 'game' : 'session'} isn't in the library`)
    }
    row.user_id = w.userID
    row.id = id
    row.revision = ++w.revision
    const columns = ['user_id', 'id', ...k.fields.map((f) => f.column), 'deleted_at', 'revision']
    const json = new Set(k.fields.filter((f) => f.json).map((f) => f.column))
    await w.db.query(
      `INSERT INTO ${k.table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})
       ON CONFLICT (user_id, id) DO UPDATE SET ${columns.slice(2).map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`,
      // pg would send a JavaScript array as a Postgres array.
      columns.map((c) => (json.has(c) && row[c] !== null ? JSON.stringify(row[c]) : row[c])),
    )
    return row
  }

  /** One ongoing session per game: the one started last stays open, and the others end when the next one started. */
  private async keepOneOngoing(w: Write, game: string): Promise<void> {
    const open = await w.db.query<{ id: string; started: Date }>(
      'SELECT id, started FROM game_sessions WHERE user_id = $1 AND game_id = $2 AND ended IS NULL AND deleted_at IS NULL ORDER BY started, id',
      [w.userID, game],
    )
    for (let i = 0; i < open.rows.length - 1; i++) {
      await w.db.query('UPDATE game_sessions SET ended = $3, revision = $4 WHERE user_id = $1 AND id = $2', [w.userID, open.rows[i]!.id, open.rows[i + 1]!.started, ++w.revision])
    }
  }
}

interface Write {
  db: Queryable
  userID: string
  revision: number
  rejected: Rejected[]
}
