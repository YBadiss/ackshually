import type { AnswerEvent } from '../../../../Engine/src/answer/stream.ts'
import type { EngineEvent } from '../../../../Engine/src/highlights.ts'
import type { Quote } from './book.ts'

// The answer as the screen shows it, built one stream event at a time.

export type Step = { title: string; text: string; quotes: Quote[]; ready: boolean }
export type Branch = { condition: string; verdict: string; steps: Step[] }
export type Phase = 'waiting' | 'streaming' | 'done' | 'stopped' | 'failed'
export type Confidence = Extract<AnswerEvent, { type: 'confidence' }>['confidence']
export type Answer = {
  question: string
  phase: Phase
  restated: string
  verdict: string
  confidence: Confidence | null
  steps: Step[]
  branches: Branch[]
  error?: string
}

export type StreamEvent = Exclude<EngineEvent, { type: 'completed' }> | { type: 'completed' }

export const newAnswer = (question: string): Answer => ({ question, phase: 'waiting', restated: '', verdict: '', confidence: null, steps: [], branches: [] })
export const isBusy = (a: Answer): boolean => a.phase === 'waiting' || a.phase === 'streaming'

const blank = (): Step => ({ title: '', text: '', quotes: [], ready: false })
const withStep = (steps: Step[], index: number, change: (s: Step) => Step): Step[] => {
  const next = [...steps]
  while (next.length <= index) next.push(blank())
  next[index] = change(next[index]!)
  return next
}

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
    case 'evidence':
      return a // Its highlight follows at once, with the place on the page.
    case 'highlight': {
      const { target } = e
      const place = (s: Step): Step => {
        const quotes = [...s.quotes]
        quotes[target.index] = quoteFrom(e)
        return { ...s, quotes }
      }
      if (target.kind === 'step') return { ...a, steps: withStep(a.steps, target.step, place) }
      return { ...a, branches: a.branches.map((b, i) => (i === target.branch ? { ...b, steps: withStep(b.steps, target.step, place) } : b)) }
    }
    case 'step':
      return { ...a, steps: withStep(a.steps, e.index, (s) => ({ ...s, title: e.step.title ?? `Step ${e.index + 1}`, text: e.step.text, ready: true })) }
    case 'branch': {
      const steps = e.branch.steps.map((s, i) => ({ title: s.title ?? `Step ${i + 1}`, text: s.text, quotes: [], ready: true }))
      return { ...a, branches: [...a.branches, { condition: e.branch.condition, verdict: e.branch.verdict, steps }] }
    }
    case 'completed':
      return { ...a, phase: 'done' }
  }
}

function quoteFrom(e: Extract<EngineEvent, { type: 'highlight' }>): Quote {
  const { outcome, evidence } = e
  if (outcome && outcome.kind !== 'not_matched' && outcome.match.rects.length) {
    return { page: outcome.match.page, rects: outcome.match.rects, note: outcome.match.layout === 'partial' ? 'partial' : null }
  }
  return evidence.box ? { page: evidence.page, rects: [evidence.box], note: null } : { page: evidence.page, rects: [], note: 'missing' }
}

/** Stop: what has arrived stays, without the step that was half-way. With no step yet there's nothing to keep. */
export function stop(a: Answer): Answer | null {
  const steps = a.steps.filter((s) => s.ready)
  return steps.length ? { ...a, phase: 'stopped', steps } : null
}

/** The cards on the shelf. While more may come, the last one is the next step loading, so a step fills in where its placeholder was. */
export function cards(a: Answer, branch: number | null): Step[] {
  if (branch !== null) return a.branches[branch]?.steps ?? []
  if (a.phase !== 'streaming' && a.phase !== 'waiting') return a.steps
  return a.steps.some((s) => !s.ready) ? a.steps : [...a.steps, blank()]
}

export function proofLine(a: Answer, steps: Step[]): string {
  if (!a.confidence) return ''
  const pages = [...new Set(steps.flatMap((s) => s.quotes.map((q) => q.page)))]
  const how = { stated: 'Stated in the rules', inferred: 'Worked out from the rules', not_covered: 'Not in the rules' }[a.confidence]
  return [how, ...pages.map((p) => `p.${p}`)].join(' · ')
}
