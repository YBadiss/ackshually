import type { Handle, RemixNode } from 'remix/component'

import { type Choosable, type Insights, type PersonRow, type ReviewDay, type Spend, spendChoices, type Spending, type View, viewQuery } from '../admin.tsx'
import { type Clock, dayText } from '../library.ts'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { scaleTop } from '../scale.ts'
import { Document } from './document.tsx'
import { Bar, Dialog } from './parts.tsx'

const money = (n: number): string => (n > 0 && n < 0.005 ? '<$0.01' : `$${n.toFixed(2)}`)
const PLATFORMS: Record<string, string> = { ios: 'iPhone', web: 'Web' }
/** With few answers a share says little: the count alone. */
const share = (n: number, of: number): string => (of >= 20 ? ` · ${Math.round((n / of) * 100)}%` : '')

/** Everything's charts are plain boxes sized in percent: no script, and they fit any screen. */
export function AdminPage(handle: Handle<{ clock: Clock; email: string; view: View; insights: Insights; reviews: ReviewDay[]; spending: Spending; spend: Spend; people: PersonRow[]; refused: boolean }>) {
  return () => {
    const { clock, email, view, insights: i, reviews, spending, spend, people, refused } = handle.props
    const { start } = i
    const choices = spendChoices(spending, people, view)
    return (
      <Document title="Admin" language="en">
        <Bar language="en" email={email} />
        <main class="page admin">
          <div class="heading">
            <h1>Usage</h1>
            <nav class="filters">
              <Choice label="Period" view={view} options={[7, 28, 90].map((days) => ({ text: `${days} days`, view: { ...view, days } }))} />
              <Choice label="Who counts" view={view} options={[{ text: 'Everyone', view: { ...view, team: true } }, { text: 'Without me', view: { ...view, team: false } }]} />
            </nav>
          </div>
          <dl class="tiles">
            <Tile name="Active people" value={i.active} detail={`of ${i.people} signed in`} />
            <Tile name="Questions" value={i.questions} detail={`in ${i.sessions} ${i.sessions === 1 ? 'conversation' : 'conversations'}`} />
            <Tile name="Thumbs down" value={i.bad} detail={`of ${i.rated} rated${share(i.bad, i.rated)}`} />
            <Tile name="“The rules don’t say”" value={i.notCovered} detail={`of ${i.questions} answers${share(i.notCovered, i.questions)}`} />
          </dl>
          <section>
            <h2>Questions per day</h2>
            <PerDay what="questions" days={i.perDay.map((d) => ({ day: d.day, n: d.questions }))} />
          </section>
          <section id="review">
            <h2>Daily review</h2>
            <p class="hint">Each night Claude reads the day’s questions and answers, without who asked, and picks what may be worth a look. It sees the passages quoted, not the whole rulebook: these are leads, not proof.</p>
            <Reviews days={reviews} />
          </section>
          <section id="spend">
            <h2>Spend</h2>
            <p class="total">
              <strong>{money(spending.totalUSD)}</strong> in {view.days} days
              {(view.use || view.who) && (
                <>
                  {' '}
                  for {[view.use, view.who].map((id) => [...choices.uses, ...choices.people].find((x) => x.id === id)?.name).filter(Boolean).join(', ')}{' '}
                  <a class="link" href={`${routes.admin.href()}${viewQuery({ ...view, who: null, use: null })}#spend`} data-rmx-document>
                    Show all
                  </a>
                </>
              )}
            </p>
            <PerDay what="spent" unit={0.01} text={money} days={spending.perDay.map((d) => ({ day: d.day, n: d.usd }))} />
            <p class="hint">Choose a use or a person to see only their spend.</p>
            <div class="columns">
              <section>
                <h3>By use</h3>
                <Pick all="All uses" rows={choices.uses} chosen={view.use} to={(use) => viewQuery({ ...view, use })} />
              </section>
              <section>
                <h3>By person</h3>
                <Pick all="Everyone" rows={choices.people} chosen={view.who} to={(who) => viewQuery({ ...view, who })} />
              </section>
            </div>
            <p class="hint">
              Only the services paid by use: Claude, the rulebook search and Google’s voice. The server, the database and email are fixed monthly costs, not recorded here. Questions include setup guides. What each request was for is a guess until early January 2027:
              Questions asked out loud and scores from before then count as questions. Days are in UTC.
            </p>
          </section>
          <div class="columns">
            <section>
              <h2>Getting started</h2>
              <p class="hint">People who reached each step, ever</p>
              <Bars
                rows={[
                  ['Invited', start.invited],
                  ['Signed in', start.signedIn],
                  ['Added their own game', start.added],
                  ['Asked a question', start.asked],
                  ['Came back another day', start.cameBack],
                ]}
              />
            </section>
            <section>
              <h2>Most asked games</h2>
              <p class="hint">Questions</p>
              {i.games.length ? <Bars rows={i.games.map((g) => [g.title, g.questions, `${g.people} ${g.people === 1 ? 'person' : 'people'}`])} /> : <p class="hint">No questions in this period.</p>}
            </section>
          </div>
          <section id="people">
            <h2>People and spend</h2>
            {refused && (
              <p class="error" role="alert">
                Not saved: a limit goes from $0 to {money(spend.maxCapUSD)}, a name up to 60 characters.
              </p>
            )}
            <div class="limits">
              <p>
                <strong>{money(spend.total.todayUSD)}</strong> of {money(spend.total.usd)} today, everyone ({money(spend.total.todayVoiceUSD)} of it for the voice). Each person: up to {money(spend.defaultCap.usd)} a day.
              </p>
              <button type="button" class="link" commandfor="limits" command="show-modal">
                Change
              </button>
            </div>
            <Meter value={spend.total.todayUSD} of={spend.total.usd} />
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th class="wide">Uses</th>
                  <th>Last seen</th>
                  <th class="n">Questions</th>
                  <th class="n">Today</th>
                  <th class="n wide">7 days</th>
                  <th class="n wide">of it, voice</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {people.map((p, n) => (
                  <tr key={p.subject}>
                    <td>
                      <strong>{p.name.split(/(?=@)/).flatMap((part, i) => (i ? [<wbr />, part] : [part]))}</strong>
                      {(p.disabled || (p.email && p.email !== p.name)) && <small>{[p.email !== p.name && p.email, p.disabled && 'Disabled'].filter(Boolean).join(' · ')}</small>}
                    </td>
                    <td class="wide">{p.platforms.map((x) => PLATFORMS[x] ?? x).join(', ')}</td>
                    <td>{p.lastSeen ? dayText(p.lastSeen, clock, words('en')) : 'Not yet'}</td>
                    <td class="n">{p.questions ?? ''}</td>
                    <td class="n">
                      {money(p.today)}
                      {p.own && p.cap !== null && <small>of {money(p.cap)}</small>}
                    </td>
                    <td class="n wide">{money(p.week)}</td>
                    <td class="n wide">{money(p.weekVoice)}</td>
                    <td class="n">
                      <button type="button" class="link" commandfor={`person-${n}`} command="show-modal" aria-label={`Edit ${p.name}`}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p class="hint">Spend counts days in UTC, answers and voice together. The voice is at Google’s list price: its free allowance isn’t taken off. Everything here comes from what the library keeps. Questions are only shown in the daily review, without who asked.</p>
          </section>
          <Dialog id="limits" title="Daily limits" cancel="Cancel">
            <LimitForm view={view}>
              <Money name="total" label="Everyone together" value={spend.total.override ? spend.total.usd : null} usual={spend.total.envUSD} max={spend.maxCapUSD} />
              <Money name="limit" label="Each person" value={spend.defaultCap.override ? spend.defaultCap.usd : null} usual={spend.defaultCap.envUSD} max={spend.maxCapUSD} />
            </LimitForm>
          </Dialog>
          {people.map((p, n) => (
            <Dialog key={p.subject} id={`person-${n}`} title={p.email ?? p.name} cancel="Cancel">
              <LimitForm view={view}>
                <input type="hidden" name="subject" value={p.subject} />
                <label for={`label-${n}`}>Name</label>
                <input id={`label-${n}`} class="input" name="label" value={p.label ?? ''} maxLength={60} autoComplete="off" />
                <Money id={`limit-${n}`} name="limit" label="Daily limit" value={p.own ? p.cap : null} usual={p.own ? null : p.cap} max={spend.maxCapUSD} />
              </LimitForm>
            </Dialog>
          ))}
        </main>
      </Document>
    )
  }
}

function Choice(handle: Handle<{ label: string; view: View; options: { text: string; view: View }[] }>) {
  return () => {
    const { label, view, options } = handle.props
    return (
      <div class="choice" role="group" aria-label={label}>
        {options.map((o) => (
          <a key={o.text} href={routes.admin.href() + viewQuery(o.view)} aria-current={viewQuery(o.view) === viewQuery(view) ? 'true' : undefined} data-rmx-document>
            {o.text}
          </a>
        ))}
      </div>
    )
  }
}

function Tile(handle: Handle<{ name: string; value: number; detail: string }>) {
  return () => (
    <div>
      <dt>{handle.props.name}</dt>
      <dd>
        <strong>{handle.props.value}</strong>
        <small>{handle.props.detail}</small>
      </dd>
    </div>
  )
}

const shortDay = (d: string): string => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))

/** `unit`: the smallest step of the scale. */
function PerDay(handle: Handle<{ what: string; days: { day: string; n: number }[]; unit?: number; text?: (n: number) => string }>) {
  return () => {
    const { what, days, unit, text = String } = handle.props
    const top = scaleTop(Math.max(...days.map((d) => d.n)), unit)
    const mark = (n: number) => text(n).replace('.00', '')
    const ends = [days[0]!, days[Math.floor(days.length / 2)]!, days.at(-1)!]
    return (
      <>
        <div class="per-day" role="img" aria-label={`${text(days.reduce((n, d) => n + d.n, 0))} ${what} over ${days.length} days; the table below has each day.`}>
          <span class="line" style="bottom: 100%">{mark(top)}</span>
          <span class="line" style="bottom: 50%">{mark(top / 2)}</span>
          <div>
            {days.map((d) => (
              <i key={d.day} title={`${shortDay(d.day)}: ${text(d.n)}`}>
                <b style={`height: ${(d.n / top) * 100}%`}></b>
              </i>
            ))}
          </div>
        </div>
        <div class="dates" aria-hidden="true">
          {ends.map((d) => (
            <span key={d.day}>{shortDay(d.day)}</span>
          ))}
        </div>
        <details>
          <summary>As a table</summary>
          <table>
            <tbody>
              {days.filter((d) => d.n).reverse().map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td class="n">{text(d.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </>
    )
  }
}

/** Name, bar, number; the third value shows on hover. */
function Bars(handle: Handle<{ rows: [string, number, string?][] }>) {
  return () => {
    const { rows } = handle.props
    const top = Math.max(1, ...rows.map((r) => r[1]))
    return (
      <ul class="bars">
        {rows.map(([name, n, more]) => (
          <li key={name} title={`${name}: ${n}${more ? `, ${more}` : ''}`}>
            <span>{name}</span>
            <i>
              <b style={`width: ${(n / top) * 100}%`}></b>
            </i>
            <em>{n}</em>
          </li>
        ))}
      </ul>
    )
  }
}

const REVIEW_DAYS = 5

function Reviews(handle: Handle<{ days: ReviewDay[] }>) {
  return () => {
    const today = new Date().toISOString().slice(0, 10)
    const { days } = handle.props
    if (!days.length) return <p class="hint">No questions in this period.</p>
    const more = days.slice(REVIEW_DAYS)
    return (
      <>
        {days.slice(0, REVIEW_DAYS).map((d) => (
          <Review key={d.day} day={d} today={today} />
        ))}
        {more.length > 0 && (
          <details>
            <summary>{more.length} earlier {more.length === 1 ? 'day' : 'days'}</summary>
            {more.map((d) => (
              <Review key={d.day} day={d} today={today} />
            ))}
          </details>
        )}
      </>
    )
  }
}

/** A day: only the counts that say something, then what to look into. */
function Review(handle: Handle<{ day: ReviewDay; today: string }>) {
  return () => {
    const { day: d, today } = handle.props
    const counts = ([[d.asked, 'asked'], [d.bad, 'rated wrong'], [d.notCovered, 'not covered'], [d.failed, 'failed'], [d.slow, 'slow']] as const).filter(([n]) => n)
    const unread = d.read === null ? (d.asked ? (d.day === today ? 'read tonight' : 'not read') : '') : d.read < d.asked ? `${d.read} read` : ''
    return (
      <article class="day">
        <h3>
          {shortDay(d.day)} <small>{[...counts.map(([n, what]) => `${n} ${what}`), unread].filter(Boolean).join(' · ')}</small>
        </h3>
        {d.notes.length > 0 && (
          <ul>
            {d.notes.map((n, i) => (
              <li key={i}>
                <small>{n.game}</small>
                <q>{n.question}</q>
                <p>{n.note}</p>
              </li>
            ))}
          </ul>
        )}
      </article>
    )
  }
}

const PICK_ROWS = 8

/** What each choice cost, and the filter: a line shows only its spend, the first one everything again. */
function Pick(handle: Handle<{ all: string; rows: Choosable[]; chosen: string | null; to: (id: string | null) => string }>) {
  return () => {
    const { all, rows, chosen, to } = handle.props
    const top = Math.max(...rows.map((r) => r.usd), 0.01)
    const line = (id: string | null, name: string, usd: number) => (
      <li key={id ?? ''}>
        <a href={`${routes.admin.href()}${to(id)}#spend`} title={`${name}: ${money(usd)}`} aria-current={id === chosen ? 'true' : undefined} data-rmx-document>
          <span>{name}</span>
          <i>{id !== null && <b style={`width: ${(usd / top) * 100}%`}></b>}</i>
          <em>{money(usd)}</em>
        </a>
      </li>
    )
    const more = rows.slice(PICK_ROWS)
    return (
      <>
        <ul class={`bars pick${chosen ? ' chosen' : ''}`}>
          {line(null, all, rows.reduce((n, r) => n + r.usd, 0))}
          {rows.slice(0, PICK_ROWS).map((r) => line(r.id, r.name, r.usd))}
        </ul>
        {more.length > 0 && (
          <details open={more.some((r) => r.id === chosen)}>
            <summary>{more.length} more</summary>
            <ul class={`bars pick${chosen ? ' chosen' : ''}`}>{more.map((r) => line(r.id, r.name, r.usd))}</ul>
          </details>
        )}
      </>
    )
  }
}

function Meter(handle: Handle<{ value: number; of: number }>) {
  return () => {
    const { value, of } = handle.props
    return (
      <div class="meter" aria-hidden="true">
        <b class={value >= of ? 'full' : undefined} style={`width: ${of > 0 ? Math.min(100, (value / of) * 100) : 100}%`}></b>
      </div>
    )
  }
}

function LimitForm(handle: Handle<{ view: View; children?: RemixNode }>) {
  return () => {
    const { view, children } = handle.props
    return (
      <form method="post" action={routes.setLimits.href()} data-rmx-document>
        <input type="hidden" name="days" value={view.days} />
        <input type="hidden" name="team" value={view.team ? '1' : '0'} />
        {view.who && <input type="hidden" name="who" value={view.who} />}
        {view.use && <input type="hidden" name="use" value={view.use} />}
        {children}
        <button class="button wide">Save</button>
      </form>
    )
  }
}

/** Empty: back to `usual`. */
function Money(handle: Handle<{ id?: string; name: string; label: string; value: number | null; usual: number | null; max: number }>) {
  return () => {
    const { name, id = name, label, value, usual, max } = handle.props
    return (
      <>
        <label for={id}>{label}, in dollars (empty: the usual one)</label>
        <input id={id} class="input" type="number" inputMode="decimal" name={name} value={value ?? ''} placeholder={usual === null ? '' : usual.toFixed(2)} min="0" max={max} step="0.01" autoComplete="off" />
      </>
    )
  }
}
