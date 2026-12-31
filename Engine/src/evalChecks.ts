import type { Answer } from './answer/contract.ts'

// What an answer must be, checked by code: free, and the same every time. The LLM judge (`bench judge`) is for rulings, where
// the words can differ.

export interface Expect {
  /** Any of these. */
  confidence?: string[]
  /** Points counted: the verdict's number and the sum of the steps. */
  total?: number
  /** How many steps, at least and at most. */
  steps?: [number, number]
  /** Each has to be in the verdict (regular expressions, any case). */
  verdict?: string[]
  /** Each has to be somewhere in the verdict or the steps (regular expressions, any case). */
  says?: string[]
  /** None may be there. */
  never?: string[]
  /** Each has to be in the assumptions. */
  assumes?: string[]
  /** Each has to be in what is said out loud, in 45 words at most. */
  spoken?: string[]
}

export interface Check {
  name: string
  ok: boolean
  got?: string
}

export function check(a: Answer | null, e: Expect): Check[] {
  if (!a) return [{ name: 'an answer', ok: false }]
  const out: Check[] = []
  const add = (name: string, ok: boolean, got?: unknown): void => void out.push({ name, ok, ...(ok ? {} : { got: String(got).slice(0, 400) }) })
  const has = (text: string, pattern: string): boolean => new RegExp(pattern, 'iu').test(text)
  const text = [a.verdict, ...a.steps.map((s) => `${s.title ?? ''}: ${s.text}`)].join('\n')
  if (e.confidence) add(`is ${e.confidence.join(' or ')}`, e.confidence.includes(a.confidence), `${a.confidence}: ${a.verdict}`)
  for (const p of e.verdict ?? []) add(`verdict says /${p}/`, has(a.verdict, p), a.verdict)
  if (e.total !== undefined) {
    add(`says ${e.total}`, Number(/-?\d+/.exec(a.verdict)?.[0]) === e.total, a.verdict)
    const points = a.steps.map((s) => s.points)
    add(`its steps add up to ${e.total}`, points.every((p) => p !== undefined) && points.reduce((n, p) => n! + p!, 0) === e.total, a.steps.map((s) => `${s.title}: ${s.points}`).join(', '))
  }
  if (e.steps) add(`${e.steps[0]} to ${e.steps[1]} steps`, a.steps.length >= e.steps[0] && a.steps.length <= e.steps[1], a.steps.length)
  for (const p of e.says ?? []) add(`says /${p}/`, has(text, p), text)
  for (const p of e.never ?? []) add(`never says /${p}/`, !has(text, p), text)
  for (const p of e.assumes ?? []) add(`assumes /${p}/`, a.assumptions.some((x) => has(x, p)), a.assumptions.join(' | '))
  if (e.spoken) {
    const said = a.spoken_answer ?? ''
    for (const p of e.spoken) add(`says out loud /${p}/`, has(said, p), said)
    add('is short enough to hear', said !== '' && said.split(/\s+/).length <= 45, said)
  }
  return out
}
