import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { type Answer, newAnswer } from '../app/public/viewer/answer-state.ts'
import { type Ear, GameNight, NoMicrophone, type Voice } from '../app/public/viewer/night/game-night.ts'
import { WaitingLines } from '../app/public/viewer/night/waiting-lines.ts'
import { words } from '../app/public/words.ts'

const HELD = 400
const TAIL = 350

/** The session, the microphone and the voice, moved by hand. */
function table(before: Answer | null = null) {
  const s = { answer: before, waiting: false, error: '', asked: [] as string[], stopped: 0, on: false, refuses: null as NoMicrophone | null, hears: async (_: AbortSignal): Promise<string> => 'Is stalemate a win?', said: [] as string[], voice: '' as '' | 'pending' | 'speaking' }
  const ear: Ear = {
    level: 0.5,
    async start() {
      if (s.refuses) throw s.refuses
      assert.equal(s.voice, '', 'never on together')
      s.on = true
    },
    async stop() {
      s.on = false
      return new Blob(['sound'])
    },
    cancel: () => void (s.on = false),
  }
  const voice: Voice = {
    level: 0.7,
    get pending() {
      return s.voice === 'pending'
    },
    get speaking() {
      return s.voice === 'speaking'
    },
    unlock() {},
    prepare() {},
    speak(text) {
      assert.equal(s.on, false, 'never on together')
      s.said.push(text)
      s.voice = 'speaking'
    },
    stop: () => void (s.voice = ''),
  }
  const session = {
    now: () => ({ answer: s.answer, waiting: s.waiting, error: s.error }),
    ask(question: string) {
      s.asked.push(question)
      s.waiting = true
      s.error = ''
    },
    stop() {
      s.stopped++
      s.waiting = false
    },
    hear: (_: Blob, signal: AbortSignal) => s.hears(signal),
  }
  const night = new GameNight(session, ear, voice, words('en'), () => {}, true)
  const answers = (change: Partial<Answer>) => {
    s.waiting = false
    s.answer = { ...newAnswer(s.asked.at(-1) ?? ''), phase: 'streaming', ...change }
    night.news()
  }
  const hold = async (ms = HELD) => {
    night.press()
    await sleep(ms)
    night.release()
  }
  return { s, night, answers, hold }
}

describe('Game Night', { concurrency: true }, () => {
  it('asks what was said while the button was held, and says the answer written to be heard', async () => {
    const { s, night, answers, hold } = table()
    assert.deepEqual([night.state, night.content.headline], ['ready', 'What’s the debate?'])
    night.press()
    await sleep(HELD)
    assert.deepEqual([night.state, night.level], ['listening', 0.5])
    night.release()
    assert.equal(night.state, 'checking')
    await sleep(TAIL)
    assert.deepEqual(s.asked, ['Is stalemate a win?'])
    assert.equal(s.said.length, 1, 'a few words cover the wait')
    assert.deepEqual([night.state, night.content.headline], ['checking', '“Is stalemate a win?”'])
    answers({ verdict: 'No.' })
    assert.equal(s.said.length, 1, 'not the verdict')
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.', phase: 'done' })
    assert.deepEqual(s.said.slice(1), ['No, it’s a draw.'])
    assert.equal(night.state, 'speaking')
    s.voice = ''
    assert.equal(night.state, 'answered')
    night.sayAgain()
    assert.equal(s.said.at(-1), 'No, it’s a draw.')
    await hold()
    await sleep(TAIL)
    assert.equal(s.asked.length, 2)
  })

  it('starts with a tap, and asks with another one', async () => {
    const { s, night, hold } = table()
    await hold(20)
    await sleep(10)
    assert.equal(night.state, 'tapped')
    await hold(20)
    await sleep(TAIL)
    assert.equal(s.asked.length, 1)
  })

  it('says the verdict when there is nothing written to be heard', async () => {
    const { s, answers, hold } = table()
    await hold()
    await sleep(TAIL)
    answers({ verdict: 'No, it’s a draw.', phase: 'done' })
    assert.equal(s.said.at(-1), 'No, it’s a draw.')
  })

  it('a tap while it talks only hushes it; the answer still comes', async () => {
    const { s, night, answers, hold } = table()
    await hold()
    await sleep(TAIL)
    answers({ spoken: 'A draw.' })
    await hold(20)
    await sleep(10)
    assert.deepEqual([night.state, s.voice, s.on, s.stopped], ['answered', '', false, 0])
  })

  it('a tap while it checks takes the question back', async () => {
    const { s, night, hold } = table()
    await hold()
    await sleep(TAIL)
    await hold(20)
    assert.deepEqual([s.stopped, s.on, s.voice, s.asked.length], [1, false, '', 1])
    assert.equal(night.state, 'ready')
  })

  it('a tap while the question is written down forgets it', async () => {
    const { s, night, hold } = table()
    let given = (_: string) => {}
    s.hears = () => new Promise((done) => (given = done))
    await hold()
    await sleep(TAIL)
    assert.equal(night.state, 'checking')
    await hold(20)
    given('Too late')
    await sleep(10)
    assert.deepEqual([s.asked, night.state], [[], 'ready'])
  })

  it('a question over an answer still being written waits for its end', async () => {
    const { s, night, answers, hold } = table()
    await hold()
    await sleep(TAIL)
    answers({ spoken: 'A draw.' })
    await hold()
    await sleep(TAIL)
    assert.deepEqual([s.asked.length, night.state], [1, 'checking'])
    answers({ spoken: 'A draw.', phase: 'done' })
    assert.equal(s.asked.length, 2)
  })

  it('hears nothing when nobody spoke, or when let go before the microphone was on', async () => {
    const { s, night, hold } = table()
    s.hears = async () => ''
    await hold()
    await sleep(TAIL)
    assert.deepEqual([s.asked, night.state, s.voice], [[], 'ready', ''])
    assert.match(night.content.note, /Didn’t catch that/)
  })

  it('says how to allow the microphone', async () => {
    const { s, night, hold } = table()
    s.refuses = new NoMicrophone('refused')
    await hold()
    assert.deepEqual([night.state, night.content.headline, night.content.retry], ['failed', 'I can’t hear you.', false])
    assert.match(night.content.note, /browser’s settings/)
    s.refuses = new NoMicrophone('missing')
    await hold()
    assert.match(night.content.note, /on your phone/)
  })

  it('says what went wrong, and asks again', async () => {
    const { s, night, hold } = table()
    await hold()
    await sleep(TAIL)
    s.waiting = false
    s.error = 'Out of questions for today.'
    night.news()
    assert.deepEqual([night.state, night.content.headline, night.content.retry, s.said.at(-1)], ['failed', s.error, true, s.error])
    night.retry()
    assert.equal(s.asked.length, 2)
  })

  it('doesn’t say an answer from before by itself, and is quiet once left', async () => {
    const { s, night } = table({ ...newAnswer('Before?'), phase: 'done', verdict: 'Yes.' })
    night.news()
    assert.deepEqual([night.state, s.said], ['answered', []])
    night.press()
    await sleep(HELD)
    night.quiet()
    night.release()
    await sleep(TAIL)
    assert.deepEqual([s.on, s.asked], [false, []])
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
