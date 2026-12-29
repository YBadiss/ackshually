import type { DatabaseSync } from 'node:sqlite'
import type { Config } from './config.ts'
import { HttpError } from './engine.ts'
import { VOICE_MODEL } from './speech.ts'

// Admin (decision 2026-12-05-admin-usage-and-caps): spend per subject, and the daily caps set from the app instead
// of the env file. Only subjects listed in ADMIN_SUBJECTS reach these routes (server.ts); the env caps stay the
// defaults, and what an admin sets here overrides them until it's cleared.
//
//   GET /v1/admin/usage   → AdminUsage
//   PUT /v1/admin/caps    {defaultCapUSD?, totalCapUSD?, subjects?: [{subject, dailyCapUSD?, label?}]} → AdminUsage
//                         a number sets, null clears (back to the env value), absent leaves it

/** The highest cap an admin can set, per subject and in total (a typo can't open the spend wide). */
export const MAX_CAP_USD = 100
const MAX_LABEL = 60

export interface SubjectUsage {
  subject: string
  label: string | null
  /** The last session's platform (`ios`, `dev`…); null when none is left. */
  platform: string | null
  /** ISO 8601: the device's attestation or the first request, whichever is earlier. */
  firstSeen: string | null
  lastSeen: string | null
  revoked: boolean
  today: { usd: number; requests: number; voiceUSD: number }
  /** The last 7 UTC days, today included. `voiceUSD`: Game Night's voice, part of `usd`. */
  week: { usd: number; requests: number; voiceUSD: number }
  /** This subject's daily cap; null: no per-subject cap (the server's own work, `server:*`). */
  capUSD: number | null
  /** The cap is this subject's own (set here), not the default. */
  capOverride: boolean
}

export interface CapSetting {
  usd: number
  /** Set from the app (else the env value). */
  override: boolean
  /** The env value, what clearing the override goes back to. */
  envUSD: number
}

export interface AdminUsage {
  /** Today, UTC (`YYYY-MM-DD`). */
  day: string
  total: CapSetting & { todayUSD: number; todayVoiceUSD: number }
  /** The cap of every device without its own. */
  defaultCap: CapSetting
  /** Developer tokens' cap (`DAILY_LIMIT_USD_PER_DEV`, env only). */
  devCapUSD: number
  maxCapUSD: number
  subjects: SubjectUsage[]
}

const SUBJECT = /^[a-z]+:[0-9A-Za-z_.-]{1,64}$/

/** Cap overrides and labels, in the same database as the request log. */
export class Caps {
  private readonly db: DatabaseSync
  private readonly config: Config

  constructor(db: DatabaseSync, config: Config) {
    this.db = db
    this.config = config
    db.exec(`
      CREATE TABLE IF NOT EXISTS cap_settings (
        key TEXT PRIMARY KEY,
        usd REAL NOT NULL,
        updated TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE TABLE IF NOT EXISTS subject_settings (
        subject TEXT PRIMARY KEY,
        daily_cap_usd REAL,
        label TEXT,
        updated TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `)
  }

  private setting(key: 'default' | 'total'): number | undefined {
    const r = this.db.prepare(`SELECT usd FROM cap_settings WHERE key = ?`).get(key) as { usd: number } | undefined
    return r === undefined ? undefined : Number(r.usd)
  }

  private subjectSetting(subject: string): { cap: number | null; label: string | null } | undefined {
    const r = this.db.prepare(`SELECT daily_cap_usd, label FROM subject_settings WHERE subject = ?`).get(subject) as
      | { daily_cap_usd: number | null; label: string | null }
      | undefined
    return r && { cap: r.daily_cap_usd === null ? null : Number(r.daily_cap_usd), label: r.label }
  }

  get totalCap(): number {
    return this.setting('total') ?? this.config.dailyLimitTotal
  }

  get defaultCap(): number {
    return this.setting('default') ?? this.config.dailyLimitPerClient
  }

  /** A subject's daily cap: its own, else developer tokens' (env), else the default; none for the server's own work. */
  capFor(subject: string): { usd: number | null; override: boolean } {
    const own = this.subjectSetting(subject)?.cap
    if (own !== undefined && own !== null) return { usd: own, override: true }
    if (subject.startsWith('server:')) return { usd: null, override: false }
    if (subject.startsWith('dev:')) return { usd: this.config.dailyLimitPerDev, override: false }
    return { usd: this.defaultCap, override: false }
  }

  /**
   * Applies a `PUT /v1/admin/caps` body, all or nothing (validated before anything is written). Returns one entry
   * per change made, for the log.
   */
  apply(body: Record<string, unknown>): Record<string, unknown>[] {
    const usd = (v: unknown, field: string): number | null => {
      if (v === null) return null
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_CAP_USD) {
        throw new HttpError(400, 'invalid_request_error', `${field} must be a number from 0 to ${MAX_CAP_USD}, or null`)
      }
      return Math.round(v * 100) / 100
    }
    const plan: (() => Record<string, unknown>)[] = []

    for (const key of ['default', 'total'] as const) {
      const field = key === 'default' ? 'defaultCapUSD' : 'totalCapUSD'
      if (!(field in body)) continue
      const to = usd(body[field], field)
      plan.push(() => {
        const from = this.setting(key) ?? null
        if (to === null) this.db.prepare(`DELETE FROM cap_settings WHERE key = ?`).run(key)
        else
          this.db
            .prepare(`INSERT INTO cap_settings (key, usd) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET usd = excluded.usd, updated = excluded.updated`)
            .run(key, to)
        return { field, from, to }
      })
    }

    if (body.subjects !== undefined) {
      if (!Array.isArray(body.subjects) || body.subjects.length > 100) throw new HttpError(400, 'invalid_request_error', 'subjects must be a list')
      for (const raw of body.subjects as unknown[]) {
        if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'invalid_request_error', 'subjects must be objects')
        const s = raw as Record<string, unknown>
        if (typeof s.subject !== 'string' || !SUBJECT.test(s.subject)) throw new HttpError(400, 'invalid_request_error', 'subject is not a subject')
        const subject = s.subject
        const cap = 'dailyCapUSD' in s ? usd(s.dailyCapUSD, 'dailyCapUSD') : undefined
        let label: string | null | undefined
        if ('label' in s) {
          if (s.label !== null && typeof s.label !== 'string') throw new HttpError(400, 'invalid_request_error', 'label must be text or null')
          label = typeof s.label === 'string' ? s.label.trim() || null : null
          if (label && label.length > MAX_LABEL) throw new HttpError(400, 'invalid_request_error', `label is longer than ${MAX_LABEL} characters`)
        }
        if (cap === undefined && label === undefined) continue
        plan.push(() => {
          const before = this.subjectSetting(subject)
          const next = { cap: cap !== undefined ? cap : (before?.cap ?? null), label: label !== undefined ? label : (before?.label ?? null) }
          if (next.cap === null && next.label === null) this.db.prepare(`DELETE FROM subject_settings WHERE subject = ?`).run(subject)
          else
            this.db
              .prepare(
                `INSERT INTO subject_settings (subject, daily_cap_usd, label) VALUES (?, ?, ?)
                 ON CONFLICT (subject) DO UPDATE SET daily_cap_usd = excluded.daily_cap_usd, label = excluded.label, updated = excluded.updated`,
              )
              .run(subject, next.cap, next.label)
          return {
            subject,
            ...(cap !== undefined ? { dailyCapUSD: { from: before?.cap ?? null, to: cap } } : {}),
            ...(label !== undefined ? { label: { from: before?.label ?? null, to: label } } : {}),
          }
        })
      }
    }

    const changes: Record<string, unknown>[] = []
    this.db.exec('BEGIN')
    try {
      for (const step of plan) changes.push(step())
      this.db.exec('COMMIT')
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
    return changes
  }

  /** Spend per subject today and over the last 7 days (UTC), with caps, labels, platform and when it was seen. */
  usage(): AdminUsage {
    const day = (this.db.prepare(`SELECT date('now') AS d`).get() as { d: string }).d
    const spend = this.db
      .prepare(
        `SELECT client,
                SUM(CASE WHEN day = date('now') THEN cost_usd ELSE 0 END) AS today_usd,
                SUM(CASE WHEN day = date('now') THEN 1 ELSE 0 END) AS today_n,
                SUM(cost_usd) AS week_usd, COUNT(*) AS week_n,
                SUM(CASE WHEN model = ? AND day = date('now') THEN cost_usd ELSE 0 END) AS today_voice,
                SUM(CASE WHEN model = ? THEN cost_usd ELSE 0 END) AS week_voice
         FROM requests WHERE day >= date('now', '-6 days') GROUP BY client`,
      )
      .all(VOICE_MODEL, VOICE_MODEL) as { client: string; today_usd: number; today_n: number; week_usd: number; week_n: number; today_voice: number; week_voice: number }[]
    const seen = this.db.prepare(`SELECT client, MIN(ts) AS first, MAX(ts) AS last FROM requests GROUP BY client`).all() as {
      client: string
      first: string
      last: string
    }[]
    const devices = this.db.prepare(`SELECT subject, created, last_seen, revoked_at FROM devices`).all() as {
      subject: string
      created: string
      last_seen: string | null
      revoked_at: string | null
    }[]
    const platforms = this.db
      .prepare(`SELECT subject, platform FROM sessions s WHERE created = (SELECT MAX(created) FROM sessions WHERE subject = s.subject)`)
      .all() as { subject: string; platform: string }[]
    const settings = this.db.prepare(`SELECT subject, label FROM subject_settings`).all() as { subject: string; label: string | null }[]

    const subjects = new Map<string, SubjectUsage>()
    const entry = (subject: string): SubjectUsage => {
      let e = subjects.get(subject)
      if (!e) {
        const cap = this.capFor(subject)
        e = {
          subject,
          label: null,
          platform: null,
          firstSeen: null,
          lastSeen: null,
          revoked: false,
          today: { usd: 0, requests: 0, voiceUSD: 0 },
          week: { usd: 0, requests: 0, voiceUSD: 0 },
          capUSD: cap.usd,
          capOverride: cap.override,
        }
        subjects.set(subject, e)
      }
      return e
    }
    const earliest = (a: string | null, b: string | null): string | null => (a && b ? (a < b ? a : b) : (a ?? b))
    const latest = (a: string | null, b: string | null): string | null => (a && b ? (a > b ? a : b) : (a ?? b))
    const money = (n: number): number => Math.round(Number(n) * 10_000) / 10_000

    // Who's listed: anyone who spent in the last 7 days, every device that isn't revoked, and anyone with a setting.
    for (const r of spend) {
      const e = entry(r.client)
      e.today = { usd: money(r.today_usd), requests: Number(r.today_n), voiceUSD: money(r.today_voice) }
      e.week = { usd: money(r.week_usd), requests: Number(r.week_n), voiceUSD: money(r.week_voice) }
    }
    for (const d of devices) {
      if (d.revoked_at && !subjects.has(d.subject)) continue
      const e = entry(d.subject)
      e.revoked = d.revoked_at !== null
      e.firstSeen = earliest(e.firstSeen, d.created)
      e.lastSeen = latest(e.lastSeen, d.last_seen)
    }
    for (const s of settings) entry(s.subject).label = s.label
    for (const r of seen) {
      const e = subjects.get(r.client)
      if (!e) continue
      e.firstSeen = earliest(e.firstSeen, r.first)
      e.lastSeen = latest(e.lastSeen, r.last)
    }
    for (const p of platforms) {
      const e = subjects.get(p.subject)
      if (e) e.platform = p.platform
    }

    const todayUSD = money((this.db.prepare(`SELECT COALESCE(SUM(cost_usd), 0) AS s FROM requests WHERE day = date('now')`).get() as { s: number }).s)
    const todayVoiceUSD = money(spend.reduce((n, r) => n + Number(r.today_voice), 0))
    const total = this.setting('total')
    const def = this.setting('default')
    return {
      day,
      total: { usd: this.totalCap, override: total !== undefined, envUSD: this.config.dailyLimitTotal, todayUSD, todayVoiceUSD },
      defaultCap: { usd: this.defaultCap, override: def !== undefined, envUSD: this.config.dailyLimitPerClient },
      devCapUSD: this.config.dailyLimitPerDev,
      maxCapUSD: MAX_CAP_USD,
      subjects: [...subjects.values()].sort((a, b) => b.today.usd - a.today.usd || b.week.usd - a.week.usd || a.subject.localeCompare(b.subject)),
    }
  }
}
