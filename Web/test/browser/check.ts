import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

import { Chrome, type Screen } from './chrome.ts'

// The interactions, tried in a headless Chrome with real touches, on a server that's already running:
//   URL=http://localhost:44101 npm run check:browser [name…]
// Positions are measured frame by frame, so something that moves and comes back is caught too.

const URL_ = process.env.URL ?? 'http://localhost:44101'
const SCREENS: Record<string, Screen> = {
  small: { name: 'small', width: 360, height: 560, touch: true },
  iphone: { name: 'iphone', width: 390, height: 700, touch: true },
  android: { name: 'android', width: 412, height: 820, touch: true },
  landscape: { name: 'landscape', width: 844, height: 390, touch: true },
  tablet: { name: 'tablet', width: 820, height: 1180, touch: true },
  desktop: { name: 'desktop', width: 1280, height: 800, touch: false },
}

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`)

class Reader {
  constructor(readonly c: Chrome, readonly s: Screen) {}
  static async open(c: Chrome, s: Screen, book: string, query = '?pace=0.15'): Promise<Reader> {
    await c.tab(s, `${URL_}/books/${book}${query}`)
    return new Reader(c, s)
  }
  press = async (selector: string) => (this.s.touch ? this.c.tap(await this.c.middle(selector)) : this.c.eval(`document.querySelector(${JSON.stringify(selector)}).click()`))
  height = () => this.c.eval<string>(`document.querySelector('[data-sheet]').dataset.height`)
  sheetTop = async () => (await this.c.box('[data-sheet]')).y
  card = () => this.c.eval<number>(`[...document.querySelectorAll('[data-card]')].findIndex(c => c.ariaCurrent)`)
  has = (selector: string) => this.c.eval<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`)
  page = () => this.c.eval<{ left: number; top: number; width: number }>(`(() => { const b = document.querySelector('[data-content]').getBoundingClientRect(); return { left: b.x, top: b.y, width: b.width } })()`)
  async ask(): Promise<void> {
    await this.press('[data-suggestion]')
    await this.c.until(`document.querySelector('[data-close]') && !document.querySelector('[aria-busy=true]')`)
    await sleep(500)
  }
  /** The sheet has stopped moving. */
  async settled(): Promise<void> {
    await this.c.until(`!document.querySelector('[data-sheet]').getAnimations().length`)
  }
  /** The quote is in the middle of the page left between the top bar and the sheet. */
  async quoteCentred(what: string): Promise<void> {
    const outline = await this.c.eval<{ top: number; bottom: number }>(`(() => { const r = [...document.querySelectorAll('[data-spotlight] g rect')].slice(1).map(x => x.getBoundingClientRect()); return { top: Math.min(...r.map(b => b.top)), bottom: Math.max(...r.map(b => b.bottom)) } })()`)
    const bottom = this.s.width > this.s.height ? this.s.height : await this.sheetTop()
    near((outline.top + outline.bottom) / 2, (56 + bottom) / 2, 12, `${what}: middle of the quote`)
  }
  /** Runs `during` and returns how far each part moved from its first position, over every frame. */
  async stillness(selectors: string[], during: () => Promise<void>): Promise<Record<string, number>> {
    await this.c.eval(`(() => {
      const w = window.__watch = { on: true, from: {}, most: {} }
      const look = () => { for (const s of ${JSON.stringify(selectors)}) { const e = document.querySelector(s); if (!e) continue; const b = e.getBoundingClientRect(); const v = [b.x, b.y, b.width, b.height]; w.from[s] ??= v; w.most[s] = Math.max(w.most[s] ?? 0, ...v.map((n, i) => Math.abs(n - w.from[s][i]))) } if (w.on) requestAnimationFrame(look) }
      look()
    })()`)
    await during()
    return this.c.eval(`(() => { __watch.on = false; return __watch.most })()`)
  }
}

const PHONES = ['small', 'iphone', 'android', 'tablet']

const checks: Record<string, { screens: string[]; run: (c: Chrome, s: Screen) => Promise<void> }> = {
  sheet: {
    screens: PHONES,
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      await r.ask()
      assert.equal(await r.height(), 'medium')
      await r.quoteCentred('medium')
      const drag = async (selector: string, dy: number, ms: number, hold: number, to: string) => {
        const from = await c.middle(selector)
        const top = await r.sheetTop()
        await c.drag(from, { x: 0, y: dy }, ms, hold, async () => {
          if (hold) near((await r.sheetTop()) - top, dy, 17, `the sheet follows the finger to ${to}`)
        })
        await sleep(500)
        assert.equal(await r.height(), to, `${selector} by ${dy}`)
      }
      const medium = await r.sheetTop()
      await drag('[data-verdict]', 90, 70, 0, 'collapsed') // flick
      await r.quoteCentred('collapsed')
      assert.ok(await c.eval(`document.querySelector('[data-proof]').getBoundingClientRect().bottom <= innerHeight`), 'the collapsed sheet shows its proof line')
      await drag('[data-handle]', -90, 70, 0, 'medium')
      near(await r.sheetTop(), medium, 1, 'medium is where it was')
      await drag('[data-handle]', -(medium - 70), 400, 200, 'full') // slow, most of the way
      // The text scrolls at full height; from its top, a drag down lowers the sheet.
      await c.eval(`document.querySelector('[data-list]').style.minHeight = '1600px'`)
      const middle = { x: s.width / 2, y: s.height * 0.6 }
      await c.drag(middle, { x: 0, y: -150 }, 200, 100)
      await sleep(400)
      assert.equal(await r.height(), 'full')
      assert.ok((await c.eval<number>(`document.querySelector('[data-scroll]').scrollTop`)) > 50, 'the text scrolled')
      await c.drag(middle, { x: 0, y: 60 }, 200, 100)
      assert.equal(await r.height(), 'full', 'scrolled text scrolls back first')
      await sleep(400)
      await c.eval(`document.querySelector('[data-scroll]').scrollTop = 0`)
      await c.drag(middle, { x: 0, y: 110 }, 90)
      await sleep(500)
      assert.equal(await r.height(), 'medium', 'from the top of the text')
      await r.quoteCentred('back at medium')
    },
  },
  fingers: {
    screens: PHONES,
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      await r.ask()
      const sheet = await r.sheetTop()
      const page = await r.page()
      const free = { x: s.width / 2, y: sheet * 0.6 }
      await c.drag(free, { x: 0, y: -70 }, 200, 100)
      await sleep(300)
      const scrolled = await r.page()
      assert.ok(page.top - scrolled.top > 30, 'the rulebook scrolls above the sheet')
      near(await r.sheetTop(), sheet, 0.5, 'the sheet stays')
      await c.pinch(free, 80, 160)
      await sleep(300)
      assert.ok((await r.page()).width > scrolled.width * 1.5, 'and pinches')
      const before = await r.page()
      await c.drag(await c.middle('[data-verdict]'), { x: 0, y: 30 }, 200, 150)
      await sleep(500)
      const after = await r.page()
      near(after.top, before.top, 0.5, 'the rulebook ignores a finger on the sheet, and is not pulled back after being moved by hand')
      // Double-tap: back to the quote, then the page at full width, then the quote.
      const twice = async () => {
        await c.tap(free)
        await sleep(40)
        await c.tap(free)
        await sleep(600)
      }
      await twice()
      await r.quoteCentred('after a double-tap')
      const close = (await r.page()).width
      await twice()
      near((await r.page()).width, s.width, 1, 'full width')
      await twice()
      near((await r.page()).width, close, 1, 'the quote again')
    },
  },
  cards: {
    screens: ['small', 'iphone', 'landscape', 'tablet'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'powergrid')
      await r.ask()
      const pageOf = () => c.eval<number>(`+document.querySelector('[data-spotlight]').closest('[data-page]').dataset.page`)
      const peek = await c.eval<{ left: number; width: number }>(`(() => { const b = document.querySelectorAll('[data-card]')[1].getBoundingClientRect(); return { left: b.x, width: innerWidth } })()`)
      assert.ok(peek.width - peek.left > 10, 'the next card peeks')
      const sheet = await r.sheetTop()
      const swipe = async (by: number) => {
        const b = await c.box('[data-shelf]')
        await c.drag({ x: b.x + b.w * (by < 0 ? 0.85 : 0.15), y: b.y + b.h / 2 }, { x: by * b.w * 0.75, y: 14 }, 200, 60)
        await sleep(700)
      }
      assert.equal(await pageOf(), 4)
      await swipe(-1)
      assert.deepEqual([await r.card(), await pageOf()], [1, 6])
      await r.quoteCentred('second card')
      near(await r.sheetTop(), sheet, 0.5, 'the sheet stays while cards are swiped')
      await swipe(1)
      assert.deepEqual([await r.card(), await pageOf()], [0, 4])
      // Tap the peeking card.
      const b = await c.box('[data-shelf]')
      await c.tap({ x: b.x + b.w - 8, y: b.y + b.h / 2 })
      await sleep(700)
      assert.equal(await r.card(), 1)
      await c.key('ArrowRight')
      await sleep(700)
      assert.deepEqual([await r.card(), await pageOf()], [2, 5])
      const shown = await c.eval<number>(`(() => { const s = document.querySelector('[data-shelf]').getBoundingClientRect(), k = document.querySelectorAll('[data-card]')[2].getBoundingClientRect(); return Math.abs(k.x + k.width / 2 - s.x - s.width / 2) })()`)
      near(shown, 0, 1.5, 'the card is in the middle')
      if (s.name !== 'tablet') assert.ok(await c.eval(`document.querySelectorAll('[data-card]')[2].hasAttribute('data-long')`), 'the long step offers More')
      await c.eval(`document.querySelectorAll('[data-branches] button')[0].click()`)
      await sleep(600)
      assert.equal(await c.eval(`document.querySelectorAll('[data-card]').length`), 1, 'the other case has its own card')
      await c.eval(`document.querySelectorAll('[data-branches] button')[0].click()`)
      await sleep(400)
      assert.equal(await c.eval(`document.querySelectorAll('[data-card]').length`), 4)
    },
  },
  quotes: {
    screens: ['iphone', 'landscape'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'dune-imperium')
      await r.ask()
      await c.key('ArrowRight')
      await sleep(400)
      await c.key('ArrowRight')
      await sleep(600)
      const place = () => c.eval<string>(`document.querySelector('[data-spotlight] mask').innerHTML`)
      const first = await place()
      assert.match(await c.eval(`document.querySelector('[data-pager]').textContent`), /Quote 1 of 2/)
      await r.press('[data-pager]')
      await sleep(600)
      assert.match(await c.eval(`document.querySelector('[data-pager]').textContent`), /Quote 2 of 2/)
      assert.notEqual(await place(), first)
      await r.quoteCentred('second quote')
    },
  },
  arriving: {
    screens: Object.keys(SCREENS),
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul', '')
      await r.press('[data-suggestion]')
      await c.until(`document.querySelector('[data-waiting]')`)
      await c.until(`document.querySelector('[data-sheet]').getBoundingClientRect().top < innerHeight - 50 && document.querySelector('[data-header]').offsetHeight > 50`)
      await r.settled()
      const parts = ['[data-sheet]', '[data-header]', '[data-verdict]', '[data-proof]', '[data-shelf]', '[data-card]', '[data-dock]']
      const moved = await r.stillness(parts, () => c.until(`document.querySelectorAll('[data-card]').length === 4 && document.querySelector('[data-loading]')`))
      for (const part of parts) near(moved[part]!, 0, 0.5, `${part} while the answer arrives`)
      await c.until(`document.querySelector('[data-close]')`)
      await sleep(400) // It settles once, when it's done.
      await r.settled()
      // Stop before the first word gives the question back; later, it keeps the steps that arrived.
      await r.press('[data-close]')
      await sleep(500)
      await r.press('[data-suggestion]')
      await sleep(500)
      await r.press('[data-stop]')
      await sleep(300)
      assert.ok((await c.eval<string>(`document.querySelector('textarea').value`)).length > 10, 'the question is back in the field')
      await r.press('[data-send]')
      await c.until(`document.querySelectorAll('[data-card]:not([data-loading])').length === 1`)
      await r.press('[data-stop]')
      await sleep(1500)
      assert.equal(await c.eval(`document.querySelectorAll('[data-card]').length`), 1)
      assert.ok(await r.has('[data-close]'))
    },
  },
  keyboard: {
    screens: PHONES,
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      // Headless Chrome has no keyboard on screen: the visual viewport says there is one, as Android and iPhone do.
      const keyboard = (h: number) => c.eval(`(() => { const v = visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - ${h} }); v.dispatchEvent(new Event('resize')) })()`)
      const type = async (text: string) => {
        const page = ['[data-content]']
        const moved = await r.stillness(page, async () => {
          await r.press('textarea')
          await keyboard(280)
          await sleep(450)
          assert.equal(await c.eval(`document.activeElement.tagName`), 'TEXTAREA')
          const field = await c.box('[data-ask-row]')
          const top = s.height - 280
          assert.ok(field.y + field.h <= top && top - field.y - field.h < 24, `the field sits on the keyboard (${field.y + field.h} of ${top})`)
          await c.type(text)
          await sleep(100)
          if (await r.has('[data-close]')) assert.ok((await c.box('[data-verdict]')).y >= 40, 'the verdict stays on screen')
        })
        near(moved['[data-content]']!, 0, 0.5, 'the rulebook while typing')
        await c.key('Enter')
        await keyboard(0)
      }
      await type('Is a finished column worth points?')
      await c.until(`document.querySelector('[data-close]')`)
      assert.match(await c.eval(`document.querySelector('[data-verdict]').textContent`), /7 points/)
      await sleep(500)
      const sheet = await r.sheetTop()
      await type('What if my floor line is full already?')
      await sleep(600)
      near(await r.sheetTop(), sheet, 60, 'the sheet is back down while the follow-up is read')
      await c.until(`document.querySelector('[data-close]') && /cost you nothing/.test(document.querySelector('[data-verdict]').textContent)`)
    },
  },
  voice: {
    screens: ['iphone', 'landscape'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul', '?voice=scripted&pace=0.15')
      const mic = await c.middle('[data-mic]')
      await c.touch('touchStart', [mic])
      await sleep(1300)
      assert.match(await c.eval(`document.querySelector('[data-transcript]').textContent`), /What happens/)
      const still = await c.middle('[data-mic]')
      near((await c.box('[data-ask-row]')).h, 54, 4, 'the field keeps its height while talking')
      near(still.x, mic.x, 1, 'the microphone stays under the finger')
      near(still.y, mic.y, 1, 'the microphone stays under the finger')
      await c.touch('touchMove', [{ x: mic.x - s.width * 0.3, y: mic.y }])
      await sleep(100)
      assert.match(await c.eval(`document.querySelector('[data-hint]').textContent`), /Release to cancel/)
      await c.touch('touchEnd', [])
      await sleep(300)
      assert.ok(!(await r.has('[data-waiting]')) && (await c.eval(`document.querySelector('textarea').value`)) === '', 'cancelled')
      await c.tap(mic)
      await sleep(900)
      assert.match(await c.eval(`document.querySelector('textarea').value`), /What happens/, 'dictation goes in the field')
      await c.tap(await c.middle('[data-mic]'))
      await c.eval(`(() => { const t = document.querySelector('textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })) })()`)
      await sleep(200)
      await c.touch('touchStart', [await c.middle('[data-mic]')])
      await sleep(2000)
      await c.touch('touchEnd', [])
      await c.until(`document.querySelector('[data-close]')`)
      assert.match(await c.eval(`document.querySelector('[data-verdict]').textContent`), /cost you nothing/)
    },
  },
  turning: {
    screens: ['iphone', 'android'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'powergrid')
      await r.ask()
      await c.key('ArrowRight')
      await sleep(600)
      const wide = { ...s, width: 844, height: 390 }
      await c.resize(wide)
      await sleep(900)
      const sideways = new Reader(c, wide)
      const sheet = await c.box('[data-sheet]')
      const book = await c.box('[data-scroller]')
      near(book.x + book.w, sheet.x, 1, 'the answer is beside the rulebook')
      assert.equal(await sideways.card(), 1)
      await sideways.quoteCentred('sideways')
      await c.resize(s)
      await sleep(900)
      assert.equal(await r.card(), 1)
      await r.quoteCentred('upright again')
      // Moved by hand: the same lines are still at the top.
      await c.drag({ x: s.width / 2, y: 200 }, { x: 0, y: -60 }, 300, 100)
      await sleep(500)
      const share = async () => {
        const p = await r.page()
        return p.top / p.width
      }
      const before = await share()
      await c.resize(wide)
      await sleep(900)
      near(await share(), before, 0.01, 'the place, sideways')
      await c.resize(s)
      await sleep(900)
      near(await share(), before, 0.01, 'the place, upright again')
    },
  },
  back: {
    screens: ['iphone', 'landscape'],
    async run(c, s) {
      const sheet = s.width < s.height
      await c.tab(s, URL_)
      await c.eval(`document.querySelector('a[href="/books/powergrid"]').click()`)
      await c.until(`document.querySelector('[data-suggestion]')`)
      await sleep(800)
      const r = new Reader(c, s)
      await r.ask()
      await c.key('ArrowRight')
      await sleep(600)
      if (sheet) {
        await c.drag(await c.middle('[data-handle]'), { x: 0, y: -80 }, 100)
        await sleep(500)
        assert.equal(await r.height(), 'full')
        await c.reload()
        await sleep(600)
        assert.deepEqual([await r.height(), await c.eval(`document.querySelector('[data-list] [aria-current]').closest('[data-row]').dataset.row`)], ['full', '1'], 'a reload keeps the full sheet and the step')
        await c.back()
        assert.equal(await r.height(), 'medium')
      }
      const before = await r.page()
      await c.reload()
      await sleep(800)
      assert.equal(await r.card(), 1, 'a reload keeps the step')
      const after = await r.page()
      near(after.top, before.top, 2, 'and the place in the rulebook')
      near(after.width, before.width, 2, 'and the zoom')
      await c.back()
      assert.ok(await r.has('[data-reopen]'), 'Back closes the answer')
      await c.back()
      await c.until(`document.querySelector('.books')`)
      // Closing by hand leaves nothing for Back to close.
      await c.eval(`document.querySelector('a[href="/books/azul"]').click()`)
      await c.until(`document.querySelector('[data-suggestion]')`)
      await sleep(800)
      await r.ask()
      await r.press('[data-close]')
      await sleep(500)
      await c.back()
      await c.until(`document.querySelector('.books')`)
      // Reloading in the middle of an answer still ends with the answer.
      await c.eval(`document.querySelector('a[href="/books/azul"]').click()`)
      await c.until(`document.querySelector('[data-suggestion]')`)
      await sleep(800)
      await r.press('[data-suggestion]')
      await c.until(`document.querySelectorAll('[data-card]:not([data-loading])').length === 1`)
      await c.reload()
      await c.until(`document.querySelector('[data-close]') && document.querySelectorAll('[data-card]').length === 3`)
    },
  },
  mouse: {
    screens: ['desktop'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      await r.ask()
      await c.resize({ ...s, width: 600, height: 800 })
      await sleep(700)
      const handle = await c.middle('[data-handle]')
      const mouse = (type: string, y: number) => c.send('Input.dispatchMouseEvent', { type, x: handle.x, y, button: 'left', buttons: 1, clickCount: 1 })
      await mouse('mousePressed', handle.y)
      for (let i = 1; i <= 10; i++) {
        await mouse('mouseMoved', handle.y - i * 30)
        await sleep(16)
      }
      await sleep(150)
      await mouse('mouseReleased', handle.y - 300)
      await sleep(500)
      assert.equal(await r.height(), 'full', 'the mouse drags the sheet')
      await c.key('Escape')
      await sleep(500)
      assert.equal(await r.height(), 'medium')
      await c.eval(`document.querySelector('[data-handle]').focus()`)
      await c.key('ArrowDown')
      await sleep(400)
      assert.equal(await r.height(), 'collapsed')
      assert.ok(await c.eval(`document.querySelector('[data-scroll]').inert`), 'hidden cards are hidden from the keyboard too')
    },
  },
  calm: {
    screens: ['iphone'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await r.ask()
      await c.drag(await c.middle('[data-verdict]'), { x: 0, y: 90 }, 70)
      await sleep(60)
      const top = await r.sheetTop()
      await sleep(300)
      near(await r.sheetTop(), top, 0.5, 'Reduce Motion: the sheet is there at once')
    },
  },
}

const wanted = process.argv.slice(2)
const jobs = Object.entries(checks).flatMap(([name, { screens, run }]) =>
  wanted.length && !wanted.includes(name) ? [] : screens.map((screen) => ({ name: `${name} · ${screen}`, screen: SCREENS[screen]!, run })),
)
let failed = 0

const worker = async () => {
  const c = await Chrome.open()
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      await job.run(c, job.screen)
      assert.deepEqual(c.errors, [], 'console')
      console.log(`✔ ${job.name}`)
    } catch (e) {
      failed++
      console.log(`✖ ${job.name}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  c.close()
}
// More at once keeps this Mac too busy for flicks to be flicks.
await Promise.all(Array.from({ length: 5 }, worker))
process.exit(failed ? 1 : 0)
