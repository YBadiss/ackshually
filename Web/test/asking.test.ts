import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { Asking, type Ear, NoMicrophone, type Table, type Voice } from '../app/public/ask/asking.ts'
import { type Reading, ReadingWatch } from '../app/public/ask/reading.ts'
import { WaitingLines } from '../app/public/ask/waiting-lines.ts'
import { type Answer, newAnswer } from '../app/public/viewer/answer-state.ts'
import { words } from '../app/public/words.ts'

const HELD = 400
const TAIL = 350

/** Each says something new every few seconds until it's left. */
const open: Asking[] = []
after(() => open.forEach((a) => a.leave()))

/** The conversation, the microphone and the voice, moved by hand. */
function table(before: Answer | null = null, books?: ConstructorParameters<typeof Asking>[5]) {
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
  const asking = new Asking(conversation, ear, voice, words('en'), () => {}, books)
  open.push(asking)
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
    assert.deepEqual([asking.state, asking.content.text, asking.content.hint], ['ready', 'What are we arguing about?', 'Hold the mic, or tap it.'])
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

  it('typed in Rules: the same wait and the same short answer, without a sound until the speaker button in Talk', () => {
    const { s, asking, answers } = table()
    asking.silence(true)
    asking.type('  Is stalemate a win? ')
    assert.deepEqual([s.asked, s.aloud, asking.state], [['Is stalemate a win?'], [false], 'checking'])
    assert.ok(asking.content.text.length > 5, 'a waiting line')
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    assert.deepEqual([asking.state, asking.content.text, s.said, s.fetched], ['answered', 'No, it’s a draw.', [], 0])
    asking.silence(false)
    asking.toggleVoice()
    assert.deepEqual([asking.state, s.said], ['speaking', ['No, it’s a draw.']])
    asking.toggleVoice()
    assert.equal(asking.state, 'answered')
  })

  it('taking a typed question back leaves its words in the field', () => {
    const { s, asking } = table()
    asking.silence(true)
    asking.type('Is stalemate a win?')
    asking.takeBack()
    assert.deepEqual([s.stopped, s.field, asking.state], [1, 'Is stalemate a win?', 'ready'])
  })

  it('tapped in Talk (Chess’s questions): out loud', () => {
    const { s, asking, answers } = table()
    asking.type('Is stalemate a win?')
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    assert.deepEqual([s.aloud, s.said.length, s.said.at(-1)], [[true], 2, 'No, it’s a draw.'])
  })

  it('to Rules: what was asked is still answered there, unsaid; a microphone still listening is given up', async () => {
    const { s, asking, answers, hold } = table()
    await hold()
    asking.silence(true) // At once, before the question is even written down.
    await sleep(TAIL)
    assert.deepEqual([asking.state, s.asked, s.aloud, s.said], ['checking', ['Is stalemate a win?'], [false], []])
    answers({ verdict: 'No.', spoken: 'No, it’s a draw.' })
    assert.deepEqual([asking.state, s.said], ['answered', []])
    asking.silence(false)
    asking.press()
    await sleep(HELD)
    asking.silence(true)
    assert.deepEqual([asking.state, s.on, s.asked.length], ['answered', false, 1])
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
    asking.type('And in checkers?', false)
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

  it('says something else while the answer is slow to come, and stops once it is here', async () => {
    const { asking, answers } = table()
    asking.type('Is stalemate a win?')
    const first = asking.content.text
    await sleep(4200)
    assert.equal(asking.state, 'checking')
    assert.notEqual(asking.content.text, first)
    answers({ spoken: 'No, it’s a draw.' })
    await sleep(4200)
    assert.equal(asking.content.text, 'No, it’s a draw.')
  })

  it('asks nothing until the rulebook is read', async () => {
    const books = { now: { pages: 283, seconds: 100, scans: { of: 34, done: 5 } } as Reading | null, justDone: false, again: async () => {} }
    const { s, asking, hold } = table(null, books)
    asking.begin()
    assert.deepEqual([asking.state, asking.content.text, asking.content.hint], ['reading', '283 pages! Let me read it first.', 'Scanned pages: 5 of 34. About 2 minutes left. Only this once.'])
    await hold()
    asking.type('Is stalemate a win?')
    assert.deepEqual([asking.state, s.on, s.asked], ['reading', false, []])
    await sleep(4000)
    assert.equal(asking.content.text, 'So far, so good.')
    Object.assign(books, { now: null, justDone: true })
    assert.deepEqual([asking.state, asking.content.text], ['ready', 'Done! What are we arguing about?'])
    asking.type('Is stalemate a win?')
    assert.deepEqual(s.asked, ['Is stalemate a win?'])
    asking.leave()
  })

  it('a rulebook that could not be read can be tried again', () => {
    let again = 0
    const { asking } = table(null, { now: { failed: { id: 'x', title: 'Night Shift' } }, justDone: false, again: async () => void again++ })
    assert.deepEqual([asking.state, asking.content.text, asking.content.retry], ['failed', 'I couldn’t read “Night Shift”.', true])
    asking.retry()
    assert.equal(again, 1)
    asking.leave()
  })
})

describe('following the reading', () => {
  it('looks until there is nothing left, through a lost connection', async () => {
    const replies: (Reading | null | Error)[] = [{ pages: 24, seconds: 10, scans: { of: 0, done: 0 } }, new Error('offline'), null]
    let changes = 0
    const reading = async () => {
      const r = replies.shift()!
      if (r instanceof Error) throw r
      return r
    }
    const watch = new ReadingWatch({ pages: 24, seconds: 15, scans: { of: 0, done: 0 } }, { reading, readAgain: reading }, () => void changes++, 5)
    watch.start()
    await sleep(100)
    assert.deepEqual([watch.now, watch.justDone, replies.length, changes], [null, true, 0, 3])
  })
})
