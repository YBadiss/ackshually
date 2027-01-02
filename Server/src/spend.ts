import type { DatabaseSync } from 'node:sqlite'
import { HttpError } from './engine.ts'

// What the paid services cost over time, for the admins' page: each request's price is kept with what it was for.
//
//   GET /v1/admin/spend?days=7|28|90&subject=<subject>&use=<use>&team=0 → Spending     `team=0` leaves the admins out

/** What a paid request was for. `question`: an answer, setup guides too. `score`: one that counts points. `night`: Game
 *  Night, its answers and its voice. `read`: a new rulebook, read once. `find`: looking for rulebooks and sorting them.
 *  `review`: reading the day's answers, each night. `tool`: a request passed straight to the model (older apps, developers' tools). */
export const USES = ['question', 'score', 'night', 'read', 'find', 'review', 'tool'] as const
export type Use = (typeof USES)[number]

export interface Spending {
  days: number
  /** With both filters. */
  totalUSD: number
  /** Every UTC day of the period, today last, with both filters. */
  perDay: { day: string; usd: number }[]
  /** Most expensive first. Each list leaves its own filter out, so the other choices stay in sight. */
  uses: { use: string; usd: number; requests: number }[]
  subjects: { subject: string; usd: number; requests: number }[]
}

const PERIODS = [7, 28, 90]

/** `team`: the admins' subjects. Leaving them out also leaves out `device:…`, the owner's iPhones before accounts. */
export function spending(db: DatabaseSync, query: URLSearchParams, team: string[]): Spending {
  const days = Number(query.get('days') ?? 28)
  if (!PERIODS.includes(days)) throw new HttpError(400, 'invalid_request_error', `days must be one of ${PERIODS.join(', ')}`)
  const subject = query.get('subject') || null
  const use = query.get('use') || null
  const from = `-${days - 1} days`
  const all = query.get('team') === '0' ? 0 : 1
  const rows = <T>(what: string, by: string, order: string, bySubject: boolean, byUse: boolean): T[] =>
    db
      .prepare(
        `SELECT ${what}, SUM(cost_usd) AS usd, COUNT(*) AS requests FROM requests
         WHERE day >= date('now', ?) AND (? OR (client NOT IN (SELECT value FROM json_each(?)) AND client NOT LIKE 'device:%')) AND (? IS NULL OR client = ?) AND (? IS NULL OR use = ?)
         GROUP BY ${by} ORDER BY ${order}`,
      )
      .all(from, all, JSON.stringify(team), ...Array(2).fill(bySubject ? subject : null), ...Array(2).fill(byUse ? use : null)) as T[]
  const spent = new Map(rows<{ day: string; usd: number }>('day', 'day', 'day', true, true).map((r) => [r.day, r.usd]))
  const { today } = db.prepare(`SELECT date('now') AS today`).get() as { today: string }
  const perDay = Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10)
    return { day, usd: spent.get(day) ?? 0 }
  })
  return {
    days,
    totalUSD: perDay.reduce((n, d) => n + d.usd, 0),
    perDay,
    uses: rows<Spending['uses'][number]>('use', 'use', 'usd DESC, use', true, false),
    subjects: rows<Spending['subjects'][number]>('client AS subject', 'client', 'usd DESC, client', false, true),
  }
}
