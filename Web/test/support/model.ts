import { readFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { conversations, type ScriptedStep, type ScriptedTurn } from './conversations.ts'

// Stands in for Anthropic: the real server asks it, and gets a scripted answer at the pace of a real one. The quotes
// are ids in `evals/questions/m1.json`, so no rulebook text is repeated here.

type Question = { id: string; expected_quote?: string; expected_pages: number[] }
const set = JSON.parse(readFileSync(path.resolve('../evals/questions/m1.json'), 'utf8')) as { games: { questions: Question[] }[] }
const quotes = new Map(set.games.flatMap((g) => g.questions).flatMap((q) => (q.expected_quote ? [[q.id, { page: q.expected_pages[0]!, quote: q.expected_quote }] as const] : [])))
/** From the made-up rulebook in `evals/fixtures`; its page is the second. */
quotes.set('three-plants', { page: 2, quote: 'You may never own more than three plants.' })

export const PLANTS: ScriptedTurn = {
  question: 'Can I own a fourth plant?',
  restated: 'Can I own a fourth plant?',
  verdict: 'No, three plants at most.',
  confidence: 'stated',
  steps: [{ title: 'Plant limit', text: 'You may own three plants.', quotes: ['three-plants'] }],
  assumptions: ['Nobody plays with a house rule.'],
}

const all = [PLANTS, ...Object.values(conversations).flat()]
const wordsOf = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}/g))

function pick(question: string): ScriptedTurn {
  const said = wordsOf(question)
  const score = (t: ScriptedTurn) => [...wordsOf(t.question)].filter((w) => said.has(w)).length
  return all.reduce((best, t) => (score(t) > score(best) ? t : best))
}

/** With `spoken`: the short answer, too. */
export function answerOf(turn: ScriptedTurn, spoken = false) {
  const step = (s: ScriptedStep) => ({ title: s.title, text: s.text, evidence: s.quotes.map((id) => ({ ...quotes.get(id)!, box: null })) })
  return {
    restated_question: turn.restated,
    verdict: turn.verdict,
    confidence: turn.confidence,
    // Before the steps, as the server asks for it.
    ...(spoken ? { spoken_answer: `Right. ${turn.verdict}` } : {}),
    steps: turn.steps.map(step),
    branches: (turn.branches ?? []).map((b) => ({ condition: b.condition, verdict: b.verdict, steps: b.steps.map(step) })),
    assumptions: turn.assumptions ?? [],
    needs_web: false,
  }
}

/** Sorts new books by their file names: "rush-…" is Power Plant Rush, "…score…" isn't a rulebook. */
function sorted(prompt: string) {
  const rush = /id "([^"]+)": "Power Plant Rush"/.exec(prompt)?.[1] ?? ''
  return [...prompt.matchAll(/^name: (.*)\.pdf$/gm)].map(([, name], i) => {
    const ours = name!.startsWith('rush')
    return { index: i + 1, existing_game_id: ours ? rush : '', game_name: ours ? 'Power Plant Rush' : 'Garden Party', role: /night|score/.test(name!) ? 'add_on' : 'core', title: name!.replace(/^rush-/, ''), reason: /score/.test(name!) ? 'A score sheet' : 'Same title', not_a_rulebook: /score/.test(name!) }
  })
}

export interface Model {
  base: string
  /** What the server sent, latest last. */
  readonly asked: { question: string; messages: number; photos: number; spoken: boolean }[]
  /** Times it was asked to sort new books. */
  sorts: number
  /** 1: as slow as a real answer, as is a question that says "slowly"; 0: at once. */
  pace: number
  /** Reading a long book (120 pages) waits for this. */
  reads: Promise<void>
  /** Refuses with this status instead. */
  fail: number
  stop(): void
}

export async function startModel(pace = 0): Promise<Model> {
  const model: Model = { base: '', asked: [], sorts: 0, pace, fail: 0, reads: Promise.resolve(), stop: () => server.close() }
  const server = http.createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    if (model.fail) return void res.writeHead(model.fail, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}')
    const { messages, stream } = JSON.parse(body) as { stream: boolean; messages: { content: string | { type: string; text?: string }[] }[] }
    const schema = (JSON.parse(body) as { output_config?: { format?: { schema?: { properties: object } } } }).output_config?.format?.schema?.properties ?? {}
    if (!stream && ('pages' in schema || 'glossary' in schema)) {
      if ('pages' in schema && body.includes(', 120 pages.')) await model.reads
      if (model.fail) return void res.writeHead(400, { 'content-type': 'application/json' }).end('{}')
      return void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"pages":[],"glossary":[]}' }], usage: {} }))
    }
    if (!stream) {
      model.sorts++
      await sleep(3000 * model.pace)
      const text = JSON.stringify({ files: sorted(String(messages[0]!.content)) })
      return void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 900, output_tokens: 60 } }))
    }
    const last = messages.at(-1)!.content
    // The question comes last, after the rulebook's text.
    const question = typeof last === 'string' ? last : (last.filter((c) => c.type === 'text').at(-1)?.text ?? '')
    const pace = question.includes('slowly') ? 1 : model.pace
    const photos = messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content)).filter((c) => c.type === 'image').length
    const spoken = body.includes('spoken_answer')
    model.asked.push({ question, messages: messages.length, photos, spoken })
    const text = JSON.stringify(answerOf(pick(question), spoken))
    const send = (e: { type: string } & Record<string, unknown>) => res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    send({ type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1000 } } })
    await sleep(1500 * pace)
    send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
    for (let i = 0; i < text.length && !res.destroyed; i += 24) {
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 24) } })
      if (pace) await sleep(110 * pace)
    }
    send({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 150 } })
    send({ type: 'message_stop' })
    res.end()
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  model.base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return model
}
