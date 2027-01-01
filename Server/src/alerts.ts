import { statfs } from 'node:fs/promises'
import { freemem, totalmem } from 'node:os'
import type { DatabaseSync } from 'node:sqlite'
import type { Email, Mailer } from './email.ts'

// Emails the admins when something they'd want to know happens: a paid service that fails, more spend than usual, a
// full disk, a database that's gone. Everything watched is already logged or counted here, so it costs nothing.
// Whether the site answers at all is checked from outside (.github/workflows/uptime.yml), which also sees
// `GET /health?alerts` fail when an alert can't be emailed.
//
// One email when a problem starts, one a day while it lasts, one when it's over. What's open is in the database: a
// restart doesn't tell it again.

/** A service, by what stops working. The log's events say when it fails and when it works again. */
const SERVICES: { key: string; name: string; fails: string[]; works: string[] }[] = [
  { key: 'answers', name: 'Answers (Claude)', fails: ['engine_error', 'upstream_error'], works: ['answer', 'request'] },
  { key: 'reading', name: 'Reading new rulebooks (Claude)', fails: ['book_index_failed', 'glossary_failed'], works: ['book_index', 'glossary'] },
  { key: 'sorting', name: 'Sorting rulebooks (Claude)', fails: ['sort_failed'], works: ['sort'] },
  { key: 'search', name: 'Finding rulebooks (Brave)', fails: ['find_failed'], works: ['find'] },
  { key: 'voice', name: 'Game Night’s voice (Google)', fails: ['speech_error'], works: ['speech'] },
  { key: 'hearing', name: 'Hearing questions on the web (Gemini)', fails: ['hearing_error'], works: ['hearing'] },
  { key: 'review', name: 'The daily review (Claude)', fails: ['review_failed'], works: ['review'] },
  { key: 'backup', name: 'The daily backup', fails: ['backup_failed'], works: ['backup'] },
]
/** Where to look, and mostly to fix it: the end of each email. */
const WHERE: Record<string, string> = {
  answers: 'https://platform.claude.com/settings/billing (credit and limits) or https://status.claude.com (an outage)',
  reading: 'https://platform.claude.com/settings/billing (credit and limits) or https://status.claude.com (an outage)',
  sorting: 'https://platform.claude.com/settings/billing (credit and limits) or https://status.claude.com (an outage)',
  search: 'https://api-dashboard.search.brave.com',
  voice: 'https://console.cloud.google.com/apis/dashboard',
  hearing: 'https://aistudio.google.com/usage',
  email: 'https://resend.com/emails',
  database: 'https://app.planetscale.com',
  disk: 'https://cloud.digitalocean.com/droplets',
  memory: 'https://cloud.digitalocean.com/droplets',
}
/** Few people use this: two failures in a row is a problem, whenever they happen. */
const FAILURES = 2
/** Nothing will fix itself: once is enough. */
const PAYMENT = /credit balance|billing|usage limit|spend limit|quota|payment|\b(401|402|403)\b/i

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const ERRORS_PER_HOUR = 3
const STARTS_PER_HOUR = 6
const DISK_FULL = 0.85
const MEMORY_LEFT = 0.08

export interface Machine {
  /** Shares, 0 to 1. */
  diskUsed: number
  memoryFree: number
}
export const thisMachine = (folder: string) => async (): Promise<Machine> => {
  const d = await statfs(folder)
  return { diskUsed: 1 - d.bavail / d.blocks, memoryFree: freemem() / totalmem() }
}

export interface AlertDeps {
  db: DatabaseSync
  mailer: Mailer
  to: Iterable<string>
  now: () => number
  log: (fields: Record<string, unknown>) => void
  /** Spend that's worth an email, in a UTC day and in a month; and where the server stops answering. */
  dayUSD: number
  monthUSD: number
  dayCapUSD: () => number
  machine: () => Promise<Machine>
  /** Asks the database something; null: there's none. */
  database: (() => Promise<unknown>) | null
  /** The admin page. */
  page: string
}

const usd = (n: number): string => `$${n.toFixed(2)}`

/** What an error says without what it may quote (a question, a book): its status, and the service's own message. */
export function reason(error: unknown): string {
  const text = String(error ?? '')
  const status = /\b(?:HTTP|status|answered) (\d{3})\b/.exec(text)?.[1]
  const message = status && /"message":\s*"((?:[^"\\]|\\.)*)"/.exec(text)?.[1]
  return [status && `status ${status}`, message?.slice(0, 200)].filter(Boolean).join(': ') || 'no reply, or one we can’t read'
}

export class Alerts {
  private readonly d: AlertDeps
  private readonly streaks = new Map<string, number>()
  private errors: number[] = []
  private sending: Promise<void> = Promise.resolve()

  constructor(d: AlertDeps) {
    this.d = d
    // `told`: when it was last emailed; null: not yet. `over`: when it ended, kept until that's emailed.
    d.db.exec(`
      CREATE TABLE IF NOT EXISTS alerts (key TEXT PRIMARY KEY, text TEXT NOT NULL, since INTEGER NOT NULL, told INTEGER, over INTEGER);
      CREATE TABLE IF NOT EXISTS starts (at INTEGER NOT NULL);
    `)
  }

  /** At each start of the server. The very first says that alerts work. */
  async start(): Promise<void> {
    const now = this.d.now()
    this.d.db.prepare(`DELETE FROM starts WHERE at < ?`).run(now - HOUR)
    this.d.db.prepare(`INSERT INTO starts VALUES (?)`).run(now)
    const { n } = this.d.db.prepare(`SELECT COUNT(*) AS n FROM starts`).get() as { n: number }
    if (n >= STARTS_PER_HOUR) this.open('restarts', `The server keeps restarting: ${n} times in the last hour.`)
    this.open('hello', `Alerts are on. You’ll get an email when a paid service fails, when a day costs ${usd(this.d.dayUSD)} or a month ${usd(this.d.monthUSD)}, when the disk or the memory fills up, and when the database, the backup or the emails stop working.`)
    await this.tick()
  }

  /** Every line of the log goes through here. */
  saw(fields: Record<string, unknown>): void {
    const event = String(fields.event)
    if (event === 'internal_error') this.errors.push(this.d.now())
    if (event === 'daily_limit') this.open(`limit:${this.day()}`, 'Someone reached a daily limit today: they can’t ask anything more until midnight UTC.')
    const s = SERVICES.find((x) => x.fails.includes(event) || x.works.includes(event))
    if (!s) return
    if (s.fails.includes(event)) this.failed(s.key, s.name, fields.error)
    // An answer that failed is logged too, as not completed.
    else if (fields.completed !== false && !(Number(fields.status) >= 400)) this.worked(s.key)
  }

  failed(key: string, name: string, error: unknown): void {
    const streak = (this.streaks.get(key) ?? 0) + 1
    this.streaks.set(key, streak)
    const why = reason(error)
    if (streak < FAILURES && !PAYMENT.test(why)) return
    this.open(key, `${name} not working: ${why}.`)
    void this.send()
  }

  worked(key: string): void {
    this.streaks.delete(key)
    if (this.close(key)) void this.send()
  }

  /** Every few minutes: what has to be looked at rather than waited for. */
  async tick(): Promise<void> {
    const now = this.d.now()
    this.errors = this.errors.filter((t) => t > now - HOUR)
    this.set('errors', this.errors.length >= ERRORS_PER_HOUR, `${this.errors.length} unexpected errors in the last hour. Look for "internal_error" in the server’s log.`)
    const starts = this.d.db.prepare(`SELECT COUNT(*) AS n FROM starts WHERE at > ?`).get(now - HOUR) as { n: number }
    if (starts.n < STARTS_PER_HOUR) this.close('restarts')
    this.d.db.prepare(`DELETE FROM alerts WHERE key LIKE '%:%' AND told < ?`).run(now - 40 * DAY)
    this.costs()
    await this.measure('machine', 'The server’s disk and memory', async () => {
      const m = await this.d.machine()
      this.set('disk', m.diskUsed > DISK_FULL, `The server’s disk is ${Math.round(m.diskUsed * 100)}% full.`)
      // A big rulebook takes a lot for a moment: twice in a row.
      const low = m.memoryFree < MEMORY_LEFT
      this.set('memory', low && this.streaks.has('memory'), `The server has ${Math.round(m.memoryFree * 100)}% of its memory left.`)
      if (low) this.streaks.set('memory', 1)
      else this.streaks.delete('memory')
    })
    if (this.d.database) await this.measure('database', 'The database (PlanetScale): accounts and games', this.d.database)
    await this.send()
  }

  /** An alert nobody was told about, for 10 minutes: only the check from outside can say so. */
  get stuck(): boolean {
    const r = this.d.db.prepare(`SELECT COUNT(*) AS n FROM alerts WHERE told IS NULL AND since < ?`).get(this.d.now() - 10 * MINUTE) as { n: number }
    return r.n > 0
  }

  private async measure(key: string, name: string, work: () => Promise<unknown>): Promise<void> {
    try {
      await work()
      this.worked(key)
    } catch (e) {
      this.failed(key, name, e)
    }
  }

  private day(): string {
    return (this.d.db.prepare(`SELECT date('now') AS d`).get() as { d: string }).d
  }

  private costs(): void {
    const day = this.day()
    const spent = (from: string): { total: number; by: string } => {
      const rows = this.d.db
        .prepare(
          `SELECT CASE WHEN model LIKE 'chirp%' OR model LIKE 'gemini%' THEN 'Google' WHEN model LIKE 'brave%' THEN 'Brave' ELSE 'Claude' END AS service, SUM(cost_usd) AS usd
           FROM requests WHERE day >= ? GROUP BY service ORDER BY usd DESC`,
        )
        .all(from) as { service: string; usd: number }[]
      return { total: rows.reduce((n, r) => n + r.usd, 0), by: rows.map((r) => `${r.service} ${usd(r.usd)}`).join(', ') }
    }
    const [today, month] = [spent(day), spent(`${day.slice(0, 7)}-01`)]
    const cap = this.d.dayCapUSD()
    if (today.total >= this.d.dayUSD) this.open(`day:${day}`, `Today costs ${usd(today.total)} so far, more than usual: ${today.by}.`)
    if (today.total >= cap * 0.8) this.open(`cap:${day}`, `Today’s spend (${usd(today.total)}) is close to the limit for everyone (${usd(cap)}). At the limit, nobody gets answers until midnight UTC.`)
    if (month.total >= this.d.monthUSD) this.open(`month:${day.slice(0, 7)}`, `This month costs ${usd(month.total)} so far: ${month.by}.`)
  }

  private set(key: string, wrong: boolean, text: string): void {
    if (wrong) this.open(key, text)
    else this.close(key)
  }

  private open(key: string, text: string): void {
    this.d.db
      .prepare(`INSERT INTO alerts (key, text, since) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET over = NULL, text = excluded.text`)
      .run(key, text, this.d.now())
  }

  /** Whether there was one. Nobody told: nothing to take back. */
  private close(key: string): boolean {
    this.d.db.prepare(`DELETE FROM alerts WHERE key = ? AND told IS NULL`).run(key)
    return this.d.db.prepare(`UPDATE alerts SET over = ? WHERE key = ? AND over IS NULL`).run(this.d.now(), key).changes > 0
  }

  /** One at a time, everything to say in one email. */
  send(): Promise<void> {
    return (this.sending = this.sending.then(() => this.sendNow()))
  }

  private async sendNow(): Promise<void> {
    const now = this.d.now()
    const all = this.d.db.prepare(`SELECT key, text, told, over FROM alerts ORDER BY since, key`).all() as { key: string; text: string; told: number | null; over: number | null }[]
    // Said once: they are about a day or a month (`day:2027-01-01`), or the first email.
    const once = (key: string): boolean => key.includes(':') || key === 'hello'
    const wrong = all.filter((a) => a.over === null && (a.told === null || (!once(a.key) && now - a.told >= DAY)))
    const over = all.filter((a) => a.over !== null)
    if (!wrong.length && !over.length) return
    const first = (wrong[0] ?? over[0])!
    const email: Omit<Email, 'to'> = {
      subject: wrong.length ? `Ackshually: ${first.key === 'hello' && !wrong[1] ? 'alerts are on' : (wrong.find((a) => a.key !== 'hello') ?? first).text.split(/\.(?= |$)|: /)[0]!}` : 'Ackshually: back to normal',
      text: [...wrong.map((a) => (WHERE[a.key] ? `${a.text}\nLook at ${WHERE[a.key]}` : a.text)), ...over.map((a) => `Over: ${a.text}`), this.d.page].filter(Boolean).join('\n\n') + '\n',
    }
    try {
      for (const to of this.d.to) await this.d.mailer.send({ to, ...email })
    } catch (e) {
      this.d.log({ event: 'alert_not_sent', error: String((e as Error).message ?? e) })
      return
    }
    for (const a of wrong) this.d.db.prepare(`UPDATE alerts SET told = ? WHERE key = ?`).run(now, a.key)
    for (const a of over) this.d.db.prepare(`DELETE FROM alerts WHERE key = ? AND over IS NOT NULL`).run(a.key)
    this.d.log({ event: 'alert', wrong: wrong.map((a) => a.key), over: over.map((a) => a.key) })
  }
}

/** The same mailer, watched. A refused address (422) is a typo, not a failure. */
export const watchedMailer = (mailer: Mailer, alerts: () => Alerts | null): Mailer => ({
  async send(email) {
    try {
      await mailer.send(email)
      alerts()?.worked('email')
    } catch (e) {
      if (!/\b422\b/.test(String(e))) alerts()?.failed('email', 'Emails (Resend): sign-in codes and invitations', e)
      throw e
    }
  },
})
