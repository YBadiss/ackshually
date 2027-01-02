import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { Asking, type Ear, NoMicrophone, type Table, type Voice } from '../app/public/ask/asking.ts'
import { WaitingLines } from '../app/public/ask/waiting-lines.ts'
import { type Answer, newAnswer } from '../app/public/viewer/answer-state.ts'
import { words } from '../app/public/words.ts'

const HELD = 400
const TAIL = 350

/** The conversation, the microphone and the voice, moved by hand. */
function table(before: Answer | null = null) {
  const s = { answer: before, waiting: false, error: '', asked: [] as string[], aloud: [] as boolean[], stopped: 0, field: '', on: false, refuses: null as NoMicrophone | null, hears: async (_: AbortSignal): Promise<string> => 'Is stalemate a win?', said: [] as string[], fetched: 0, speaking: false }
  const ear: Ear = {
    level: 0.5,
    async start() {
      if (s.refuses) throw s.refuses
      assert.equal(s.speaking, false, 'never on together')
      s.on = true
    },
    async stop() {
      s.on = false
      return new Blob(['sound'])
    },
    cancel: () => void (s.on = false),
  }
  const voice: Voice = {
    get on() {
      return s.speaking
    },
    unlock() {},
    prepare: () => void s.fetched++,
    speak(text) {
      assert.equal(s.on, false, 'never on together')
      s.said.push(text)
      s.speaking = true
    },
    stop: () => void (s.speaking = false),
  }
  const conversation: Table = {
    now: () => ({ question: s.waiting ? s.asked.at(-1)! : (s.answer?.question ?? ''), answer: s.answer, waiting: s.waiting, error: s.error }),
    ask(question, aloud) {
      s.asked.push(question)
      s.aloud.push(aloud)
      s.waiting = true
      s.error = ''
    },
    stop() {
      s.stopped++
      s.waiting = false
    },
    giveBack: (question) => void (s.field = question),
    hear: (_, signal) => s.hears(signal),
  }
  const asking = new Asking(conversation, ear, voice, words('en'), () => {})
  const answers = (change: Partial<Answer>) => {
    s.waiting = false
    s.answer = { ...newAnswer(s.asked.at(-1) ?? ''), phase: 'streaming', ...change }
    asking.news()
  }
  const hold = async (ms = HELD) => {
    asking.press()
    await sleep(ms)
    asking.release()
  }
  const say = async () => {
    await hold()
    await sleep(TAIL)
  }
  return { s, asking, answers, hold, say }
}

describe('asking', { concurrency: true }, () => {
  it('asks what was said while the button was held, and says the short answer', async () => {
    const { s, asking, answers, say } = table()
    assert.deepEqual([asking.state, asking.content.text, asking.content.hint], ['ready', 'What are we arguing about?', 'Hold the mic, or type.'])
    asking.press()
    await sleep(HELD)
    assert.deepEqual([asking.state, asking.level, asking.content.text], ['listening', 0.5, 'Go on, I’m listening.'])
    asking.release()
    assert.equal(asking.state, 'checking')
    await sleep(TAIL)
    assert.deepEqual([s.asked, s.aloud], [['Is stalemate a win?'], [true]])
    assert.equal(s.said.length, 1, 'a few words cover the wait')
    assert.deepEqual([asking.state, asking.content.question, asking.content.text], ['checking', 'Is stalemate a win?', s.said[0]])
    answers({ verdict: 'No.' })
    assert.deepEqual([s.said.length, asking.state], [1, 'checking'], 'not the verdict')
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.', phase: 'done' })
    assert.deepEqual(s.said.slice(1), ['No, it’s a draw.'])
    assert.deepEqual([asking.state, asking.content.text], ['speaking', 'No, it’s a draw.'])
    s.speaking = false
    assert.equal(asking.state, 'answered')
    await say()
    assert.equal(s.asked.length, 2)
  })

  it('typed: the same wait and the same short answer, without a sound until the speaker button', () => {
    const { s, asking, answers } = table()
    asking.type('  Is stalemate a win? ')
    assert.deepEqual([s.asked, s.aloud, asking.state], [['Is stalemate a win?'], [false], 'checking'])
    assert.ok(asking.content.text.length > 5, 'a waiting line')
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    assert.deepEqual([asking.state, asking.content.text, s.said, s.fetched], ['answered', 'No, it’s a draw.', [], 0])
    asking.toggleVoice()
    assert.deepEqual([asking.state, s.said], ['speaking', ['No, it’s a draw.']])
    asking.toggleVoice()
    assert.equal(asking.state, 'answered')
  })

  it('taking a typed question back leaves its words in the field', () => {
    const { s, asking } = table()
    asking.type('Is stalemate a win?')
    asking.takeBack()
    assert.deepEqual([s.stopped, s.field, asking.state], [1, 'Is stalemate a win?', 'ready'])
  })

  it('starts with a tap, and asks with another one', async () => {
    const { s, asking, hold } = table()
    await hold(20)
    await sleep(10)
    assert.equal(asking.state, 'tapped')
    await hold(20)
    await sleep(TAIL)
    assert.equal(s.asked.length, 1)
  })

  it('shows and says the verdict of an answer without short words', async () => {
    const { s, asking, answers, say } = table()
    await say()
    answers({ verdict: 'No, it’s a draw.', phase: 'done' })
    assert.deepEqual([s.said.at(-1), asking.content.text], ['No, it’s a draw.', 'No, it’s a draw.'])
  })

  it('a tap while it talks only hushes it; the answer still comes', async () => {
    const { s, asking, answers, hold, say } = table()
    await say()
    answers({ spoken: 'A draw.' })
    await hold(20)
    await sleep(10)
    assert.deepEqual([asking.state, s.speaking, s.on, s.stopped], ['answered', false, false, 0])
  })

  it('a tap while it checks takes the question back', async () => {
    const { s, asking, hold, say } = table()
    await say()
    await hold(20)
    assert.deepEqual([s.stopped, s.on, s.speaking, s.asked.length, s.field], [1, false, false, 1, ''])
    assert.equal(asking.state, 'ready')
  })

  it('a tap while the question is written down forgets it', async () => {
    const { s, asking, hold, say } = table()
    let given = (_: string) => {}
    s.hears = () => new Promise((done) => (given = done))
    await say()
    assert.equal(asking.state, 'checking')
    await hold(20)
    given('Too late')
    await sleep(10)
    assert.deepEqual([s.asked, asking.state], [[], 'ready'])
  })

  it('a question over an answer still being written waits for its end', async () => {
    const { s, asking, answers, say } = table()
    await say()
    answers({ spoken: 'A draw.' })
    asking.type('And in checkers?')
    assert.deepEqual([s.asked.length, asking.state, asking.content.question], [1, 'checking', 'And in checkers?'])
    answers({ spoken: 'A draw.', phase: 'done' })
    assert.deepEqual([s.asked.at(-1), s.aloud], ['And in checkers?', [true, false]])
  })

  it('hears nothing when nobody spoke', async () => {
    const { s, asking, say } = table()
    s.hears = async () => ''
    await say()
    assert.deepEqual([s.asked, asking.state, s.speaking], [[], 'ready', false])
    assert.match(asking.content.hint, /Didn’t catch that/)
  })

  it('says how to allow the microphone', async () => {
    const { s, asking, hold } = table()
    s.refuses = new NoMicrophone('refused')
    await hold()
    assert.deepEqual([asking.state, asking.content.text, asking.content.retry], ['failed', 'I can’t hear you.', false])
    assert.match(asking.content.hint, /browser’s settings/)
    s.refuses = new NoMicrophone('missing')
    await hold()
    assert.match(asking.content.hint, /still type/)
  })

  it('says what went wrong, and asks again the same way', async () => {
    const { s, asking, say } = table()
    await say()
    s.waiting = false
    s.error = 'Out of questions for today.'
    asking.news()
    assert.deepEqual([asking.state, asking.content.text, asking.content.retry, s.said.at(-1)], ['failed', s.error, true, s.error])
    asking.retry()
    assert.deepEqual([s.asked.length, s.aloud], [2, [true, true]])
  })

  it('doesn’t say an answer from before by itself, and is quiet once left', async () => {
    const { s, asking } = table({ ...newAnswer('Before?'), phase: 'done', verdict: 'Yes.' })
    asking.news()
    assert.deepEqual([asking.state, asking.content.question, s.said], ['answered', 'Before?', []])
    asking.press()
    await sleep(HELD)
    asking.quiet()
    asking.release()
    await sleep(TAIL)
    assert.deepEqual([s.on, s.asked], [false, []])
  })

  it('left while it checks: the answer still comes, unsaid', async () => {
    const { s, asking, answers, say } = table()
    await say()
    asking.quiet()
    answers({ spoken: 'A draw.' })
    assert.deepEqual([asking.state, asking.content.text, s.said.length], ['answered', 'A draw.', 1])
  })
})

it('hears each waiting line once before any comes back', () => {
  const lines = new WaitingLines(words('en'))
  const first = Array.from({ length: 24 }, () => {
    const [next] = lines.upcoming
    assert.equal(lines.next(), next)
    return next
  })
  assert.ok(new Set(first).size >= 23)
  assert.notEqual(lines.upcoming[0], first.at(-1))
})
