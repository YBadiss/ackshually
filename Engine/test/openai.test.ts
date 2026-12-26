import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ChatCompletionsAnswerParser, toChatCompletions, UnsupportedInputError } from '../src/answer/openai.ts'
import { flatCostUSD, parsePrice } from '../src/answer/pricing.ts'
import type { AnswerEvent } from '../src/answer/stream.ts'

const anthropicBody = (content: unknown) =>
  JSON.stringify({
    model: 'claude-sonnet-5-5',
    max_tokens: 16000,
    stream: true,
    system: 'You are a referee.',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } },
    cache_control: { type: 'ephemeral', ttl: '1h' },
    messages: [
      { role: 'user', content },
      { role: 'assistant', content: '{"verdict":"Yes"}' },
      { role: 'user', content: 'And then?' },
    ],
  })

test('the answer request translates to chat completions', () => {
  const body = JSON.parse(
    toChatCompletions(anthropicBody([{ type: 'text', text: 'Pages 1–2' }, { type: 'text', text: 'Q?', cache_control: { type: 'ephemeral' } }]), 'acme/open-1', {
      reasoning_effort: 'none',
    }),
  )
  assert.equal(body.model, 'acme/open-1')
  assert.deepEqual(body.messages, [
    { role: 'system', content: 'You are a referee.' },
    { role: 'user', content: 'Pages 1–2\n\nQ?' },
    { role: 'assistant', content: '{"verdict":"Yes"}' },
    { role: 'user', content: 'And then?' },
  ])
  assert.deepEqual(body.response_format, { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: { type: 'object' } } })
  assert.equal(body.stream, true)
  assert.deepEqual(body.stream_options, { include_usage: true })
  assert.equal(body.reasoning_effort, 'none')
  assert.equal(body.cache_control, undefined)
  assert.equal(body.output_config, undefined)
})

test('a PDF in the request is refused', () => {
  const pdf = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0=' } }
  assert.throws(() => toChatCompletions(anthropicBody([pdf, { type: 'text', text: 'Q?' }]), 'm'), UnsupportedInputError)
})

test('streamed chat completions become answer events, with cached tokens', () => {
  const p = new ChatCompletionsAnswerParser('acme/open-1')
  const answer = {
    restated_question: 'Can I?',
    verdict: 'Yes.',
    confidence: 'stated',
    steps: [{ title: 'Rule', text: 'It says so.', evidence: [{ page: 2, quote: 'you may', box: null }] }],
    branches: [],
    assumptions: [],
    needs_web: false,
  }
  const text = JSON.stringify(answer)
  const events: AnswerEvent[] = []
  const chunk = (o: unknown) => events.push(...p.consume(`data: ${JSON.stringify(o)}`))
  chunk({ choices: [{ index: 0, delta: { role: 'assistant', content: '' } }] })
  for (let i = 0; i < text.length; i += 7) chunk({ choices: [{ index: 0, delta: { content: text.slice(i, i + 7) } }] })
  chunk({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })
  chunk({ choices: [], usage: { prompt_tokens: 30000, completion_tokens: 400, prompt_tokens_details: { cached_tokens: 28000 } } })
  events.push(...p.consume('data: [DONE]'), ...p.finish())
  const types = events.map((e) => e.type)
  assert.equal(types[0], 'first_token')
  assert.ok(types.indexOf('verdict') < types.indexOf('step'))
  const done = events.at(-1)!
  assert.equal(done.type, 'completed')
  if (done.type !== 'completed') return
  assert.deepEqual(done.result.answer, answer)
  assert.equal(done.result.parseError, null)
  assert.equal(done.result.usage.inputTokens, 2000)
  assert.equal(done.result.usage.cacheReadInputTokens, 28000)
  assert.equal(done.result.usage.outputTokens, 400)
  // $0.30 in, $0.006 cached, $1.20 out per million.
  assert.ok(Math.abs(flatCostUSD(parsePrice('0.30,0.006,1.20'), done.result.usage) - (0.0006 + 0.000168 + 0.00048)) < 1e-9)
})

test('a truncated reply is a contract failure', () => {
  const p = new ChatCompletionsAnswerParser('m')
  p.consume(`data: ${JSON.stringify({ choices: [{ delta: { content: '{"restated_question":"x","verdict":"y"' } }] })}`)
  p.consume(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }] })}`)
  const [done] = p.finish()
  assert.ok(done?.type === 'completed' && done.result.answer === null && /finish_reason=length/.test(done.result.parseError ?? ''))
})

test('Mistral streams thinking and text as content parts: only the text is the answer', () => {
  const p = new ChatCompletionsAnswerParser('mistral-5-nano')
  const feed = (content: unknown) => p.consume(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}`)
  assert.deepEqual(feed([{ type: 'thinking', thinking: [{ type: 'text', text: '{"verdict":"No"}' }] }]), [])
  assert.equal(p.reasoningChars, 16)
  const events = [...feed([{ type: 'text', text: '{"restated_question":"Q",' }]), ...feed('"verdict":"Yes."')]
  assert.deepEqual(
    events.map((e) => e.type),
    ['first_token', 'restated_question', 'verdict'],
  )
})
