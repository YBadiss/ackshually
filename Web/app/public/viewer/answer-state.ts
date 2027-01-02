import type { Answer as Saved, Evidence } from '../../../../Engine/src/answer/contract.ts'
import type { AnswerEvent } from '../../../../Engine/src/answer/stream.ts'
import type { EngineEvent } from '../../../../Engine/src/highlights.ts'
import type { MatchOutcome } from '../../../../Engine/src/match/quoteMatcher.ts'
import type { Words } from '../words.ts'
import type { Quote } from './book.ts'

// The answer as the screen shows it, built one stream event at a time, or from one saved before.

/** `counted`: it says what something scores. */
export type Step = { title: string; text: string; quotes: Quote[]; ready: boolean; counted?: boolean }
export type Branch = { condition: string; verdict: string; steps: Step[] }
export type Phase = 'waiting' | 'streaming' | 'done' | 'stopped' | 'failed'
export type Confidence = Extract<AnswerEvent, { type: 'confidence' }>['confidence']
export type Answer = {
  question: string
  /** The ids of the photos asked with. */
  photos: string[]
  phase: Phase
  restated: string
  verdict: string
  /** The short answer, to read at a glance or to hear; '' for an answer from before it. */
  spoken: string
  confidence: Confidence | null
  steps: Step[]
  branches: Branch[]
  assumptions: string[]
}

export type StreamEvent = Exclude<EngineEvent, { type: 'completed' }> | { type: 'completed'; result?: { answer: Pick<Saved, 'assumptions'> } }

export const newAnswer = (question: string, photos: string[] = []): Answer => ({ question, photos, phase: 'waiting', restated: '', verdict: '', spoken: '', confidence: null, steps: [], branches: [], assumptions: [] })
export const isBusy = (a: Answer): boolean => a.phase === 'waiting' || a.phase === 'streaming'

const blank = (): Step => ({ title: '', text: '', quotes: [], ready: false })
const withStep = (steps: Step[], index: number, change: (s: Step) => Step): Step[] => {
  const next = [...steps]
  while (next.length <= index) next.push(blank())
  next[index] = change(next[index]!)
  return next
}

/** What scores, with its points when they were counted ("Trees: 18"). */
const titleOf = (s: Saved['steps'][number]): string => (s.points === undefined ? (s.title ?? '') : [s.title, s.points].filter((x) => x !== null).join(': '))

const counted = (s: Saved['steps'][number]): Pick<Step, 'counted'> => (typeof s.points === 'number' ? { counted: true } : {})

export function apply(a: Answer, e: StreamEvent): Answer {
  switch (e.type) {
    case 'first_token':
      return { ...a, phase: 'streaming' }
    case 'restated_question':
      return { ...a, restated: e.text }
    case 'verdict':
      return { ...a, verdict: e.text }
    case 'confidence':
      return { ...a, confidence: e.confidence }
    case 'spoken_answer':
      return { ...a, spoken: e.text }
    case 'evidence':
      return a // Its highlight follows at once, with the place on the page.
    case 'highlight': {
      const { target } = e
      const place = (s: Step): Step => {
        const quotes = [...s.quotes]
        quotes[target.index] = quoteFrom(e.evidence, e.outcome)
        return { ...s, quotes }
      }
      if (target.kind === 'step') return { ...a, steps: withStep(a.steps, target.step, place) }
      return { ...a, branches: a.branches.map((b, i) => (i === target.branch ? { ...b, steps: withStep(b.steps, target.step, place) } : b)) }
    }
    case 'step':
      return { ...a, steps: withStep(a.steps, e.index, (s) => ({ ...s, title: titleOf(e.step), text: e.step.text, ready: true, ...counted(e.step) })) }
    case 'branch': {
      const steps = e.branch.steps.map((s) => ({ title: s.title ?? '', text: s.text, quotes: [], ready: true }))
      return { ...a, branches: [...a.branches, { condition: e.branch.condition, verdict: e.branch.verdict, steps }] }
    }
    case 'completed':
      return { ...a, phase: 'done', assumptions: e.result?.answer.assumptions ?? [] }
  }
}

export function quoteFrom(evidence: Evidence, outcome: MatchOutcome | null): Quote {
  if (outcome && outcome.kind !== 'not_matched' && outcome.match.rects.length) {
    return { page: outcome.match.page, rects: outcome.match.rects, note: outcome.match.layout === 'partial' ? 'partial' : null }
  }
  if (evidence.box) return { page: evidence.page, rects: [evidence.box], note: null }
  return { page: evidence.page, rects: [], note: evidence.quote ? 'missing' : 'figure' }
}

/** The quotes of a saved answer, in the order `fromSaved` takes their places. */
export const evidenceOf = (a: Saved): Evidence[] => [...a.steps, ...a.branches.flatMap((b) => b.steps)].flatMap((s) => s.evidence)

export function fromSaved(question: string, a: Saved, places: Quote[], photos: string[] = []): Answer {
  let n = 0
  const steps = (all: Saved['steps']): Step[] => all.map((s) => ({ title: titleOf(s), text: s.text, quotes: s.evidence.map(() => places[n++]!), ready: true, ...counted(s) }))
  return {
    question,
    photos,
    phase: 'done',
    restated: a.restated_question,
    verdict: a.verdict,
    spoken: a.spoken_answer ?? '',
    confidence: a.confidence,
    steps: steps(a.steps),
    branches: a.branches.map((b) => ({ condition: b.condition, verdict: b.verdict, steps: steps(b.steps) })),
    assumptions: a.assumptions,
  }
}

/** Stop: what has arrived stays, without the step that was half-way. With no step yet there's nothing to keep. */
export function stop(a: Answer): Answer | null {
  const steps = a.steps.filter((s) => s.ready)
  return steps.length ? { ...a, phase: 'stopped', steps } : null
}

/** The cards on the shelf. While more may come, the last one is the next step loading, so a step fills in where its placeholder was. */
export function cards(a: Answer, branch: number | null): Step[] {
  if (branch !== null) return a.branches[branch]?.steps ?? []
  // "I need more" has no steps to wait for.
  if (!isBusy(a) || a.confidence === 'needs_more') return a.steps
  return a.steps.some((s) => !s.ready) ? a.steps : [...a.steps, blank()]
}

export function proofLine(a: Answer, steps: Step[], label: (page: number) => string, t: Words): string {
  if (!a.confidence || a.confidence === 'needs_more') return ''
  const pages = [...new Set(steps.flatMap((s) => s.quotes.map((q) => q.page)))]
  const how = { stated: t('It’s in the rules'), inferred: t('Worked out from the rules'), not_covered: t('The rules don’t say') }[a.confidence]
  return [how, ...(a.confidence === 'not_covered' ? [] : pages.map(label))].join(' · ')
}
