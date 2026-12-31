import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { answerSchema, answerSystem, jsonSystem, kindsRule, schemaFor } from '../src/answer/prompts.ts'
import { IncrementalJSONScanner, JSONAnswerAssembler, SSEAnswerParser } from '../src/answer/stream.ts'
import { bestSubstring } from '../src/match/quoteMatcher.ts'
import { PageIndex, stem, terms } from '../src/retrieval/pageIndex.ts'
import { RulebookIndex } from '../src/retrieval/rulebook.ts'
import { normalizeString } from '../src/text/normalize.ts'

const fixture = join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')

test('scanner reports values with their paths as they complete', () => {
  const s = new IncrementalJSONScanner()
  const got = [...s.feed('```json\n{"a": "x", "b": [1, {"c'), ...s.feed('": true}]}')]
  assert.deepEqual(
    got.map((c) => [c.path.join('.'), c.raw]),
    [['a', '"x"'], ['b.0', '1'], ['b.1.c', 'true'], ['b.1', '{"c": true}'], ['b', '[1, {"c": true}]'], ['', '{"a": "x", "b": [1, {"c": true}]}']],
  )
  assert.equal(s.finished, true)
})

test('assembler streams verdict, evidence and steps, in order, in any chunking', () => {
  const json = JSON.stringify({
    restated_question: 'Q?',
    verdict: 'Yes.',
    confidence: 'stated',
    steps: [{ title: 'Rule', text: 'T', evidence: [{ page: 2, quote: '  ', box: null }] }],
    branches: [],
    assumptions: [],
    needs_web: false,
  })
  for (const size of [1, 7, 1000]) {
    const a = new JSONAnswerAssembler()
    const events = []
    for (let i = 0; i < json.length; i += size) events.push(...a.feed(json.slice(i, i + size)))
    assert.deepEqual(events.map((e) => e.type), ['restated_question', 'verdict', 'confidence', 'evidence', 'step'])
    const r = a.finish()
    assert.ok('answer' in r)
    assert.equal(r.answer.steps[0]!.evidence[0]!.quote, null, 'blank quote → null')
  }
})

test('SSE parser: first token, usage, stop reason', () => {
  const p = new SSEAnswerParser('m')
  const lines = [
    'data: {"type":"message_start","message":{"model":"claude-x","usage":{"input_tokens":10,"cache_read_input_tokens":5}}}',
    'data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking"}}',
    'data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"…"}}',
    'data: {"type":"content_block_start","index":1,"content_block":{"type":"text"}}',
    'data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"{\\"verdict\\":\\"No\\"}"}}',
    'data: {"type":"message_delta","delta":{"stop_reason":"max_tokens"},"usage":{"output_tokens":7}}',
  ]
  const events = lines.flatMap((l) => p.consume(l)).concat(p.finish())
  assert.deepEqual(events.map((e) => e.type), ['first_token', 'verdict', 'completed'])
  const done = events[2]!
  assert.ok(done.type === 'completed')
  assert.equal(done.result.model, 'claude-x')
  assert.deepEqual([done.result.usage.inputTokens, done.result.usage.outputTokens, done.result.usage.cacheReadInputTokens], [10, 7, 5])
  assert.match(done.result.parseError ?? '', /stop_reason=max_tokens/)
})

test('stemming and terms match Core', () => {
  assert.deepEqual(['running', 'stopped', 'tied', 'plants', 'places', 'cities', 'quickly'].map(stem), ['run', 'stop', 'tie', 'plant', 'plac', 'city', 'quick'])
  assert.deepEqual(terms("Can't the Eyrie's warriors move?"), ['eyry', 'warrior', 'mov'])
})

test('normalization folds ligatures, case, diacritics and punctuation', () => {
  const a = normalizeString('Dis-\ncard the ﬁrst Café')
  const b = normalizeString('discard the first cafe')
  assert.deepEqual([...a.chars], [...b.chars])
})

test('approximate substring', () => {
  const t = normalizeString('players may store at most twice as many resource tokens').chars
  assert.equal(bestSubstring(normalizeString('store at most twice').chars, t)?.err, 0)
  const r = bestSubstring(normalizeString('store at moast twice').chars, t)
  assert.ok(r && r.err > 0 && r.err < 0.12)
})

test('BM25 ranks the defining page first', () => {
  const idx = new PageIndex(['setup and components', 'combat: the attacker rolls dice in battle', 'scoring at the end'], ['Setup', 'Battle', 'Scoring'])
  const s = idx.select('who rolls in a fight?', [], [], { topK: 1, neighbors: 0, maxPages: null, fullIfCoverage: 2, minConfidence: 0, fallbackOnNotCovered: true, representation: 'pdf' })
  assert.deepEqual(s.pages, [2])
})

test('fixture rulebook: a quote is matched and located on its page', async () => {
  const rb = await RulebookIndex.open(new Uint8Array(readFileSync(fixture)))
  assert.ok(rb.pageCount >= 1)
  const quote = 'You may never own more than three plants.'
  const o = rb.matcher.match(quote, 2)
  assert.equal(o.kind, 'matched')
  assert.ok(o.kind === 'matched' && o.match.rects.length > 0)
  for (const r of o.kind === 'matched' ? o.match.rects : []) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1.001 && r.y + r.h <= 1.001)
})

test('excerpt and join: same input, same bytes; pages kept', async () => {
  const { assemblePDF, pageCount } = await import('../src/pdf/pdfium.ts')
  const { joinRulebooks } = await import('../src/books/contents.ts')
  const pdf = new Uint8Array(readFileSync(fixture))
  const a = await assemblePDF([{ pdf, pages: [2, 4] }])
  const b = await assemblePDF([{ pdf, pages: [2, 4] }])
  assert.deepEqual(Buffer.from(a), Buffer.from(b))
  assert.equal(await pageCount(a), 2)
  const rb = await RulebookIndex.open(a)
  assert.match(rb.pageTexts[0]!, /never own more than three/)
  const j1 = await joinRulebooks([{ title: 'Rules', role: 'core', pdf }, { title: 'FAQ', role: 'add_on', pdf }], 'Game')
  const j2 = await joinRulebooks([{ title: 'Rules', role: 'core', pdf }, { title: 'FAQ', role: 'add_on', pdf }], 'Game')
  assert.ok(j1 && j2)
  assert.deepEqual(Buffer.from(j1.pdf), Buffer.from(j2.pdf))
  assert.equal(j1.contents.pageCount, 8)
  assert.deepEqual(j1.contents.reference(6), { book: 'FAQ', page: 2 })
})

test("the answer's language is one line after the rules; quotes stay in the book's (#102)", () => {
  assert.equal(answerSystem(null), jsonSystem)
  assert.equal(
    answerSystem('fr'),
    jsonSystem +
      '\n- Write the answer in French: restated_question, verdict, step titles and texts, branch conditions and ' +
      'verdicts, and assumptions, whatever the language of the rulebook or the question. Quotes stay copied verbatim ' +
      'from the rulebook, in its own language: never translate them. Say "tu" to the reader, never "vous".',
  )
  assert.match(answerSystem('de'), /in German:/)
  assert.doesNotMatch(answerSystem('de'), /"tu"/)
})

test('Game Night: the sentence to say out loud streams before the steps, and is kept with the answer', () => {
  const a = new JSONAnswerAssembler()
  const json = { restated_question: 'r', verdict: 'No.', confidence: 'stated', spoken_answer: 'Three is the limit.', steps: [], branches: [], assumptions: [], needs_web: false }
  assert.deepEqual(a.feed(JSON.stringify(json)).map((e) => e.type), ['restated_question', 'verdict', 'confidence', 'spoken_answer'])
  const done = a.finish()
  assert.equal('answer' in done && done.answer.spoken_answer, 'Three is the limit.')
})

test('the wider kinds are for clients that know them: nothing changes for the others', () => {
  assert.deepEqual(schemaFor({}), answerSchema)
  assert.ok(!answerSystem('fr', true).includes('needs_more'))
  assert.ok(answerSystem(null, false, true).startsWith(jsonSystem + kindsRule))
  const s = schemaFor({ kinds: true, spoken: true })
  assert.deepEqual(s.required, ['restated_question', 'scores', 'verdict', 'confidence', 'spoken_answer', 'steps', 'branches', 'assumptions', 'needs_web'])
  assert.deepEqual(s.properties.confidence.enum, ['stated', 'inferred', 'not_covered', 'needs_more'])
})

const count = (verdict: string, spoken: string, points: number[]) => ({
  restated_question: 'r',
  scores: points.map((p, i) => ({ name: `S${i}`, points: p })),
  verdict,
  confidence: 'stated',
  spoken_answer: spoken,
  steps: points.map((_, i) => ({ title: `S${i}`, text: 'T', evidence: [] })),
  branches: [],
  assumptions: [],
  needs_web: false,
})

test('counting points: the total shown, said and remembered is the sum of what scores', () => {
  const a = new JSONAnswerAssembler()
  const events = a.feed(JSON.stringify(count('71 points.', 'You have 71 points, 18 from trees.', [11, 18, 0, 46])))
  assert.deepEqual(events.filter((e) => e.type === 'verdict' || e.type === 'spoken_answer').map((e) => e.text), ['75 points.', 'You have 75 points, 18 from trees.'])
  assert.deepEqual(events.filter((e) => e.type === 'step').map((e) => e.step.points), [11, 18, 0, 46])
  const done = a.finish()
  assert.ok('answer' in done)
  assert.equal(done.answer.verdict, '75 points.')
  assert.equal(done.answer.spoken_answer, 'You have 75 points, 18 from trees.')
  assert.deepEqual(done.answer.steps.map((s) => s.points), [11, 18, 0, 46])
  assert.equal(JSON.parse(a.text).verdict, '75 points.')
})

test('a total that is right, or an answer that counts nothing, is left as written', () => {
  const written = [count('1,250 points.', 'You have 1,250.', [1000, 250]), count('-3 points.', 'Minus 3.', [2, -5]), count('Draw 2 cards.', 'Draw 2.', [])]
  for (const json of written) {
    const a = new JSONAnswerAssembler()
    a.feed(JSON.stringify(json))
    const done = a.finish()
    assert.equal('answer' in done && done.answer.verdict, json.verdict)
    assert.equal(a.text, JSON.stringify(json))
  }
})

test('BM25 excerpts: a follow-up repeats the previous request as its prefix (prompt cache), adding only new pages', async () => {
  const { ClaudeProvider, defaultConfig } = await import('../src/answer/provider.ts')
  const { defaultSelectionOptions } = await import('../src/retrieval/pageIndex.ts')
  const pdf = new Uint8Array(readFileSync(fixture))
  const rulebook = await RulebookIndex.open(pdf)
  const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'unused' }))
  const pageSelection = { kind: 'automatic' as const, options: defaultSelectionOptions({ topK: 1, fullIfCoverage: 2 }) }
  const said = (page: number, quote: string) => ({
    restated_question: '', verdict: '', confidence: 'stated' as const, steps: [{ title: '', text: '', evidence: [{ page, quote, box: null }] }],
    branches: [], assumptions: [], needs_web: false,
  })
  const turns = [
    { question: 'Can I own a fourth plant?', answer: said(2, 'You may never own more than three plants.'), rawAssistantText: '{"verdict":"No"}' },
    { question: 'What about unused energy at the end of my turn, do I discard it?', answer: said(3, 'you must discard all unused energy'), rawAssistantText: '{"verdict":"Discard"}' },
    { question: 'And the Windmill?', answer: null, rawAssistantText: '' },
  ]
  const request = async (n: number) => {
    const r = { pdf, documentTitle: 'Power Plant Rush', question: turns[n]!.question, history: turns.slice(0, n), pageSelection, rulebook, answerLanguage: 'fr' }
    const { plan } = await provider.prepareConversation(r)
    assert.ok(plan, 'an excerpt conversation')
    return { plan, body: JSON.parse(provider.requestBody(r, plan)) as { messages: unknown[]; [k: string]: unknown } }
  }
  const second = await request(1)
  const third = await request(2)

  // Everything up to the previous request's end is that request, byte for byte (system and language included).
  const { messages: prev, ...prevRest } = second.body
  const { messages: next, ...nextRest } = third.body
  assert.equal(JSON.stringify(nextRest), JSON.stringify(prevRest))
  assert.equal(JSON.stringify(next.slice(0, prev.length)), JSON.stringify(prev))
  assert.equal(next.length, prev.length + 2) // the previous answer, then the question with its own pages

  // Each page goes once, with the first turn that needed it; the evidence map covers all of them.
  const pages = (e: { selection: { pages: number[] } } | null | undefined) => e?.selection.pages ?? []
  const sent = third.plan.attachments.map(pages)
  assert.ok(sent.every((p) => p.length > 0), `each turn added pages: ${JSON.stringify(sent)}`)
  assert.equal(new Set(sent.flat()).size, sent.flat().length)
  assert.deepEqual(third.plan.seen.pages, [...sent.flat()].sort((a, b) => a - b))
  // One explicit breakpoint (the first turn's pages) plus the top-level one.
  assert.equal(JSON.stringify(next).split('"cache_control"').length - 1, 1)
})
