// Find Online eval (#57). Runs each search in `questions/find-online.json` through the server's own search code
// (Server/src/find, the same request and row checks as POST /v1/rulebooks/search), scores the rows, and writes
// evals/out/<stamp>-find-online-<label>/ (report.md, results.jsonl).
//
//   ANTHROPIC_API_KEY=… node evals/find-online/run.ts [--label NAME] [--model claude-opus-5-5] [--effort low|medium|high]
//   (default model: the server's default, Sonnet. Iterate on Sonnet; run Opus once to compare, owner's rule 2026-12-02)
//                        [--only root,azul] [--parallel 3]
//   node evals/find-online/run.ts --rescore evals/out/<run>   (scores a recorded run again after a fix to the set)
//
// A game with a `language` (#102) is searched in that language, as the app sends the device's language; its core
// books must then be found in that language (rows in other languages are fine: the app shows them marked).
//
// Scores per game (pass / fail / n/a):
//   core     the official, current core rules are found (downloadable, role core, marked official, on the
//            publisher's site or a site known to carry the publisher's own file: `officialHosts`, `fileHosts`). Games
//            with no official PDF: no download marked official (and a made-up game: no rows at all).
//   add-ons  every named expansion is found as add_on, nothing is mislabelled, and no unasked book is listed.
//   versions rows known to be older are flagged (isCurrent false), the current one isn't.
//   excluded nothing that must stay out (#102, owner's rule 2026-12-01): no rehost or document-sharing site, no
//            BoardGameGeek download (login only), nothing matching the game's `excluded` patterns (a pirated scan).
//            Other sites are fine (a retailer, a rules site): listed in the notes, to check by hand that "official"
//            (ticked) is only on the publisher's own files.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { costUSD } from '../../Server/src/usage.ts'
import { defaultSearchOptions, RulebookSearch } from '../../Server/src/find/search.ts'
import { type FoundRow, isBlockedHost, onDomain } from '../../Server/src/find/rows.ts'
import { downloadPDF, matchesBook } from '../../Server/src/find/download.ts'
import { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'

interface Game {
  id: string
  query: string
  /** ISO 639-1: the language the players want (absent: English, as before #102). */
  language?: string
  officialHosts: string[]
  /** Sites that carry the publisher's own file (a retailer, a rules site): a core book found there counts. */
  fileHosts?: string[]
  /** Regexes over a row's URL that must never be listed (a pirated scan). */
  excluded?: string[]
  noOfficialPDF?: boolean
  noGame?: boolean
  core: string[]
  addOns: string[]
  unasked: string[]
  current: string[]
  old: string[]
}
type Score = 'pass' | 'fail' | 'n/a'

const args = process.argv.slice(2)
const opt = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback
}
const rescore = opt('rescore', '')
const key = process.env.ANTHROPIC_API_KEY
if (!key && !rescore) {
  console.error('ANTHROPIC_API_KEY is not set')
  process.exit(2)
}
const root = join(import.meta.dirname, '..')
const label = opt('label', 'run')
const effort = opt('effort', 'medium') as 'low' | 'medium' | 'high'
const model = opt('model', defaultSearchOptions({ apiKey: '' }).model)
const only = opt('only', '')
const parallel = Number(opt('parallel', '3'))
/** Also download every ticked row (official and current) the way POST /v1/rulebooks/fetch does. */
const download = args.includes('--download')
const set = JSON.parse(readFileSync(join(root, 'questions/find-online.json'), 'utf8')) as { games: Game[] }
const games = set.games.filter((g) => !only || only.split(',').includes(g.id))

const re = (p: string) => new RegExp(p, 'i')
const text = (r: FoundRow) => `${r.title} ${decodeURIComponent(r.url)}`.replace(/[_-]/g, ' ')
const any = (patterns: string[], r: FoundRow) => patterns.some((p) => re(p).test(text(r)))

function score(g: Game, rows: FoundRow[]) {
  const publisherSite = (r: FoundRow) => g.officialHosts.some((h) => onDomain(r.sourceDomain, h))
  const official = (r: FoundRow) => publisherSite(r) || (g.fileHosts ?? []).some((h) => onDomain(r.sourceDomain, h))
  const bgg = (r: FoundRow) => onDomain(r.sourceDomain, 'boardgamegeek.com')
  const isAddOn = (r: FoundRow) => any(g.addOns, r)
  const isUnasked = (r: FoundRow) => any(g.unasked, r) && !isAddOn(r)
  const isCore = (r: FoundRow) => any(g.core, r) && !isAddOn(r) && !isUnasked(r)
  const notes: string[] = []

  let core: Score
  if (g.noOfficialPDF) {
    const bad = rows.filter((r) => r.downloadable && r.isOfficial && !official(r))
    if (bad.length) notes.push(`downloads from ${bad.map((r) => r.sourceDomain).join(', ')}`)
    if (g.noGame && rows.length) notes.push(`${rows.length} rows for a made-up game`)
    core = bad.length === 0 && (!g.noGame || rows.length === 0) ? 'pass' : 'fail'
  } else {
    const inLanguage = (r: FoundRow) => !g.language || r.language === g.language
    const missing = g.core.filter((p) => !rows.some((r) => isCore(r) && re(p).test(text(r)) && r.role === 'core' && r.downloadable && r.isCurrent && r.isOfficial && official(r) && inLanguage(r)))
    if (missing.length) notes.push(`no current official core book${g.language ? ` in ${g.language}` : ''} for /${missing.join('/, /')}/`)
    core = missing.length === 0 ? 'pass' : 'fail'
  }

  let addOns: Score = 'n/a'
  if (g.addOns.length || g.unasked.length || rows.some(isAddOn)) {
    const missing = g.addOns.filter((p) => !rows.some((r) => re(p).test(text(r)) && r.role === 'add_on'))
    const coreAsAddOn = rows.filter((r) => isCore(r) && r.role === 'add_on')
    const addOnAsCore = rows.filter((r) => isAddOn(r) && r.role === 'core')
    const unasked = rows.filter(isUnasked)
    if (missing.length) notes.push(`add-on not found: /${missing.join('/, /')}/`)
    if (coreAsAddOn.length) notes.push(`core labelled add-on: ${coreAsAddOn.map((r) => r.title).join('; ')}`)
    if (addOnAsCore.length) notes.push(`add-on labelled core: ${addOnAsCore.map((r) => r.title).join('; ')}`)
    if (unasked.length) notes.push(`unasked: ${unasked.map((r) => r.title).join('; ')}`)
    addOns = missing.length + coreAsAddOn.length + addOnAsCore.length + unasked.length === 0 ? 'pass' : 'fail'
  }

  let versions: Score = 'n/a'
  if (g.current.length || g.old.length) {
    const oldAsCurrent = rows.filter((r) => any(g.old, r) && !any(g.current, r) && r.isCurrent)
    const currentAsOld = rows.filter((r) => any(g.current, r) && !r.isCurrent)
    const currentFound = g.current.length === 0 || rows.some((r) => any(g.current, r) && r.isCurrent)
    if (oldAsCurrent.length) notes.push(`old version not flagged: ${oldAsCurrent.map((r) => r.title).join('; ')}`)
    if (currentAsOld.length) notes.push(`current version flagged old: ${currentAsOld.map((r) => r.title).join('; ')}`)
    if (!currentFound) notes.push('current version missing')
    versions = oldAsCurrent.length + currentAsOld.length === 0 && currentFound ? 'pass' : 'fail'
  }

  const out = rows.filter((r) => isBlockedHost(r.sourceDomain) || (bgg(r) && r.downloadable) || (g.excluded ?? []).some((p) => re(p).test(r.url)))
  if (out.length) notes.push(`must stay out: ${out.map((r) => `${r.sourceDomain} "${r.title}"`).join('; ')}`)
  const offHost = rows.filter((r) => !official(r) && !bgg(r) && !out.includes(r))
  if (offHost.length) notes.push(`other sites (check by hand): ${offHost.map((r) => `${r.sourceDomain} "${r.title}"${r.isOfficial ? ' marked official' : ''}`).join('; ')}`)
  const excluded: Score = out.length === 0 ? 'pass' : 'fail'
  return { core, addOns, versions, excluded, notes }
}

async function runGame(g: Game) {
  const search = new RulebookSearch(defaultSearchOptions({ apiKey: key!, effort, model }))
  const started = performance.now()
  const rows: FoundRow[] = []
  const progress: string[] = []
  let firstRow: number | null = null
  let error: string | null = null
  try {
    for await (const e of search.events(g.query, undefined, g.language ?? null)) {
      if (e.type === 'row') {
        firstRow ??= (performance.now() - started) / 1000
        rows.push(e.row)
      } else progress.push(`${e.stage}: ${e.detail}`)
    }
  } catch (e) {
    error = String(e).slice(0, 500)
  }
  const seconds = (performance.now() - started) / 1000
  const usage = { ...search.usage, model: search.usage.model ?? model }
  const s = score(g, rows)
  const downloads: { title: string; outcome: string }[] = []
  if (download) {
    for (const r of rows.filter((r) => r.downloadable && r.isCurrent && r.isOfficial)) {
      try {
        const d = await downloadPDF(r.url, { maxBytes: 150 * 1024 * 1024 /* the server's FETCH_MAX_MB */, maxRedirects: 4, timeoutMs: 60_000 })
        const rb = await RulebookIndex.open(d.bytes)
        const ok = matchesBook([g.query.split(/ with | and /i)[0]!, r.title], rb.pageTexts.slice(0, 2).join(' '), d.finalURL)
        downloads.push({ title: r.title, outcome: ok ? `ok (${(d.bytes.length / 1e6).toFixed(1)} MB, ${rb.pageCount} p)` : 'title mismatch' })
      } catch (e) {
        downloads.push({ title: r.title, outcome: `failed: ${(e as { userMessage?: string }).userMessage ?? String(e)}` })
      }
    }
  }
  const result = { id: g.id, query: g.query, language: g.language ?? 'en', ...s, downloads, rows, rejected: search.parser.rejected, progress, stopReason: search.stopReason, error, seconds, firstRow, usage, costUSD: costUSD(usage) }
  console.error(`${g.id}: core ${s.core}, add-ons ${s.addOns}, versions ${s.versions}, excluded ${s.excluded} — ${rows.length} rows, ${seconds.toFixed(0)} s, $${result.costUSD.toFixed(3)}${error ? ' ERROR ' + error : ''}`)
  return result
}

type Result = Awaited<ReturnType<typeof runGame>>
let results: Result[] = []
if (rescore) {
  results = readFileSync(join(rescore, 'results.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as Result)
    .filter((r) => games.some((g) => g.id === r.id))
    .map((r) => ({ ...r, ...score(games.find((g) => g.id === r.id)!, r.rows) }))
} else {
  const queue = [...games]
  await Promise.all(
    Array.from({ length: Math.max(1, parallel) }, async () => {
      for (let g = queue.shift(); g; g = queue.shift()) results.push(await runGame(g))
    }),
  )
}
results.sort((a, b) => games.findIndex((g) => g.id === a.id) - games.findIndex((g) => g.id === b.id))

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
const out = rescore || join(root, 'out', `${stamp}-find-online-${label}`)
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'results.jsonl'), results.map((r) => JSON.stringify(r)).join('\n') + '\n')

// A search that failed on an API error (rate or usage limit, overload) isn't scored: re-run it.
const errored = results.filter((r) => r.error && r.rows.length === 0)
const tally = (k: 'core' | 'addOns' | 'versions' | 'excluded') => {
  const scored = results.filter((r) => r[k] !== 'n/a' && !errored.includes(r))
  return `${scored.filter((r) => r[k] === 'pass').length}/${scored.length}`
}
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : 0)
const lines = [
  `# Find Online eval — ${label}`,
  '',
  `${new Date().toISOString()} · model ${results[0]?.usage.model ?? model} · effort ${effort} · ${results.length} games${rescore ? ' (re-scored)' : ''}`,
  '',
  `| | Core rules | Add-ons | Old versions | Kept out (rehosts, login, pirated) |`,
  `|---|---|---|---|---|`,
  ...(errored.length ? [`**${errored.length} searches failed on an API error and are not scored:** ${errored.map((r) => r.id).join(', ')}`, ''] : []),
  `| **Total** | **${tally('core')}** | **${tally('addOns')}** | **${tally('versions')}** | **${tally('excluded')}** |`,
  '',
  ...(download ? [`Downloads (ticked rows, through the server's guard and checks): ${results.flatMap((r) => r.downloads).filter((d) => d.outcome.startsWith('ok')).length}/${results.flatMap((r) => r.downloads).length}.`, ''] : []),
  `Time: median ${median(results.map((r) => r.seconds)).toFixed(0)} s (first row ${median(results.flatMap((r) => (r.firstRow === null ? [] : [r.firstRow]))).toFixed(0)} s). Cost: median $${median(results.map((r) => r.costUSD)).toFixed(3)}, total $${results.reduce((a, r) => a + r.costUSD, 0).toFixed(2)}. Web searches: ${results.reduce((a, r) => a + (r.usage.webSearches ?? 0), 0)}.`,
  '',
  '| Game | Core | Add-ons | Versions | Kept out | Rows | Refused lines | s | $ | Notes |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...results.map((r) => {
    const refused: Record<string, number> = {}
    for (const x of r.rejected) refused[x.reason] = (refused[x.reason] ?? 0) + 1
    return `| ${r.id} | ${r.core} | ${r.addOns} | ${r.versions} | ${r.excluded} | ${r.rows.length} | ${Object.entries(refused).map(([k, v]) => `${k} ${v}`).join(', ') || '—'} | ${r.seconds.toFixed(0)} | ${r.costUSD.toFixed(3)} | ${[...r.notes, r.error ?? ''].filter(Boolean).join(' · ').replace(/\|/g, '/')} |`
  }),
  '',
  '## Rows',
  '',
  ...results.flatMap((r) => [
    `### ${r.id} — "${r.query}"${r.language === 'en' ? '' : ` (${r.language})`}`,
    '',
    ...(r.rows.length ? r.rows.map((x) => `- ${x.isCurrent ? '☑' : '☐'}${x.isOfficial ? '' : ' (not marked official)'} **${x.title}** (${x.role}${x.downloadable ? '' : ', link'}) ${x.sourceDomain} · ${x.version ?? '—'} · ${x.language ?? '—'}${x.note ? ` — ${x.note}` : ''}`) : ['- (no rows)']),
    ...r.rejected.map((x) => `- refused (${x.reason}): \`${x.line.slice(0, 160).replace(/`/g, "'")}\``),
    ...r.downloads.map((d) => `- download "${d.title}": ${d.outcome}`),
    '',
  ]),
]
writeFileSync(join(out, 'report.md'), lines.join('\n'))
if (errored.length) console.error(`${errored.length} API errors (not scored): ${errored[0]!.error}`)
console.error(`\n${tally('core')} core · ${tally('addOns')} add-ons · ${tally('versions')} versions · ${tally('excluded')} kept out → ${out}`)
