import { HttpError } from './engine.ts'
import type { Postgres } from './postgres.ts'
import { STARTER_GAME } from './starter.ts'

// How the app is used, for the admins' page on the website: totals over what the library already keeps, no tracking and
// never a question or an answer (the daily review has some: dailyReview.ts). Deleted games and sessions still count: they were played.
//
//   GET /v1/admin/insights?days=7|28|90&zone=<IANA>&team=0 → Insights     `team=0` leaves the admins out

export interface Insights {
  days: number
  /** Accounts seen, or that asked something, in the period; of all that ever signed in. */
  active: number
  people: number
  sessions: number
  questions: number
  /** Answers with a thumb, and those with a thumb down. */
  rated: number
  bad: number
  /** Answers saying the rules don't cover it. */
  notCovered: number
  /** Every day of the period in `zone`, today last. */
  perDay: { day: string; questions: number }[]
  /** Accounts that reached each step, ever. `invited`: the accounts, and the links nobody used yet. `added`: a game of
   *  their own, so not the starter game. */
  start: { invited: number; signedIn: number; added: number; asked: number; cameBack: number }
  /** By title (its most used spelling; the starter game's is one in every language), most asked first. */
  games: { title: string; questions: number; people: number }[]
  /** Every account, the admins' too: when it was last seen, on what, and how many questions it asked in the period. */
  accounts: { subject: string; lastSeen: string | null; platforms: string[]; questions: number }[]
}

const PERIODS = [7, 28, 90]
const TOP_GAMES = 8

function zoneOf(v: string | null): string {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: v ?? 'UTC' }).resolvedOptions().timeZone
  } catch {
    throw new HttpError(400, 'invalid_request_error', 'zone is not a time zone')
  }
}

/** `team`: the admins' emails. `hidden`: never counted (Apple's reviewers). */
export async function insights(pg: Postgres, query: URLSearchParams, o: { now: number; team: Iterable<string>; hidden: Iterable<string> }): Promise<Insights> {
  const days = Number(query.get('days') ?? 28)
  if (!PERIODS.includes(days)) throw new HttpError(400, 'invalid_request_error', `days must be one of ${PERIODS.join(', ')}`)
  const zone = zoneOf(query.get('zone'))
  const without = [...o.hidden, ...(query.get('team') === '0' ? o.team : [])]
  const now = new Date(o.now)

  return pg.tx(async (db) => {
    const one = async <T>(sql: string, values: unknown[]): Promise<T> => (await db.query(sql, values)).rows[0] as T
    // The period starts at midnight, `days` - 1 days ago, where the reader is.
    const { since } = await one<{ since: Date }>(`SELECT (date_trunc('day', $1::timestamptz AT TIME ZONE $2) - ($3::int - 1) * interval '1 day') AT TIME ZONE $2 AS since`, [now, zone, days])
    const counted = `WITH people AS (SELECT * FROM users WHERE NOT email = ANY($1::text[])),
      asked AS (SELECT t.* FROM turns t JOIN people p ON p.id = t.user_id)`

    const totals = await one<{ questions: number; sessions: number; rated: number; bad: number; not_covered: number }>(
      `${counted} SELECT count(*)::int AS questions, count(DISTINCT (user_id, session_id))::int AS sessions, count(rating)::int AS rated,
         (count(*) FILTER (WHERE NOT rating))::int AS bad, (count(*) FILTER (WHERE answer->>'confidence' = 'not_covered'))::int AS not_covered
       FROM asked WHERE asked >= $2 AND asked <= $3`,
      [without, since, now],
    )
    const perDay = (
      await db.query<{ day: string; questions: number }>(
        `${counted} SELECT to_char(d, 'YYYY-MM-DD') AS day, count(a.id)::int AS questions
         FROM generate_series(date_trunc('day', $2::timestamptz AT TIME ZONE $4), date_trunc('day', $3::timestamptz AT TIME ZONE $4), interval '1 day') d
         LEFT JOIN asked a ON a.asked >= $2 AND a.asked <= $3 AND date_trunc('day', a.asked AT TIME ZONE $4) = d
         GROUP BY d ORDER BY d`,
        [without, since, now, zone],
      )
    ).rows
    const start = await one<{ accounts: number; links: number; signed_in: number; added: number; asked: number; came_back: number }>(
      `${counted} SELECT (SELECT count(*) FROM people)::int AS accounts,
         (SELECT count(*) FROM invites i JOIN people p ON p.id = i.made_by WHERE i.used_at IS NULL AND i.seats = 1)::int AS links,
         (SELECT count(*) FROM people WHERE first_sign_in IS NOT NULL)::int AS signed_in,
         (SELECT count(DISTINCT g.user_id) FROM games g JOIN people p ON p.id = g.user_id WHERE g.id <> $3)::int AS added,
         (SELECT count(DISTINCT user_id) FROM asked)::int AS asked,
         (SELECT count(*) FROM (SELECT user_id FROM asked GROUP BY user_id HAVING count(DISTINCT date_trunc('day', asked AT TIME ZONE $2)) > 1) b)::int AS came_back`,
      [without, zone, STARTER_GAME],
    )
    const games = (
      await db.query<{ title: string; questions: number; people: number }>(
        `${counted} SELECT mode() WITHIN GROUP (ORDER BY trim(g.title)) AS title, count(*)::int AS questions, count(DISTINCT a.user_id)::int AS people
         FROM asked a JOIN game_sessions s ON s.user_id = a.user_id AND s.id = a.session_id JOIN games g ON g.user_id = s.user_id AND g.id = s.game_id
         WHERE a.asked >= $2 AND a.asked <= $3 GROUP BY CASE WHEN g.id = $4 THEN 'chess' ELSE lower(trim(g.title)) END ORDER BY questions DESC, title LIMIT ${TOP_GAMES}`,
        [without, since, now, STARTER_GAME],
      )
    ).rows
    const accounts = (
      await db.query<{ id: string; email: string; last: Date | null; platforms: string[]; questions: number }>(
        `${counted} SELECT p.id, p.email, greatest(max(r.last_used), (SELECT max(asked) FROM asked a WHERE a.user_id = p.id AND a.asked <= $3)) AS last,
           coalesce(array_agg(DISTINCT r.platform) FILTER (WHERE r.platform IS NOT NULL), '{}') AS platforms,
           (SELECT count(*) FROM asked a WHERE a.user_id = p.id AND a.asked >= $2 AND a.asked <= $3)::int AS questions
         FROM people p LEFT JOIN refresh_tokens r ON r.user_id = p.id GROUP BY p.id, p.email ORDER BY last DESC NULLS LAST, p.id`,
        [[...o.hidden], since, now],
      )
    ).rows
    return {
      days,
      active: accounts.filter((a) => !without.includes(a.email) && a.last && a.last >= since).length,
      people: start.signed_in,
      sessions: totals.sessions,
      questions: totals.questions,
      rated: totals.rated,
      bad: totals.bad,
      notCovered: totals.not_covered,
      perDay,
      start: { invited: start.accounts + start.links, signedIn: start.signed_in, added: start.added, asked: start.asked, cameBack: start.came_back },
      games,
      accounts: accounts.map((a) => ({ subject: `user:${a.id}`, lastSeen: a.last?.toISOString() ?? null, platforms: a.platforms, questions: a.questions })),
    }
  })
}
