import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { beforeEach, describe, it } from 'node:test'
import { type AlertDeps, Alerts, reason, watchedMailer } from '../src/alerts.ts'
import { loadConfig } from '../src/config.ts'
import type { Email } from '../src/email.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'

// What makes an alert, and that each one is told once. No network: the emails go to a list.

const HOUR = 3_600_000
const DAY = 24 * HOUR
const question = 'Can Sam move the bishop through my knight?'

describe('alerts', () => {
  let store: Store
  let sent: Email[]
  let mailDown: boolean
  let clock: number
  let machine: { diskUsed: number; memoryFree: number }
  let databaseDown: boolean
  let alerts: Alerts

  const make = (o: Partial<AlertDeps> = {}) =>
    new Alerts({
      db: store.db,
      mailer: {
        send: async (e) => {
          if (mailDown) throw new Error('Resend answered 500')
          sent.push(e)
        },
      },
      to: ['admin@example.com'],
      now: () => clock,
      log: () => {},
      dayUSD: 3,
      monthUSD: 30,
      dayCapUSD: () => 20,
      machine: async () => machine,
      database: async () => {
        if (databaseDown) throw new Error('timeout')
      },
      page: 'https://example.com/admin',
      ...o,
    })
  const spend = (usd: number, model = 'claude-sonnet-5-5') => store.record({ client: 'user:1', use: 'question', status: 200, durationMs: 1, usage: { ...emptyUsage(), model }, costUSD: usd })
  /** What was sent since the last call, as one text. */
  const mail = async (): Promise<string> => {
    await alerts.send()
    return sent.splice(0).map((e) => `${e.subject}\n${e.text}`).join('\n---\n')
  }

  beforeEach(async () => {
    store = new Store(':memory:')
    sent = []
    mailDown = databaseDown = false
    clock = Date.now()
    machine = { diskUsed: 0.2, memoryFree: 0.5 }
    alerts = make()
    await alerts.start()
    assert.match(await mail(), /^Ackshually: alerts are on/)
  })

  it('says it is on once, not at every start', async () => {
    await make().start()
    assert.equal(await mail(), '')
  })

  it('tells of a service at its second failure in a row, once, and when it works again', async () => {
    const fail = () => alerts.saw({ event: 'speech_error', error: 'Error: text-to-speech answered 500' })
    fail()
    alerts.saw({ event: 'speech' })
    fail()
    assert.equal(await mail(), '')
    fail()
    fail()
    assert.match(await mail(), /voice \(Google\) not working: status 500\./)
    clock += HOUR
    await alerts.tick()
    assert.equal(await mail(), '')
    alerts.saw({ event: 'speech' })
    assert.match(await mail(), /^Ackshually: back to normal\nOver: The app’s voice/)
    alerts.saw({ event: 'speech' })
    assert.equal(await mail(), '')
  })

  it('reminds once a day, also after a restart', async () => {
    for (let i = 0; i < 2; i++) alerts.saw({ event: 'backup_failed', error: 'x' })
    assert.match(await mail(), /daily backup/)
    clock += DAY / 2
    alerts = make()
    await alerts.start()
    assert.equal(await mail(), '')
    clock += DAY / 2
    await alerts.tick()
    assert.match(await mail(), /daily backup/)
  })

  it('tells at once when the money or the key is the problem', async () => {
    alerts.saw({ event: 'engine_error', error: 'ClaudeAPIError: HTTP 400: {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low"}}' })
    assert.match(await mail(), /Answers \(Claude\) not working: status 400: Your credit balance is too low\.\nLook at https:\/\/platform\.claude\.com/)
  })

  it('watches the web hearing questions, and counts it with Google', async () => {
    for (let i = 0; i < 2; i++) alerts.saw({ event: 'hearing_error', error: 'Error: transcription answered 503' })
    assert.match(await mail(), /\(Gemini\) not working: status 503/)
    spend(3, 'gemini-transcribe-1')
    await alerts.tick()
    assert.match(await mail(), /Google \$3\.00/)
  })

  it('does not take a failed answer for one that worked', async () => {
    alerts.saw({ event: 'engine_error', error: 'HTTP 529' })
    alerts.saw({ event: 'answer', status: 529, completed: false })
    alerts.saw({ event: 'engine_error', error: 'HTTP 529' })
    assert.match(await mail(), /Answers \(Claude\)/)
  })

  it('never repeats what an error quotes', async () => {
    for (let i = 0; i < 2; i++) alerts.saw({ event: 'engine_error', error: `Error: unparsable: ${question}` })
    const text = await mail()
    assert.match(text, /Answers/)
    assert.doesNotMatch(text, /bishop/)
    assert.doesNotMatch(reason(`HTTP 500 ${question}`), /bishop/)
  })

  it('tells once when a day costs more than usual, by service, and again near the limit', async () => {
    spend(2.9)
    await alerts.tick()
    assert.equal(await mail(), '')
    spend(0.2, 'brave-search')
    await alerts.tick()
    assert.match(await mail(), /Today costs \$3\.10 so far, more than usual: Claude \$2\.90, Brave \$0\.20/)
    spend(1)
    await alerts.tick()
    assert.equal(await mail(), '')
    spend(13)
    await alerts.tick()
    assert.match(await mail(), /close to the limit/)
  })

  it('tells once when the month passes its limit', async () => {
    alerts = make({ dayUSD: 1000, dayCapUSD: () => 1000 })
    spend(31)
    await alerts.tick()
    assert.match(await mail(), /This month costs \$31\.00/)
    clock += 2 * DAY
    await alerts.tick()
    assert.equal(await mail(), '')
  })

  it('watches the disk, the memory twice in a row, and the database', async () => {
    machine = { diskUsed: 0.9, memoryFree: 0.05 }
    databaseDown = true
    await alerts.tick()
    const first = await mail()
    assert.match(first, /disk is 90% full/)
    assert.doesNotMatch(first, /memory|PlanetScale/)
    await alerts.tick()
    const second = await mail()
    assert.match(second, /5% of its memory left/)
    assert.match(second, /PlanetScale/)
    machine = { diskUsed: 0.2, memoryFree: 0.5 }
    databaseDown = false
    await alerts.tick()
    assert.match(await mail(), /^Ackshually: back to normal/)
  })

  it('tells of unexpected errors and of a server that keeps restarting', async () => {
    for (let i = 0; i < 3; i++) alerts.saw({ event: 'internal_error', error: question })
    await alerts.tick()
    const text = await mail()
    assert.match(text, /3 unexpected errors/)
    assert.doesNotMatch(text, /bishop/)
    for (let i = 0; i < 5; i++) await make().start()
    assert.match(await mail(), /keeps restarting/)
  })

  it('is stuck while an alert cannot be emailed, and sends it later', async () => {
    mailDown = true
    const mailer = watchedMailer({ send: async () => Promise.reject(new Error('Resend answered 500')) }, () => alerts)
    for (let i = 0; i < 2; i++) await assert.rejects(mailer.send({ to: 'a@example.com', subject: '', text: '' }))
    await alerts.send()
    assert.equal(alerts.stuck, false)
    clock += 11 * 60_000
    assert.equal(alerts.stuck, true)
    mailDown = false
    assert.match(await mail(), /Emails \(Resend\)/)
    assert.equal(alerts.stuck, false)
  })

  it('takes a refused address for a typo', async () => {
    const mailer = watchedMailer({ send: async () => Promise.reject(new Error('Resend answered 422')) }, () => alerts)
    for (let i = 0; i < 3; i++) await assert.rejects(mailer.send({ to: 'a', subject: '', text: '' }))
    assert.equal(await mail(), '')
  })
})

it('GET /health?alerts fails when an alert could not be emailed, and /health does not', async () => {
  let clock = Date.now()
  const config = loadConfig({ ANTHROPIC_API_KEY: 'k', OCR_WORKERS: '0', ALERTS: '1', ADMIN_EMAILS: 'admin@example.com' })
  const app = createApp(config, new Store(':memory:'), {
    limiter: new RateLimiter(100),
    now: () => clock,
    machine: async () => ({ diskUsed: 0, memoryFree: 1 }),
    mailer: { send: async () => Promise.reject(new Error('down')) },
  })
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
  const get = async (path: string) => (await fetch(`http://127.0.0.1:${(app.address() as AddressInfo).port}${path}`)).status
  try {
    assert.equal(await get('/health?alerts'), 200)
    clock += 11 * 60_000
    assert.equal(await get('/health?alerts'), 503)
    assert.equal(await get('/health'), 200)
  } finally {
    app.close()
  }
})
