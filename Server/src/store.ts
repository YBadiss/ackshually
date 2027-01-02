import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Use } from './spend.ts'
import type { Usage } from './usage.ts'

export interface RequestRecord {
  client: string
  use: Use
  status: number
  durationMs: number
  requestId?: string
  usage: Usage
  costUSD: number
}

/** One row per forwarded request (no prompt or answer content), and daily spend sums for the caps. */
export class Store {
  /** Shared with `Sessions`, `Caps` and the others (same file). */
  readonly db: DatabaseSync

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(join(path, '..'), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS requests (
        id INTEGER PRIMARY KEY,
        ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        day TEXT NOT NULL DEFAULT (date('now')),
        client TEXT NOT NULL,
        status INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        request_id TEXT,
        model TEXT,
        input_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        cache_write_5m_tokens INTEGER NOT NULL,
        cache_write_1h_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        cost_usd REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS requests_day_client ON requests (day, client);
      CREATE TABLE IF NOT EXISTS engine_events (
        id INTEGER PRIMARY KEY,
        ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        event TEXT NOT NULL,
        client TEXT,
        detail TEXT NOT NULL
      );
    `)
    this.addUse()
  }

  /** Requests from before January 2027 didn't say what they were for: their model and client do, mostly. An answer that
   *  counted points, or that was asked in Game Night, stays a question. */
  private addUse(): void {
    if (this.db.prepare(`SELECT 1 FROM pragma_table_info('requests') WHERE name = 'use'`).get()) return
    this.db.exec(`
      BEGIN;
      ALTER TABLE requests ADD COLUMN use TEXT NOT NULL DEFAULT 'question';
      UPDATE requests SET use = CASE
        WHEN client LIKE 'server:%' THEN 'read'
        WHEN model LIKE 'chirp%' THEN 'night'
        WHEN model = 'brave-search' OR model LIKE 'claude-haiku%' THEN 'find'
        ELSE 'question' END;
      COMMIT;
    `)
  }

  record(r: RequestRecord): void {
    this.db
      .prepare(
        `INSERT INTO requests (client, use, status, duration_ms, request_id, model, input_tokens, output_tokens,
           cache_write_5m_tokens, cache_write_1h_tokens, cache_read_tokens, cost_usd)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        r.client,
        r.use,
        r.status,
        r.durationMs,
        r.requestId ?? null,
        r.usage.model ?? null,
        r.usage.inputTokens,
        r.usage.outputTokens,
        r.usage.cacheWrite5mTokens,
        r.usage.cacheWrite1hTokens,
        r.usage.cacheReadTokens,
        r.costUSD,
      )
  }

  /** An engine log line kept for later analysis (stage timings, uploads, cache misses; ids and numbers only, no
   *  prompt, answer or rulebook content). */
  event(fields: Record<string, unknown>): void {
    const { event, client, ts: _ts, ...detail } = fields
    this.db.prepare(`INSERT INTO engine_events (event, client, detail) VALUES (?, ?, ?)`).run(String(event), typeof client === 'string' ? client : null, JSON.stringify(detail))
  }

  /** Today's (UTC) spend, for one client or for everyone. */
  spentToday(client?: string): number {
    const row = client
      ? this.db.prepare(`SELECT COALESCE(SUM(cost_usd), 0) AS s FROM requests WHERE day = date('now') AND client = ?`).get(client)
      : this.db.prepare(`SELECT COALESCE(SUM(cost_usd), 0) AS s FROM requests WHERE day = date('now')`).get()
    return Number((row as { s: number } | undefined)?.s ?? 0)
  }

  close(): void {
    this.db.close()
  }
}

/** Fixed windows (one minute unless told otherwise) per client, in memory (resets on restart, which is fine for a burst limit). */
export class RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>()
  private readonly perWindow: number
  private readonly now: () => number
  private readonly windowMs: number

  constructor(perWindow: number, now: () => number = Date.now, windowMs = 60_000) {
    this.perWindow = perWindow
    this.now = now
    this.windowMs = windowMs
  }

  /** Seconds to wait if the client is over the limit, else 0 (and the request is counted). */
  take(client: string, limit = this.perWindow): number {
    const t = this.now()
    const w = this.windows.get(client)
    if (!w || t - w.start >= this.windowMs) {
      // Clients come and go: forget the finished windows now and then.
      if (this.windows.size >= 10_000) for (const [c, x] of this.windows) if (t - x.start >= this.windowMs) this.windows.delete(c)
      this.windows.set(client, { start: t, count: 1 })
      return 0
    }
    if (w.count >= limit) return Math.ceil((w.start + this.windowMs - t) / 1000)
    w.count += 1
    return 0
  }
}
