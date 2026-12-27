import { setTimeout as sleep } from 'node:timers/promises'

import type { Evidence, Step } from '../../../Engine/src/answer/contract.ts'
import type { AnswerEvent } from '../../../Engine/src/answer/stream.ts'
import { matcherHighlighter, withHighlights } from '../../../Engine/src/highlights.ts'
import type { OpenBook } from '../books.ts'
import { pickTurn, type ScriptedStep, type ScriptedTurn } from './conversations.ts'

// A scripted answer in the engine's own events, one JSON object per line, at the pace of a real answer. Nothing here
// calls a model. `pace` scales the waits: 1 is realistic, 0 replays it at once (a reload
// in the middle of an answer).

const WAIT = { firstToken: 1800, restated: 350, verdict: 900, confidence: 150, evidence: 900, step: 250, branch: 700, end: 250 }

export function askScripted(book: OpenBook, question: string, asked: number, pace: number): Response {
  const turn = pickTurn(book.turns, question, asked)
  const stopped = new AbortController()
  const wait = (ms: number) => (pace ? sleep(ms * pace, undefined, { signal: stopped.signal }) : Promise.resolve())
  const events = withHighlights(play(turn, book.quotes, wait), matcherHighlighter(book.matcher))
  const text = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await events.next()
        if (!done) return controller.enqueue(text.encode(`${JSON.stringify(value)}\n`))
        controller.enqueue(text.encode('{"type":"completed"}\n'))
        controller.close()
      } catch (e) {
        if (!stopped.signal.aborted) controller.error(e)
      }
    },
    cancel: () => stopped.abort(),
  })
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } })
}

type Wait = (ms: number) => Promise<unknown>

async function* play(turn: ScriptedTurn, quotes: OpenBook['quotes'], wait: Wait): AsyncGenerator<AnswerEvent> {
  const evidence = (id: string): Evidence => ({ ...quotes.get(id)!, box: null })
  const full = (s: ScriptedStep): Step => ({ title: s.title, text: s.text, evidence: s.quotes.map(evidence) })
  await wait(WAIT.firstToken)
  yield { type: 'first_token' }
  await wait(WAIT.restated)
  yield { type: 'restated_question', text: turn.restated }
  await wait(WAIT.verdict)
  yield { type: 'verdict', text: turn.verdict }
  await wait(WAIT.confidence)
  yield { type: 'confidence', confidence: turn.confidence }
  for (const [index, s] of turn.steps.entries()) {
    const step = full(s)
    for (const [i, e] of step.evidence.entries()) {
      await wait(WAIT.evidence)
      yield { type: 'evidence', step: index, index: i, evidence: e }
    }
    await wait(WAIT.step)
    yield { type: 'step', index, step }
  }
  for (const b of turn.branches ?? []) {
    await wait(WAIT.branch)
    yield { type: 'branch', branch: { condition: b.condition, verdict: b.verdict, steps: b.steps.map(full) } }
  }
  await wait(WAIT.end)
}
