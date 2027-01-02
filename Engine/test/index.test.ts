import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import type { Photo, Turn } from '../src/answer/contract.ts'
import { ClaudeProvider, defaultConfig } from '../src/answer/provider.ts'
import type { AnswerEvent, AnswerResult } from '../src/answer/stream.ts'
import { RulebookContents } from '../src/books/contents.ts'
import { buildBookIndex } from '../src/index/bookIndex.ts'
import { GameIndex, mergeGlossaries } from '../src/index/gameIndex.ts'
import { defaultIndexOptions } from '../src/retrieval/pageIndex.ts'
import { RulebookIndex } from '../src/retrieval/rulebook.ts'

// The rulebook index end to end against a fake Messages API: the book index call, the page router, the text
// excerpt with figure notes, and the PDF retry on not_covered (docs/index-report.md).

const pdf = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
let upstream: Server
let baseURL = ''
let bodies: Record<string, any>[] = []
let confidence = 'stated'
/** Confidences for the next answers, in order (then `confidence`). */
let script: string[] = []
let quote = 'at the end of your turn you must discard all unused energy'
let routed = [3]

const answerSSE = (): string => {
  const text = JSON.stringify({
    restated_question: 'Q?',
    verdict: 'V.',
    confidence: script.shift() ?? confidence,
    steps: [{ title: 'Rule', text: 'T', evidence: [{ page: 3, quote, box: null }] }],
    branches: [],
    assumptions: [],
    needs_web: false,
  })
  const events = [
    { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 10 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 50 } },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

before(async () => {
  upstream = createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = JSON.parse(raw)
    bodies.push(body)
    if (body.stream) {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      return void res.end(answerSSE())
    }
    const props = Object.keys(body.output_config.format.schema.properties)
    const value = props.includes('glossary')
      ? { glossary: [{ says: ['juice'], means: 'energy' }] }
      : body.max_tokens === 1000
        ? { pages: routed }
        : { pages: [1, 2, 3, 4].map((page) => ({ page, topics: [`topic ${page}`], figures: page === 3 ? ['The track shows 2 cubes kept.'] : [] })) }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ model: body.model, content: [{ type: 'text', text: JSON.stringify(value) }], usage: { input_tokens: 100, output_tokens: 20 } }))
  })
  await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  baseURL = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`
})
after(() => upstream.close())
beforeEach(() => {
  bodies = []
  confidence = 'stated'
  script = []
  quote = 'at the end of your turn you must discard all unused energy'
  routed = [3]
})

async function setup() {
  const rb = await RulebookIndex.open(pdf)
  const index = await buildBookIndex({ apiKey: 'k', baseURL, anthropicVersion: 'v' }, pdf, rb.pageTexts, 'Power Plant Rush')
  const contents = new RulebookContents('Power Plant Rush', [{ title: 'Rules', role: 'core', pageCount: rb.pageCount }])
  const gi = new GameIndex(rb, contents, [{ title: 'Rules', role: 'core', index, glossary: [{ says: ['juice'], means: 'energy' }] }])
  const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'k' }, { baseURL }))
  return { rb, gi, provider, contents }
}

async function run(provider: ClaudeProvider, rb: RulebookIndex, gi: GameIndex, wholeTextTokens: number): Promise<{ events: AnswerEvent[]; result: AnswerResult }> {
  const events: AnswerEvent[] = []
  for await (const e of provider.answer({
    pdf,
    documentTitle: 'Power Plant Rush',
    question: 'Do I keep my juice at the end of my turn?',
    history: [],
    pageSelection: { kind: 'index', options: defaultIndexOptions({ wholeTextTokens, singleBookAsPDF: 'never', widerRetryPages: 0 }) },
    rulebook: rb,
    index: gi,
  })) events.push(e)
  const done = events.find((e) => e.type === 'completed')
  assert.ok(done && done.type === 'completed')
  return { events, result: done.result }
}

test('book index: one call per part, every page numbered, figure notes kept', async () => {
  const { gi } = await setup()
  assert.equal(bodies.length, 1)
  assert.equal(bodies[0]!.messages[0].content[0].type, 'document')
  assert.match(gi.routerText(), /p3: topic 3/)
  assert.match(gi.routerText(), /juice → energy/)
  assert.match(gi.excerptText([3], 'X'), /What this page's pictures show: The track shows 2 cubes kept\./)
  assert.match(gi.expand('my juice'), /\(energy\)/)
})

test("several books' glossaries: a word means what the core book says, and a term is one entry", () => {
  assert.deepEqual(
    mergeGlossaries([
      { role: 'add_on', glossary: [{ says: ['Rats'], means: 'Knaves' }, { says: ['place', 'spot'], means: 'Clearing' }, { says: ['otters'], means: 'Riverfolk' }] },
      { role: 'core', glossary: [{ says: ['rats', 'own'], means: 'Lord of the Hundreds' }, { says: ['spot'], means: 'clearing' }] },
      { role: 'add_on' },
    ]),
    [{ says: ['rats', 'own'], means: 'Lord of the Hundreds' }, { says: ['spot', 'place'], means: 'clearing' }, { says: ['otters'], means: 'Riverfolk' }],
  )
})

test('routed: the router picks pages, the excerpt goes as text with figure notes, pages come back as the book\'s', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  const { result } = await run(provider, rb, gi, 0)
  const router = bodies.find((b) => !b.stream)!
  assert.equal(router.model, 'claude-haiku-5-5')
  assert.equal(router.system[1].cache_control.ttl, '1h')
  const answer = bodies.find((b) => b.stream)!
  const content = answer.messages[0].content as { type: string; text?: string }[]
  assert.ok(content.every((c) => c.type === 'text'), 'no PDF in the request')
  const excerpt = content.map((c) => c.text ?? '').join('\n')
  assert.match(excerpt, /=== Rulebook page 3 ===/)
  assert.match(excerpt, /The track shows 2 cubes kept/)
  assert.equal(result.retrieval?.strategy, 'routed')
  assert.deepEqual(result.retrieval?.route?.pages, [3])
  assert.ok(result.retrieval!.selection.pages.includes(3))
  assert.equal(result.answer?.steps[0]!.evidence[0]!.page, 3)
  assert.equal(result.retrieval?.fallbackAfterSeconds, null)
})

test('photos go to the router and the answer; a follow-up finds its pages with the restated question', async () => {
  const { rb, gi, provider } = await setup()
  const photos = [{ id: 'p', jpeg: new Uint8Array([1, 2, 3]) }, { id: 'q', jpeg: new Uint8Array([4, 5, 6]) }]
  const options = defaultIndexOptions({ wholeTextTokens: 0, singleBookAsPDF: 'never', widerRetryPages: 0 })
  const ask = async (question: string, history: Turn[], photos?: Photo[]) => {
    bodies = []
    let result: AnswerResult | undefined
    for await (const e of provider.answer({ pdf, documentTitle: 'P', question, photos, history, pageSelection: { kind: 'index', options }, rulebook: rb, index: gi })) if (e.type === 'completed') result = e.result
    return { router: bodies.find((b) => !b.stream)!, answer: bodies.find((b) => b.stream)!, result: result! }
  }
  const first = await ask('Can I do this?', [], photos)
  const images = ['AQID', 'BAUG'].map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }))
  assert.deepEqual(first.router.messages[0].content.slice(1, 3), images)
  assert.deepEqual(first.answer.messages[0].content.slice(-3), [...images, { type: 'text', text: 'Can I do this?' }])

  const next = await ask('And now?', [{ question: 'Can I do this?', photos, answer: first.result.answer, rawAssistantText: first.result.rawText }])
  assert.match(next.router.messages[0].content, /"Q\?"/)
  assert.deepEqual(next.answer.messages[0], first.answer.messages[0])
  assert.ok(!JSON.stringify(next.answer.messages.at(-1)).includes('image'))
})

test('short books go whole, as text, without a router call', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  const { result } = await run(provider, rb, gi, 20_000)
  assert.equal(bodies.filter((b) => !b.stream).length, 0)
  assert.equal(result.retrieval?.strategy, 'whole_text')
  assert.deepEqual(result.retrieval?.selection.pages, [1, 2, 3, 4])
  const text = bodies[0]!.messages[0].content.map((c: { text?: string }) => c.text ?? '').join('\n')
  assert.match(text, /full text of the rulebook/)
})

test('not_covered from the text: asked again with the PDF', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  confidence = 'not_covered'
  const { result, events } = await run(provider, rb, gi, 0)
  const answers = bodies.filter((b) => b.stream)
  assert.equal(answers.length, 2)
  assert.ok(answers[1]!.messages[0].content.some((c: { type: string }) => c.type === 'document'), 'the retry carries the PDF')
  assert.notEqual(result.retrieval?.fallbackAfterSeconds, null)
  // The discarded attempt never reached the caller: one verdict only.
  assert.equal(events.filter((e) => e.type === 'verdict').length, 1)
})

test('needs_more: something is missing from the question, not from the pages, so it is not asked again', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  script = ['needs_more']
  const { result } = await run(provider, rb, gi, 0)
  assert.equal(bodies.filter((b) => b.stream).length, 1)
  assert.equal(result.answer?.confidence, 'needs_more')
})

test('router failure: BM25 picks the pages instead', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  routed = [99]
  const { result } = await run(provider, rb, gi, 0)
  assert.equal(result.retrieval?.strategy, 'keyword')
  assert.ok(result.retrieval!.selection.pages.length > 0)
})

test('one book: its text; its PDF once the conversation has a photo, or when asked for', async () => {
  const { rb, gi, provider } = await setup()
  const photo = { id: 'p1', jpeg: new Uint8Array([1]) }
  const answered = { question: 'Before', answer: null, rawAssistantText: '{}' }
  const pdfSent = async (o: object, singleBookAsPDF?: 'always'): Promise<boolean> => {
    bodies = []
    for await (const _ of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'q', history: [], pageSelection: { kind: 'index', options: defaultIndexOptions(singleBookAsPDF ? { singleBookAsPDF } : {}) }, rulebook: rb, index: gi, ...o })) void _
    return JSON.stringify(bodies[0]!.messages).includes('"type":"document"')
  }
  assert.equal(await pdfSent({}), false)
  assert.equal(await pdfSent({ photos: [photo] }), true)
  assert.equal(await pdfSent({ history: [{ ...answered, photos: [photo] }] }), true)
  assert.equal(await pdfSent({}, 'always'), true)
})

test('one book as its PDF: no router, one call', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  const events: AnswerEvent[] = []
  for await (const e of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'q', history: [], pageSelection: { kind: 'index', options: defaultIndexOptions({ singleBookAsPDF: 'always' }) }, rulebook: rb, index: gi })) events.push(e)
  assert.equal(bodies.length, 1)
  assert.ok(bodies[0]!.messages[0].content.some((c: { type: string }) => c.type === 'document'))
  const done = events.find((e) => e.type === 'completed')
  assert.ok(done?.type === 'completed' && done.result.retrieval?.strategy === 'whole_pdf')
})

test('routed conversation: a follow-up repeats the previous request as its prefix, even though the router picks differently', async () => {
  const { rb, gi, provider } = await setup()
  const options = defaultIndexOptions({ wholeTextTokens: 0, singleBookAsPDF: 'never', keywordPages: 0 })
  const ask = async (question: string, history: { question: string; answer: null; rawAssistantText: string }[]) => {
    bodies = []
    for await (const _ of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question, history, pageSelection: { kind: 'index', options }, rulebook: rb, index: gi, answerLanguage: 'fr' })) void _
    return bodies.find((b) => b.stream)!
  }
  routed = [3]
  const first = await ask('Do I keep my juice at the end of my turn?', [])
  routed = [4]
  const h1 = [{ question: 'Do I keep my juice at the end of my turn?', answer: null, rawAssistantText: '{"verdict":"No"}' }]
  const second = await ask('And with a Battery?', h1)
  routed = [2]
  const third = await ask('Can I own a fourth plant?', [...h1, { question: 'And with a Battery?', answer: null, rawAssistantText: '{"verdict":"2"}' }])

  for (const [prev, next] of [[first, second], [second, third]] as const) {
    const { messages: pm, ...pr } = prev
    const { messages: nm, ...nr } = next
    assert.equal(JSON.stringify(nr), JSON.stringify(pr))
    assert.equal(JSON.stringify(nm.slice(0, pm.length)), JSON.stringify(pm))
  }
  // The new pages travel with the new question, as text.
  const last = third.messages.at(-1).content.map((c: { text?: string }) => c.text ?? '').join('\n')
  assert.match(last, /=== Rulebook page 2 ===/)
  assert.doesNotMatch(last, /=== Rulebook page 3 ===/)
})

test('routed conversation after a restart (no memory): one rebuild, then the prefix holds again', async () => {
  const { rb, gi } = await setup()
  const options = defaultIndexOptions({ wholeTextTokens: 0, singleBookAsPDF: 'never' })
  const h = [{ question: 'Do I keep my juice at the end of my turn?', answer: null, rawAssistantText: '{"verdict":"No"}' }]
  const ask = async (provider: ClaudeProvider, question: string, history: typeof h) => {
    bodies = []
    for await (const _ of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question, history, pageSelection: { kind: 'index', options }, rulebook: rb, index: gi })) void _
    return bodies.find((b) => b.stream)!
  }
  const fresh = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'k' }, { baseURL }))
  routed = [4]
  const second = await ask(fresh, 'And with a Battery?', h)
  routed = [2]
  const third = await ask(fresh, 'Can I own a fourth plant?', [...h, { question: 'And with a Battery?', answer: null, rawAssistantText: '{"verdict":"2"}' }])
  assert.equal(JSON.stringify(third.messages.slice(0, second.messages.length)), JSON.stringify(second.messages))
})

const textOf = (body: Record<string, any>): string => body.messages.map((m: any) => (typeof m.content === 'string' ? m.content : m.content.map((c: { text?: string }) => c.text ?? '').join('\n'))).join('\n')

test('whole text: the books are one cached block, the same for every conversation (table talk comes after it)', async () => {
  const { rb, gi, provider } = await setup()
  const ask = async (question: string) => {
    bodies = []
    for await (const _ of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question, history: [], pageSelection: { kind: 'index', options: defaultIndexOptions({ wholeTextTokens: 20_000, singleBookAsPDF: 'never' }) }, rulebook: rb, index: gi })) void _
    return bodies.find((b) => b.stream)!
  }
  const a = (await ask('Do I keep my juice at the end of my turn?')).messages[0].content as Record<string, unknown>[]
  const b = (await ask('How many plants can I own?')).messages[0].content as Record<string, unknown>[]
  const cached = (c: Record<string, unknown>[]) => c.slice(0, c.findIndex((x) => x.cache_control) + 1)
  assert.ok(cached(a).length > 0)
  assert.equal(JSON.stringify(cached(a)), JSON.stringify(cached(b)))
  assert.match(String(a[cached(a).length]!.text), /probably: "juice" = energy.*guesses/)
})

test('not_covered from the whole text: a few pages as PDF for their pictures, never the whole book', async () => {
  const { rb, gi, provider } = await setup()
  bodies = []
  script = ['not_covered', 'not_covered']
  const events: AnswerEvent[] = []
  for await (const e of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'Do I keep my energy?', history: [], pageSelection: { kind: 'index', options: defaultIndexOptions({ singleBookAsPDF: 'never', figurePages: 1 }) }, rulebook: rb, index: gi })) events.push(e)
  const answers = bodies.filter((b) => b.stream)
  assert.equal(answers.length, 2)
  const doc = answers[1]!.messages[0].content.find((c: { type: string }) => c.type === 'document')
  assert.ok(doc && doc.source.data.length < Buffer.from(pdf).toString('base64').length)
  const done = events.find((e) => e.type === 'completed')
  assert.ok(done?.type === 'completed')
  assert.deepEqual(done.result.retrieval?.fallbacks, ['wide_pdf'])
  assert.equal(done.result.retrieval?.fellBackToFullDocument, false)
  assert.equal(done.result.answer?.confidence, 'not_covered')
})

test('a follow-up carries the reminder to keep the situation, next to its question', async () => {
  const { rb, gi, provider } = await setup()
  for (const wholeTextTokens of [0, 20_000]) {
    bodies = []
    const history = [{ question: 'Can I buy a plant?', answer: null, rawAssistantText: '{}' }]
    for await (const _ of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'And two?', history, pageSelection: { kind: 'index', options: defaultIndexOptions({ wholeTextTokens, singleBookAsPDF: 'never' }) }, rulebook: rb, index: gi })) void _
    const [first, , last] = bodies.find((b) => b.stream)!.messages
    assert.match(last.content.at(-2).text, /^This is a follow-up/)
    assert.doesNotMatch(JSON.stringify(first), /This is a follow-up/)
  }
})

test('not_covered: first more pages as text after the conversation, then the PDF', async () => {
  const { rb, gi, provider } = await setup()
  const options = defaultIndexOptions({ wholeTextTokens: 0, singleBookAsPDF: 'never', keywordPages: 0, widerRetryPages: 4 })
  const ask = async () => {
    bodies = []
    const events: AnswerEvent[] = []
    for await (const e of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'Do I keep my juice?', history: [], pageSelection: { kind: 'index', options }, rulebook: rb, index: gi })) events.push(e)
    const done = events.find((e) => e.type === 'completed')
    assert.ok(done?.type === 'completed')
    return { answers: bodies.filter((b) => b.stream), result: done.result, events }
  }
  script = ['not_covered', 'stated']
  const one = await ask()
  assert.equal(one.answers.length, 2)
  assert.ok(one.answers.every((b) => b.messages[0].content.every((c: { type: string }) => c.type === 'text')), 'no PDF')
  assert.match(textOf(one.answers[1]!), /=== Rulebook page 1 ===/)
  assert.deepEqual(one.result.retrieval?.fallbacks, ['wider_text'])
  assert.deepEqual(one.result.retrieval?.selection.pages, [3])
  assert.equal(one.events.filter((e) => e.type === 'verdict').length, 1)

  script = ['not_covered', 'not_covered', 'stated']
  const two = await ask()
  assert.equal(two.answers.length, 3)
  assert.ok(two.answers[2]!.messages[0].content.some((c: { type: string }) => c.type === 'document'))
  assert.deepEqual(two.result.retrieval?.fallbacks, ['wider_text', 'whole_pdf'])
  assert.equal(two.result.retrieval?.fellBackToFullDocument, true)
})

test('escalation: the cheap model answers; a quote not on its page sends the same request to the stronger model', async () => {
  const { rb, gi } = await setup()
  const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'k' }, { baseURL, model: 'claude-haiku-5-5', escalation: { model: 'claude-sonnet-5-5', on: ['not_covered', 'quote'] } }))
  const ask = async () => {
    bodies = []
    const events: AnswerEvent[] = []
    for await (const e of provider.answer({ pdf, documentTitle: 'Power Plant Rush', question: 'Do I keep my juice?', history: [], pageSelection: { kind: 'index', options: defaultIndexOptions({ wholeTextTokens: 0, singleBookAsPDF: 'never' }) }, rulebook: rb, index: gi })) events.push(e)
    const done = events.find((e) => e.type === 'completed')
    assert.ok(done?.type === 'completed')
    return { answers: bodies.filter((b) => b.stream), result: done.result, events }
  }
  const ok = await ask()
  assert.deepEqual(ok.answers.map((b) => b.model), ['claude-haiku-5-5'])
  assert.equal(ok.result.retrieval?.escalations, undefined)

  quote = 'players may trade plants freely with each other at any time'
  const esc = await ask()
  assert.deepEqual(esc.answers.map((b) => b.model), ['claude-haiku-5-5', 'claude-sonnet-5-5'])
  assert.equal(JSON.stringify(esc.answers[1]!.messages), JSON.stringify(esc.answers[0]!.messages))
  assert.equal(esc.result.retrieval?.escalations?.[0]?.reason, 'quote')
  assert.deepEqual(esc.result.retrieval?.attempts?.map((a) => [a.model, a.dropped]), [['claude-haiku-5-5', 'quote'], ['claude-sonnet-5-5', null]])
  assert.equal(esc.events.filter((e) => e.type === 'verdict').length, 1)

  quote = 'at the end of your turn you must discard all unused energy'
  script = ['not_covered']
  const nc = await ask()
  assert.equal(nc.result.retrieval?.escalations?.[0]?.reason, 'not_covered')
  // The stronger model's own retry (the PDF) comes only if it says not_covered too.
  assert.equal(nc.answers.length, 2)
})

// A 283-page book sent whole cost $2.42 a question (docs/decisions/2027-01-02-read-first.md).
test('a long book is never sent whole as PDF: not with a photo, not after not_covered', async () => {
  const { rb, gi } = await setup()
  const ask = async (o: Partial<Parameters<typeof defaultIndexOptions>[0]>, photos: Photo[] = []) => {
    bodies = []
    const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'k' }, { baseURL }))
    for await (const _ of provider.answer({ pdf, documentTitle: 'P', question: 'q', photos, history: [], pageSelection: { kind: 'index', options: defaultIndexOptions({ ...o, wholePDFPages: 3 }) }, rulebook: rb, index: gi })) void _
    return bodies.filter((b) => b.stream).map((b) => JSON.stringify(b).includes(Buffer.from(pdf).toString('base64')))
  }
  assert.deepEqual(await ask({}, [{ jpeg: new Uint8Array([1]) } as Photo]), [false])
  confidence = 'not_covered'
  assert.ok((await ask({ wholeTextTokens: 0, widerRetryPages: 0, fallbackPages: 2 })).every((whole) => !whole))
})

test('book index: a part too big is halved; a timeout or a broken connection is tried again', async () => {
  const rb = await RulebookIndex.open(pdf)
  let calls = 0
  const flaky: typeof fetch = async (url, init) => {
    if (calls++ === 0) throw new DOMException('timed out', 'TimeoutError')
    return fetch(url, init)
  }
  const c = { apiKey: 'k', baseURL, anthropicVersion: '2023-06-01', fetch: flaky }
  await assert.rejects(buildBookIndex(c, pdf, rb.pageTexts, 'P'), /timed out/)
  calls = 0
  const index = await buildBookIndex({ ...c, networkRetries: 1 }, pdf, rb.pageTexts, 'P', { maxPartBytes: pdf.length - 1 })
  assert.deepEqual(index.pages.map((p) => p.topics.length), [1, 1, 1, 1])
  assert.ok(calls >= 3, 'two halves and a retry')
})
