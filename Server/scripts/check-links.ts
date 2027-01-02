import { appendFileSync } from 'node:fs'
import { AGENT, allows, checkLink, type LinkState } from '../src/find/linkCheck.ts'
import { type Listed, listedRulebooks } from '../src/find/picks.ts'

// npm run check-links: reads the start of every file on our list (src/find/rulebooks.tsv) and says which links are dead
// or now give another file. One site is asked one thing every 3 seconds, and only what its robots.txt allows: this is a
// robot, unlike a download for a player (decision 2027-01-02). The links it can't ask about are only counted.

/** At the same time: many more, and they all seem not to answer. */
const SITES = 8
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const bySite = new Map<string, Listed[]>()
const seen = new Set<string>()
for (const b of listedRulebooks()) {
  if (!b.url || b.source === 'ours' || seen.has(b.url)) continue
  seen.add(b.url)
  const site = new URL(b.url).origin
  bySite.set(site, [...(bySite.get(site) ?? []), b])
}

/** Its text, '' when it has none, null when it can't be read: then nothing is asked of the site. */
const robotsOf = (site: string): Promise<string | null> =>
  fetch(`${site}/robots.txt`, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(20_000) }).then(
    async (r) => (r.ok ? await r.text() : r.status < 500 ? '' : null),
    () => null,
  )

/** Links on sites closed to robots: never asked about. */
let closed = 0
const found: { book: Listed; state: LinkState; why: string }[] = []
// The site with the most links first: it takes the longest.
const queue = [...bySite].sort((a, b) => b[1].length - a[1].length)
const worker = async (): Promise<void> => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [site, books] = next
    const robots = (await robotsOf(site)) ?? (await wait(10_000).then(() => robotsOf(site)))
    for (const book of books) {
      const url = new URL(book.url)
      if (robots !== null && !allows(robots, url.pathname + url.search)) {
        closed++
        continue
      }
      await wait(3000)
      let state: LinkState = 'not checked'
      let why = "the site didn't answer"
      if (robots !== null) {
        const check = (): Promise<LinkState> => checkLink(book, fetch, (reason) => (why = reason))
        state = await check()
        if (state !== 'ok') {
          await wait(10_000)
          state = await check()
        }
      }
      found.push({ book, state, why })
    }
  }
}
await Promise.all(Array.from({ length: SITES }, worker))

const lines = [`${found.filter((f) => f.state === 'ok').length} of ${found.length} links work. ${closed} more are on sites closed to robots: not checked.`]
for (const state of ['dead', 'changed', 'not checked'] as const) {
  const some = found.filter((f) => f.state === state)
  if (some.length) lines.push('', `**${state}** (${some.length})`, '', ...some.map(({ book, why }) => `- ${book.game} (${book.language}): ${book.url}${state === 'not checked' ? ` (${why})` : ''}`))
}
console.log(lines.join('\n'))
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`)
// A run that reached few sites says nothing: it fails too.
const reached = found.filter((f) => f.state !== 'not checked').length
process.exit(found.some((f) => f.state === 'dead' || f.state === 'changed') || reached < found.length / 2 ? 1 : 0)
