import { redirect } from 'remix/response/redirect'

import { ApiError } from './api.ts'
import { clockOf, type Ctx, emailOf, person } from './context.ts'
import { AdminPage } from './pages/admin.tsx'
import type { Person } from './person.ts'
import { routes } from './routes.ts'

// The admin page: how ackshually is used, what each person costs, and the daily limits. The server answers admins only,
// and to anyone else the page isn't there. In English only: nobody else sees it.

/** `GET /v1/admin/insights` (Server/src/insights.ts). */
export interface Insights {
  days: number
  active: number
  people: number
  sessions: number
  questions: number
  rated: number
  bad: number
  notCovered: number
  perDay: { day: string; questions: number }[]
  start: { invited: number; signedIn: number; added: number; asked: number; cameBack: number }
  games: { title: string; questions: number; people: number }[]
  accounts: { subject: string; lastSeen: string | null; platforms: string[]; questions: number }[]
}

/** `GET /v1/admin/spend` (Server/src/spend.ts). */
export interface Spending {
  totalUSD: number
  perDay: { day: string; usd: number }[]
  uses: { use: string; usd: number }[]
  subjects: { subject: string; usd: number }[]
}

/** `GET /v1/admin/reviews` (Server/src/dailyReview.ts). */
export interface ReviewDay {
  day: string
  asked: number
  bad: number
  notCovered: number
  failed: number
  slow: number
  /** How many questions were read; null: not read. */
  read: number | null
  notes: { game: string; question: string; note: string }[]
}

/** What paid requests are for, as the page says it. */
export const USES: Record<string, string> = {
  question: 'Questions',
  score: 'Scores',
  night: 'Game Night',
  read: 'Reading new rulebooks',
  find: 'Finding and sorting rulebooks',
  review: 'Daily review',
  tool: 'Other tools',
}

interface Limit {
  usd: number
  /** Set by an admin, else the server's own (`envUSD`). */
  override: boolean
  envUSD: number
}

/** `GET /v1/admin/usage` (Server/src/admin.ts). */
export interface Spend {
  total: Limit & { todayUSD: number; todayVoiceUSD: number }
  defaultCap: Limit
  maxCapUSD: number
  subjects: { subject: string; label: string | null; lastSeen: string | null; revoked: boolean; today: { usd: number; voiceUSD: number }; week: { usd: number; voiceUSD: number }; capUSD: number | null; capOverride: boolean }[]
}

/** `GET /v1/admin/users`. */
interface Users {
  users: { subject: string; email: string; name: string | null; disabled: boolean }[]
}

/** A row of the People table: an account, or something else that spends (the server's own work, a developer's tool). */
export interface PersonRow {
  subject: string
  name: string
  email: string | null
  label: string | null
  disabled: boolean
  platforms: string[]
  lastSeen: string | null
  /** Null: not an account. */
  questions: number | null
  today: number
  week: number
  /** Game Night's voice over 7 days, part of `week`. */
  weekVoice: number
  cap: number | null
  /** Its own limit, not everyone's. */
  own: boolean
}

const SERVER: Record<string, string> = { 'server:index': 'The server: new rulebooks', 'server:review': 'The server: daily review' }
/** Who spent, when it isn't an account that still exists. */
const stranger = (subject: string): string => SERVER[subject] ?? (subject.startsWith('user:') ? 'Deleted account' : subject)

/** A line of the Spend lists; choosing it shows only its spend. */
export interface Choosable {
  id: string
  name: string
  usd: number
}

/** The choices of both lists. What is chosen stays in its list even when it cost nothing, so it can be seen and undone. */
export function spendChoices(spending: Spending, people: PersonRow[], view: View): { uses: Choosable[]; people: Choosable[] } {
  const names = new Map(people.map((p) => [p.subject, p.name]))
  const listed = (rows: Choosable[], chosen: string | null, name: (id: string) => string) => (chosen && !rows.some((r) => r.id === chosen) ? [...rows, { id: chosen, name: name(chosen), usd: 0 }] : rows)
  const who = (id: string) => names.get(id) ?? stranger(id)
  const use = (id: string) => USES[id] ?? id
  return {
    uses: listed(spending.uses.map((u) => ({ id: u.use, name: use(u.use), usd: u.usd })), view.use, use),
    people: listed(spending.subjects.map((s) => ({ id: s.subject, name: who(s.subject), usd: s.usd })), view.who, who),
  }
}

export function peopleRows(insights: Insights, spend: Spend, { users }: Users): PersonRow[] {
  const spent = new Map(spend.subjects.map((s) => [s.subject, s]))
  const seen = new Map(insights.accounts.map((a, i) => [a.subject, { ...a, i }]))
  const row = (subject: string): PersonRow => {
    const s = spent.get(subject)
    const u = users.find((x) => x.subject === subject)
    const a = seen.get(subject)
    return {
      subject,
      name: s?.label ?? u?.name ?? u?.email ?? stranger(subject),
      email: u?.email ?? null,
      label: s?.label ?? null,
      disabled: u?.disabled ?? s?.revoked ?? false,
      platforms: a?.platforms ?? [],
      lastSeen: a?.lastSeen ?? s?.lastSeen ?? null,
      questions: u ? (a?.questions ?? 0) : null,
      today: s?.today.usd ?? 0,
      week: s?.week.usd ?? 0,
      weekVoice: s?.week.voiceUSD ?? 0,
      cap: s ? s.capUSD : spend.defaultCap.usd,
      own: s?.capOverride ?? false,
    }
  }
  const order = (subject: string) => seen.get(subject)?.i ?? seen.size
  const accounts = users.map((u) => u.subject).sort((a, b) => order(a) - order(b))
  const others = spend.subjects.map((s) => s.subject).filter((s) => !accounts.includes(s))
  return [...accounts, ...others].map(row)
}

export interface View {
  days: number
  /** With the admins' own use. */
  team: boolean
  /** The Spend section's filters: one subject, one use. */
  who: string | null
  use: string | null
}
const viewOf = (get: (name: string) => unknown): View => ({
  days: [7, 90].find((d) => String(d) === get('days')) ?? 28,
  team: get('team') !== '0',
  who: String(get('who') ?? '') || null,
  use: Object.keys(USES).find((u) => u === get('use')) ?? null,
})
/** `who`: what this address calls it (the server says `subject`). */
export const viewQuery = ({ days, team, who, use }: View, whoIs = 'who'): string =>
  `?${new URLSearchParams({ days: String(days), ...(team ? {} : { team: '0' }), ...(who ? { [whoIs]: who } : {}), ...(use ? { use } : {}) })}`

const notFound = () => new Response('Not Found', { status: 404 })
const refused = (e: unknown): Response => {
  if (e instanceof ApiError && e.status === 403) return notFound()
  throw e
}

export async function admin(c: Ctx): Promise<Response> {
  const p: Person = person(c)
  const view = viewOf((n) => c.url.searchParams.get(n))
  const clock = { ...clockOf(c), language: 'en' as const }
  try {
    const [insights, reviews, spending, spend, users, email] = await Promise.all([
      p.api<Insights>(`/v1/admin/insights${viewQuery(view)}&zone=${encodeURIComponent(clock.timeZone)}`),
      p.api<{ days: ReviewDay[] }>(`/v1/admin/reviews${viewQuery(view)}`),
      p.api<Spending>(`/v1/admin/spend${viewQuery(view, 'subject')}`),
      p.api<Spend>('/v1/admin/usage'),
      p.api<Users>('/v1/admin/users'),
      emailOf(p),
    ])
    const page = <AdminPage clock={clock} email={email} view={view} insights={insights} reviews={reviews.days} spending={spending} spend={spend} people={peopleRows(insights, spend, users)} refused={c.url.searchParams.has('refused')} />
    return await c.render(page, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    return refused(e)
  }
}

/** An empty field goes back to the usual limit. */
const usd = (v: unknown): number | null => (String(v ?? '').trim() === '' ? null : Number(String(v).replace(',', '.')))

/** One person's name and limit (`subject`), or everyone's. */
export async function setLimits(c: Ctx): Promise<Response> {
  const f = c.formData
  const subject = f.get('subject')
  const json = subject
    ? { subjects: [{ subject, label: String(f.get('label') ?? ''), dailyCapUSD: usd(f.get('limit')) }] }
    : { totalCapUSD: usd(f.get('total')), defaultCapUSD: usd(f.get('limit')) }
  const back = (more = '') => redirect(`${routes.admin.href()}${viewQuery(viewOf((n) => f.get(n)))}${more}#people`, 303)
  try {
    await person(c).api('/v1/admin/caps', { method: 'PUT', json })
    return back()
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) return back('&refused')
    return refused(e)
  }
}
