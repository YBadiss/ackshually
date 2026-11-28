import type { Evidence } from './answer/contract.ts'
import type { AnswerEvent } from './answer/stream.ts'
import { type MatchOutcome, QuoteMatcher } from './match/quoteMatcher.ts'

// Answering and highlighting are separate: the answer stream carries quotes and pages; highlighting turns one
// quote into rects on a page's text layer (deterministic, no network, cacheable per PDF + page + quote). This is
// the one place that composes them, for clients that want both in one stream (the server endpoint, the evals).

export type EvidenceTarget = { kind: 'step'; step: number; index: number } | { kind: 'branch'; branch: number; step: number; index: number }

export type HighlightEvent = { type: 'highlight'; target: EvidenceTarget; evidence: Evidence; outcome: MatchOutcome | null }

export type EngineEvent = AnswerEvent | HighlightEvent

export interface Highlighter {
  /** null for evidence without a quote (a figure box only). */
  highlight(e: Evidence): MatchOutcome | null
}

export function matcherHighlighter(matcher: QuoteMatcher): Highlighter {
  const cache = new Map<string, MatchOutcome>()
  return {
    highlight(e) {
      if (!e.quote) return null
      const key = `${e.page}|${e.quote}`
      let o = cache.get(key)
      if (!o) {
        o = matcher.match(e.quote, e.page)
        cache.set(key, o)
      }
      return o
    },
  }
}

/** The answer stream with a `highlight` event right after each evidence item (steps as they stream, branch
 *  steps when their branch completes). */
export async function* withHighlights(events: AsyncIterable<AnswerEvent>, h: Highlighter): AsyncGenerator<EngineEvent> {
  let branches = 0
  for await (const e of events) {
    yield e
    if (e.type === 'evidence') {
      yield { type: 'highlight', target: { kind: 'step', step: e.step, index: e.index }, evidence: e.evidence, outcome: h.highlight(e.evidence) }
    } else if (e.type === 'branch') {
      const b = branches++
      for (const [si, s] of e.branch.steps.entries()) {
        for (const [ei, ev] of s.evidence.entries()) {
          yield { type: 'highlight', target: { kind: 'branch', branch: b, step: si, index: ei }, evidence: ev, outcome: h.highlight(ev) }
        }
      }
    }
  }
}
