import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// `engine compare --live A,B`: two bench-format runs of the same question set side by side (Swift `bench run`;
// TS `engine run` + `bench judge`). Markdown table.

interface LiveRecord {
  id: string
  position: string
  status: string
  tFirstToken?: number
  tVerdict?: number
  tFirstStep?: number
  tFirstHighlight?: number
  tTotal?: number
  costUSD?: number
  answer?: { verdict: string; confidence: string } | null
  judge?: { label: string } | null
  evidencePageCorrect?: boolean
  highlights: { quote?: string | null; outcome: string; rects?: number }[]
}

const load = (d: string): LiveRecord[] =>
  readFileSync(join(d, 'results.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as LiveRecord)

const pct = (a: number, b: number): string => (b === 0 ? '–' : `${Math.round((100 * a) / b)}%`)

export function compareLive(swiftDir: string, tsDir: string): string {
  const runs = [
    ['Swift (Core)', load(swiftDir)],
    ['TS (Engine)', load(tsDir)],
  ] as const
  const q = (xs: number[], p: number): string => {
    if (!xs.length) return '–'
    const s = [...xs].sort((a, b) => a - b)
    return s[Math.min(s.length - 1, Math.floor(p * s.length))]!.toFixed(1)
  }
  const out: string[] = ['| | ' + runs.map(([n]) => n).join(' | ') + ' |', '|---|' + runs.map(() => '---').join('|') + '|']
  const row = (label: string, f: (r: LiveRecord[]) => string): void => {
    out.push(`| ${label} | ${runs.map(([, r]) => f(r)).join(' | ')} |`)
  }
  const ok = (r: LiveRecord[]): LiveRecord[] => r.filter((x) => x.status === 'ok')
  const notCold = (r: LiveRecord[]): LiveRecord[] => ok(r).filter((x) => x.position !== 'cold')
  const num = (r: LiveRecord[], k: keyof LiveRecord): number[] => r.map((x) => x[k]).filter((v): v is number => typeof v === 'number')
  row('Answered (status ok)', (r) => `${ok(r).length}/${r.length}`)
  row('Judge: correct / partial / incorrect', (r) => {
    const c = (l: string): number => r.filter((x) => x.judge?.label === l).length
    return `${c('correct')} / ${c('partially_correct')} / ${c('incorrect')}`
  })
  row('Cites an expected page', (r) => `${r.filter((x) => x.evidencePageCorrect).length}/${r.filter((x) => x.evidencePageCorrect !== undefined).length}`)
  row('Verdict median / p90 (s, warm + follow-ups)', (r) => `${q(num(notCold(r), 'tVerdict'), 0.5)} / ${q(num(notCold(r), 'tVerdict'), 0.9)}`)
  row('Step 1 median / p90 (s)', (r) => `${q(num(notCold(r), 'tFirstStep'), 0.5)} / ${q(num(notCold(r), 'tFirstStep'), 0.9)}`)
  row('Step 1 highlight ready, median (s)', (r) => (num(notCold(r), 'tFirstHighlight').length ? q(num(notCold(r), 'tFirstHighlight'), 0.5) : 'matched on the phone after step 1'))
  row('Total median (s)', (r) => q(num(notCold(r), 'tTotal'), 0.5))
  row('Cost, all questions (USD)', (r) => `$${num(r, 'costUSD').reduce((a, b) => a + b, 0).toFixed(2)}`)
  row('Cost, warm + follow-ups (USD)', (r) => `$${num(notCold(r), 'costUSD').reduce((a, b) => a + b, 0).toFixed(2)}`)
  const hl = (r: LiveRecord[]) => r.flatMap((x) => x.highlights).filter((h) => h.quote)
  row('Quotes', (r) => String(hl(r).length))
  row('Found on the cited page', (r) => String(hl(r).filter((h) => h.outcome === 'matched' || h.outcome === 'partial').length))
  row('Found anywhere', (r) => String(hl(r).filter((h) => h.outcome !== 'not_matched').length))
  row('Located (spotlight, not whole page)', (r) => {
    const h = hl(r)
    const n = h.filter((x) => (x.rects ?? 0) > 0).length
    return `${n} (${pct(n, h.length)})`
  })
  const ts = new Map(runs[1][1].map((r) => [r.id, r]))
  let sameConf = 0
  let both = 0
  const judgeDiff: string[] = []
  for (const s of runs[0][1]) {
    const t = ts.get(s.id)
    if (!t?.answer || !s.answer) continue
    both++
    if (t.answer.confidence === s.answer.confidence) sameConf++
    if (s.judge?.label !== t.judge?.label) judgeDiff.push(`${s.id}: ${s.judge?.label ?? '–'} → ${t.judge?.label ?? '–'}`)
  }
  out.push(`\nSame confidence on ${sameConf}/${both} questions. Judge labels that differ (Swift → TS): ${judgeDiff.join('; ') || 'none'}.`)
  return out.join('\n') + '\n'
}
