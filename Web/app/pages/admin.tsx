import type { Handle, RemixNode } from 'remix/component'

import { type Insights, type PersonRow, type Spend, type View, viewQuery } from '../admin.tsx'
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
export function AdminPage(handle: Handle<{ clock: Clock; email: string; view: View; insights: Insights; spend: Spend; people: PersonRow[]; refused: boolean }>) {
  return () => {
    const { clock, email, view, insights: i, spend, people, refused } = handle.props
    const { start } = i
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
            <Tile name="Questions" value={i.questions} detail={`in ${i.sessions} ${i.sessions === 1 ? 'session' : 'sessions'}`} />
            <Tile name="Thumbs down" value={i.bad} detail={`of ${i.rated} rated${share(i.bad, i.rated)}`} />
            <Tile name="“The rules don’t say”" value={i.notCovered} detail={`of ${i.questions} answers${share(i.notCovered, i.questions)}`} />
          </dl>
          <section>
            <h2>Questions per day</h2>
            <PerDay days={i.perDay} />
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
            <p class="hint">Spend counts days in UTC, answers and voice together. The voice is at Google’s list price: its free allowance isn’t taken off. Everything here comes from what the library keeps; questions are never shown.</p>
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

function PerDay(handle: Handle<{ days: Insights['perDay'] }>) {
  return () => {
    const { days } = handle.props
    const top = scaleTop(Math.max(...days.map((d) => d.questions)))
    const ends = [days[0]!, days[Math.floor(days.length / 2)]!, days.at(-1)!]
    return (
      <>
        <div class="per-day" role="img" aria-label={`${days.reduce((n, d) => n + d.questions, 0)} questions over ${days.length} days; the table below has each day.`}>
          <span class="line" style="bottom: 100%">{top}</span>
          <span class="line" style="bottom: 50%">{top / 2}</span>
          <div>
            {days.map((d) => (
              <i key={d.day} title={`${shortDay(d.day)}: ${d.questions}`}>
                <b style={`height: ${(d.questions / top) * 100}%`}></b>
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
              {days.filter((d) => d.questions).reverse().map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td class="n">{d.questions}</td>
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
