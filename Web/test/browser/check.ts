import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { assemblePDF } from '../../../Engine/src/pdf/pdfium.ts'
import { STARTER_GAME } from '../../app/starter.ts'
import { hasTool, OWNER, postgres, review, save, spend, startApi, startWeb, upload } from '../support/api.ts'
import { conversations } from '../support/conversations.ts'
import { startGoogle } from '../support/google.ts'
import { answerOf, PLANTS, startModel } from '../support/model.ts'
import { startSearch } from '../support/search.ts'
import { Visitor } from '../support/visitor.ts'
import { Chrome, type Screen } from './chrome.ts'

// The pages in a headless Chrome with real touches, on the real server with a throwaway database and a scripted model:
//   npm run check:browser [name…]      SHOTS=<folder> also saves pictures; WORKERS=1 for one at a time
// Positions are measured frame by frame, so something that moves and comes back is caught too. The answers quote three
// real rulebooks, which aren't in the repository: RULEBOOKS_DIR (default ../assets/rulebooks).

const SCREENS: Record<string, Screen> = {
  small: { name: 'small', width: 360, height: 560, touch: true },
  iphone: { name: 'iphone', width: 390, height: 700, touch: true },
  android: { name: 'android', width: 412, height: 820, touch: true },
  landscape: { name: 'landscape', width: 844, height: 390, touch: true },
  tablet: { name: 'tablet', width: 820, height: 1180, touch: true },
  desktop: { name: 'desktop', width: 1280, height: 800, touch: false },
}
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })

const folder = process.env.RULEBOOKS_DIR ?? '../assets/rulebooks'
const NAMES: Record<string, string> = { azul: 'Azul', powergrid: 'Power Grid', 'dune-imperium': 'Dune: Imperium' }
for (const f of Object.keys(NAMES)) if (!existsSync(path.join(folder, `${f}.pdf`))) throw new Error(`${folder}/${f}.pdf is missing: set RULEBOOKS_DIR`)

const model = await startModel(0.15)
const search = await startSearch(
  { Lanterns: [{ title: 'Lanterns' }, { title: 'dead', dead: true }, { title: 'Lanterns: Harbour Lights expansion rules', slow: true }, { title: 'Lanterns quick reference', slow: true }], 'Power Plant Rush': [{ title: 'Power Plant Rush: Overload' }] },
  hasTool,
)
const google = await startGoogle(1.5)
const api = await startApi(model, search, google, { INDEX_BOOKS: '1' })
const web = await startWeb(api)
const token = (await api.signIn(OWNER)).token
const made = new Uint8Array(readFileSync('../evals/fixtures/fake-rulebook.pdf'))
const [plants, night, ...real] = await upload(api, token, [made, new Uint8Array([...made, 10, 37, 10]), ...Object.keys(NAMES).map((f) => new Uint8Array(readFileSync(path.join(folder, `${f}.pdf`))))])
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const book = (id: string, title: string, role = 'core', language = 'en', ticked = true) => ({ id, title, role, language, ticked })

const chess = `/games/${STARTER_GAME}`
const RUSH = randomUUID()
const games = Object.fromEntries(Object.keys(NAMES).map((k) => [k, randomUUID()]))
const rushBooks = [book(plants!, 'Core rules'), book(night!, 'Night Shift', 'add_on')]
const [rushNow, rushPast] = [randomUUID(), randomUUID()]
const turn = (session: string, days: number, question: string, books = [plants, night]) => ({ id: randomUUID(), session, asked: ago(days), question, answer: { ...answerOf(PLANTS), restated_question: question }, rawText: '{}', books })
const good = turn(rushNow, 0.01, 'Can I own a fourth plant?')
await save(api, token, {
  games: [
    ...Object.entries(NAMES).map(([k, title], i) => ({ id: games[k], title, added: ago(9), lastOpened: ago(i + 1), books: [book(real[i]!, title)] })),
    { id: RUSH, title: 'Power Plant Rush', added: ago(9), lastOpened: ago(0), books: [...rushBooks, book(real[0]!, 'Règles en français', 'core', 'fr')] },
  ],
  sessions: [
    { id: rushNow, game: RUSH, started: ago(0), ended: null, language: 'en', books: rushBooks },
    { id: rushPast, game: RUSH, started: ago(12), ended: ago(11.9), language: 'en', books: rushBooks },
  ],
  turns: [good, turn(rushNow, 0, 'Do switched-off plants count towards the limit?'), turn(rushPast, 12, 'Can I discard a plant to build another?')],
})
for (const s of Object.keys(SCREENS)) await api.call('POST', '/v1/admin/users', { email: `${s}@example.com` }, token)
const people: { email: string; subject: string }[] = (await api.call('GET', '/v1/admin/users', undefined, token)).body.users
for (let day = 0; day < 28; day++) {
  const who = (n: number) => people[(day + n) % people.length]!.subject
  spend(api, who(0), 'question', 0.12 + ((day * 7) % 11) / 40, day)
  if (day % 3 === 0) spend(api, who(1), 'night', 0.15, day)
  if (day % 4 === 1) spend(api, who(2), 'score', 0.09, day)
  if (day % 9 === 2) spend(api, 'server:index', 'read', 0.11, day)
  if (day % 6 === 0) spend(api, who(3), 'find', 0.01, day)
}
const reviewed = (session: string, day: number, question: string, note = '', confidence = 'stated') => ({ ...turn(session, day, question), answer: { ...answerOf(PLANTS), restated_question: question, confidence }, note })
const [foxes, harbour] = [randomUUID(), randomUUID()]
const reviewTurns = [
  reviewed(foxes, 1, 'Can a fox move through another fox?', 'The quote is about foxes sharing a den, not about moving.'),
  reviewed(foxes, 1, 'So can it cross a den with a fox in it?', 'Asks the previous question again in other words: the first answer may not have helped.'),
  reviewed(foxes, 1, 'Who starts?'),
  reviewed(harbour, 1, 'Combien de cartes en main au début ?', 'Says the rules don’t cover the starting hand, which a rulebook normally gives.', 'not_covered'),
  reviewed(foxes, 2, 'Do dens count at the end?'),
  reviewed(harbour, 2, 'Can I keep a boat for later?'),
  ...[3, 4, 5, 6].map((d) => reviewed(harbour, d, 'Can I trade twice?', d === 4 ? 'The verdict says yes, but the second step says once per turn.' : '')),
]
await save(api, token, {
  games: [[foxes, 'Fox Trot'], [harbour, 'Little Harbour']].map(([id, title]) => ({ id, title, added: ago(9), lastOpened: ago(40), books: rushBooks })),
  sessions: [foxes, harbour].map((id) => ({ id, game: id, started: ago(8), ended: ago(0.5), language: 'en', books: rushBooks })),
  turns: reviewTurns.map(({ note: _, ...t }) => t),
})
const me = (await api.call('GET', '/v1/account', undefined, token)).body.id
for (const day of new Set(reviewTurns.map((t) => t.asked.slice(0, 10)))) {
  const those = reviewTurns.filter((t) => t.asked.startsWith(day))
  await review(api, day, those.length, those.filter((t) => t.note).map((t) => ({ user: me, turn: t.id, note: t.note })))
}
const signedIn = [...(await new Visitor(() => web.base).signIn(api, OWNER)).cookies].map(([name, value]) => ({ name, value, url: web.base }))

/** The checks run side by side: each has a game of its own. */
async function newGame(of: string, more: ReturnType<typeof book>[] = []): Promise<string> {
  const game = randomUUID()
  const books = of === 'rush' ? [...rushBooks, ...more] : [book(real[Object.keys(NAMES).indexOf(of)]!, NAMES[of]!)]
  await save(api, token, { games: [{ id: game, title: NAMES[of] ?? 'Power Plant Rush', added: ago(1), lastOpened: ago(30), books, deleted: false }] })
  return `/games/${game}`
}
/** A game whose 120-page rulebook arrives now; the model starts reading it once `read` is called. */
async function unreadGame(name: string): Promise<{ href: string; read(): void }> {
  let read = () => {}
  model.reads = Promise.all([model.reads, new Promise<void>((r) => (read = r))]).then(() => {})
  const long = await assemblePDF(Array.from({ length: 30 }, () => ({ pdf: made, pages: [1, 2, 3, 4] })))
  const [id] = await upload(api, token, [new Uint8Array([...long, ...new TextEncoder().encode(`\n%${name}`)])])
  const game = randomUUID()
  await save(api, token, { games: [{ id: game, title: 'Power Plant Rush', added: ago(1), lastOpened: ago(30), books: [book(id!, 'Core rules')], deleted: false }] })
  return { href: `/games/${game}`, read }
}
/** The whole answer is there, over the rulebook. */
/** The page's script runs. */
const READY = `history.state?.game`
const WAITS = `document.querySelector('[data-turn=checking]')`
const DONE = `document.querySelector('[data-header] [data-close]') && !document.querySelector('[aria-busy=true]')`

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`)

class Reader {
  private asked = 0
  constructor(readonly c: Chrome, readonly s: Screen, private readonly book = 'azul') {}
  /** A new game, on a new tab, in the mode used last. */
  static async open(c: Chrome, s: Screen, book: string, mode: 'talk' | 'rules' = 'rules'): Promise<Reader> {
    c.cookies = [...c.cookies.filter((x) => x.name !== 'mode'), { name: 'mode', value: mode, url: web.base }]
    await c.tab(s, web.base + (await newGame(book)))
    await c.until(`document.querySelector('[data-mode=${mode}]') && ${READY}`)
    await sleep(300)
    return new Reader(c, s, book)
  }
  press = async (selector: string) => (this.s.touch ? this.c.tap(await this.c.middle(selector)) : this.c.eval(`document.querySelector(${JSON.stringify(selector)}).click()`))
  height = () => this.c.eval<string>(`document.querySelector('[data-sheet]').dataset.height`)
  sheetTop = async () => (await this.c.box('[data-sheet]')).y
  card = () => this.c.eval<number>(`[...document.querySelectorAll('[data-card]')].findIndex(c => c.ariaCurrent)`)
  has = (selector: string) => this.c.eval<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`)
  page = () => this.c.eval<{ left: number; top: number; width: number }>(`(() => { const b = document.querySelector('[data-content]').getBoundingClientRect(); return { left: b.x, top: b.y, width: b.width } })()`)
  /** Types the next question of the book's conversation and sends it. */
  async send(how = ''): Promise<void> {
    const turns = conversations[this.book]!
    await this.c.eval(`document.querySelector('textarea').focus()`)
    await this.c.type(turns[this.asked++ % turns.length]!.question + how)
    await this.press('[data-send]')
    await sleep(60)
  }
  async ask(): Promise<void> {
    await this.send()
    await this.c.until(DONE)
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
    near((outline.top + outline.bottom) / 2, (54 + bottom) / 2, 12, `${what}: middle of the quote`)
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
const ALL = Object.keys(SCREENS)
const shot = async (c: Chrome, name: string) => void (shots && writeFileSync(`${shots}/${name}.png`, await c.screenshot()))
const click = (c: Chrome, selector: string) => c.eval(`document.querySelector(${JSON.stringify(selector)}).click()`)
const fits = async (c: Chrome, what: string) => assert.ok(await c.eval('document.documentElement.scrollWidth <= innerWidth'), `${what} scrolls sideways`)
/** The bar stays on screen, above everything, while a long page scrolls under it. */
const barStays = async (c: Chrome, shotName: string) => {
  assert.deepEqual(await c.eval(`['.name, [data-back]', '.me'].map((x) => !!document.querySelector('.bar :is(' + x + ')')?.checkVisibility())`), [true, true], 'a way back and the account on every page')
  await c.eval(`document.querySelector('main').style.minHeight = '3000px'; scrollTo(0, 220)`)
  await sleep(150)
  await shot(c, shotName)
  const on = await c.eval<boolean[]>(`[20, innerWidth / 2, innerWidth - 30].map((x) => scrollY > 200 && !!document.elementFromPoint(x, 27)?.closest('.bar'))`)
  assert.deepEqual(on, [true, true, true], 'the bar is on top')
  await c.eval(`document.querySelector('main').style.minHeight = ''; scrollTo(0, 0)`)
}
const fill = async (c: Chrome, selector: string, text: string) => {
  await c.eval(`document.querySelector(${JSON.stringify(selector)}).focus()`)
  await c.type(text)
}
/** The form is always at hand, and "How it works" plays only what's on screen. */
const front = async (c: Chrome, s: Screen) => {
  const button = () => c.eval<boolean>(`document.querySelector('.front-bar .button').checkVisibility({ visibilityProperty: true })`)
  const playing = (n: number) => c.eval<boolean>(`!document.querySelectorAll('.scene')[${n}].classList.contains('waiting')`)
  await c.until(`document.querySelector('.scene:not(.waiting)') || innerWidth < 1180`)
  if (s.width >= 1180) {
    assert.equal(await c.eval('document.documentElement.scrollHeight <= innerHeight'), true, 'all on one screen')
    assert.deepEqual([await playing(0), await playing(1), await playing(2)], [true, true, true])
    return
  }
  assert.equal(await button(), false, 'no button while the form is there')
  assert.equal(await playing(2), false)
  await c.eval(`document.querySelectorAll('.scene')[2].scrollIntoView({ block: 'center', behavior: 'instant' })`)
  await c.until(`!document.querySelectorAll('.scene')[2].classList.contains('waiting')`)
  await sleep(4000)
  assert.equal(await button(), true, 'the way back to the form')
  await shot(c, `how-it-works-${s.name}`)
  await c.eval(`scrollTo({ top: 1e5, behavior: 'instant' })`)
  await sleep(200)
  await shot(c, `front-end-${s.name}`)
  await click(c, '.front-bar .button')
  await c.until(`document.activeElement?.id === 'email' && scrollY < 20`)
  await c.until(`!document.querySelector('.front-bar').classList.contains('away')`)
}
/** As the browser's own file picker does. */
const picked = mkdtempSync(path.join(tmpdir(), 'ackshually-picked-'))
process.once('exit', () => rmSync(picked, { recursive: true, force: true }))
const pickFiles = async (c: Chrome, files: string[], into = '[data-add] input[type=file]') => {
  const { result } = (await c.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(into)})` })) as { result: { objectId: string } }
  await c.send('DOM.setFileInputFiles', { files, objectId: result.objectId })
}
const says = (c: Chrome, text: string) => c.until(`document.body.innerText.includes(${JSON.stringify(text)})`)

const checks: Record<string, { screens: string[]; run: (c: Chrome, s: Screen) => Promise<void> }> = {
  signIn: {
    screens: ['iphone', 'small', 'desktop'],
    async run(chrome, s) {
      const who = `${s.name}@example.com`
      await chrome.tab(s, web.base)
      await fits(chrome, 'Sign in')
      await shot(chrome, `sign-in-${s.name}`)
      await front(chrome, s)
      const n = api.emails.length
      await fill(chrome, '#email', who)
      await click(chrome, 'form .button')
      await chrome.until(`document.querySelector('#code')`)
      await fits(chrome, 'The code')
      // The same page as the one before: its bar, and on a computer how it works.
      const has = (x: string) => chrome.eval<boolean>(`!!document.querySelector('${x}')?.checkVisibility()`)
      assert.deepEqual([await has('.front-bar img'), await has('.how'), await has('.front-bar .button')], s.width < 1180 ? [true, false, false] : [false, true, false])
      await shot(chrome, `code-${s.name}`)
      const code = /\d{6}/.exec((await api.email(who, n)).subject)![0]
      await sleep(300)
      // As autofill on the iPhone does: the whole code, and the field changes twice.
      if (s.touch) await chrome.eval(`(() => { const f = document.querySelector('#code'); for (let i = 0; i < 2; i++) { f.value = '${code}'; f.dispatchEvent(new Event('input', { bubbles: true })) } })()`)
      else await fill(chrome, '#code', code)
      await chrome.until(`location.pathname === '/'`)
      // Chess is there, with a place for their own.
      await says(chrome, 'Add Your First Game')
      await says(chrome, 'Try it on chess')
      await chrome.until(`[...document.images].every((i) => i.complete && i.naturalWidth)`)
      await fits(chrome, 'A new account')
      await sleep(200)
      await shot(chrome, `home-${s.name}`)
      // A tap asks, once: not again when the page is loaded again.
      // Each screen has a question of its own: they run at once, on one model.
      const which = ['iphone', 'small', 'desktop'].indexOf(s.name)
      const question = ['Can I castle out of check?', 'Is stalemate a win?', 'What is en passant?'][which]!
      const asked = () => model.asked.filter((a) => a.question.includes(question)).length
      if (s.name === 'small') await click(chrome, `a[href="${chess}?ask=${which}"]`)
      else {
        await click(chrome, `a[href="${chess}"]`)
        await chrome.until(`document.querySelectorAll('[data-to-try] button').length === 3 && ${READY}`)
        await fits(chrome, 'Chess')
        await sleep(300)
        await shot(chrome, `chess-${s.name}`)
        await click(chrome, `[data-to-try] li:nth-child(${which + 1}) button`)
      }
      await chrome.until(`document.querySelector('[data-voice]')`)
      assert.equal(await chrome.eval('location.search'), '')
      await sleep(600)
      // Opened again: the evening goes on with its answer.
      await chrome.go(web.base + chess)
      await chrome.until(`document.querySelector('[data-voice]') && document.querySelector('[data-asked]').textContent.includes(${JSON.stringify(question)})`)
      assert.equal(asked(), 1, 'asked once')
      await chrome.go(web.base)
      await chrome.until(`document.querySelectorAll('.to-try li').length === 2`)
      assert.ok(!(await chrome.eval<string>(`document.querySelector('.to-try').innerText`)).includes(question), 'already asked')
      // Deleted, it leaves the empty page.
      await chrome.go(web.base)
      await click(chrome, 'dialog [value=delete]')
      await says(chrome, 'No Games Yet')
      await sleep(200)
      await shot(chrome, `empty-${s.name}`)
      await click(chrome, '.empty [data-find-game]')
      await chrome.until(`document.querySelector('.find-game[open]')`)
    },
  },
  join: {
    screens: ['iphone', 'small', 'desktop'],
    async run(c, s) {
      const who = `ann-${s.name}@example.com`
      const { made, links } = (await api.call('POST', '/v1/invite-links', undefined, token)).body
      const { url } = links.find((l: { id: string }) => l.id === made)
      await c.tab(s, web.base + new URL(url).pathname)
      await says(c, 'You’re invited!')
      await fits(c, 'The invitation')
      await shot(c, `join-${s.name}`)
      const n = api.emails.length
      await fill(c, '#email', who)
      await click(c, 'form .button')
      await c.until(`document.querySelector('#code')`)
      const code = /\d{6}/.exec((await api.email(who, n)).subject)![0]
      await sleep(300)
      await fill(c, '#code', code)
      await c.until(`['/', '/welcome'].includes(location.pathname)`)
      await c.go(`${web.base}/welcome`)
      await says(c, who)
      await fits(c, 'Get the app')
      await shot(c, `welcome-${s.name}`)
    },
  },
  games: {
    screens: ALL,
    async run(c, s) {
      await c.tab(s, web.base)
      await says(c, 'Power Plant Rush')
      await c.until(`[...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).every((i) => i.complete && i.naturalWidth)`)
      await fits(c, 'My Games')
      await shot(c, `games-${s.name}`)
      await barStays(c, `games-scrolled-${s.name}`)
      await click(c, `[commandfor="edit-${RUSH}"]`)
      await c.until(`document.querySelector('dialog[open]')`)
      await shot(c, `games-edit-${s.name}`)
      await click(c, 'dialog[open] [command=close]')
      await c.until(`!document.querySelector('dialog[open]')`)
      await click(c, `a[href="/games/${RUSH}"]`)
      await c.until(`document.querySelector('[data-voice]') && [...document.images].every((i) => !i.checkVisibility() || (i.complete && i.naturalWidth))`)
      assert.match(await c.eval(`document.querySelector('[data-asked]').textContent`), /switched-off plants/, 'the last answer of the evening')
      await fits(c, 'The game')
      await shot(c, `game-${s.name}`)
      await click(c, 'a[href$="/questions"]')
      await says(c, 'Do switched-off plants')
      await fits(c, 'Past questions')
      await shot(c, `questions-${s.name}`)
      await barStays(c, `questions-scrolled-${s.name}`)
    },
  },
  gameSettings: {
    screens: ['small', 'iphone', 'landscape', 'desktop'],
    async run(c, s) {
      const game = await newGame('rush', [book(real[0]!, 'Règles en français', 'core', 'fr')])
      await c.tab(s, `${web.base}${game}`)
      await says(c, 'With Night Shift')
      await click(c, 'a[href$="/settings"][aria-label="Game Settings"]')
      await says(c, 'Playing with')
      await c.until(`[...document.images].every((i) => i.complete && i.naturalWidth)`)
      await fits(c, 'Game settings')
      await shot(c, `game-settings-${s.name}`)
      await barStays(c, `game-settings-scrolled-${s.name}`)
      await click(c, '[role=switch]')
      await c.until(`document.querySelector('[role=switch]').ariaChecked === 'false'`)
      await click(c, '.book-rows li:nth-child(2) button')
      await c.until(`document.querySelector('dialog[open]')`)
      await shot(c, `game-settings-book-${s.name}`)
      await click(c, 'dialog[open] [command=close]')
      await click(c, '[data-back]')
      await says(c, 'Base game only')
      await click(c, 'a[href$="/settings"][aria-label="Game Settings"]')
      await c.until(`document.querySelector('[name=language][value=fr]')`)
      await click(c, '[name=language][value=fr]')
      await c.until(`document.querySelector('[name=language][value=fr]')?.ariaPressed === 'true'`)
      // The French rulebook is what's open now.
      await click(c, '[data-back]')
      await c.until(`document.querySelector('[data-switch]') && ${READY}`)
      await click(c, '[data-switch]')
      await c.until(`document.querySelector('[data-page="1"] img')?.src.includes('${real[0]}')`)
    },
  },
  finding: {
    screens: ['iphone', 'small', 'landscape', 'tablet', 'desktop'],
    async run(c, s) {
      const phone = s.width <= 640
      const shown = (selector: string) => c.eval<boolean>(`!!document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`)
      const look = async (name: string) => {
        await c.until(`[...document.querySelectorAll('.find-game img')].every((i) => !i.checkVisibility() || (i.complete && i.naturalWidth))`)
        await fits(c, name)
        assert.ok(await c.eval(`document.querySelector('.find-game .review').scrollWidth <= document.querySelector('.find-game .review').clientWidth`), `${name} scrolls sideways`)
        await shot(c, `${name}-${s.name}`)
      }
      // An account each, as the server keeps a person's last searches only.
      const who = `find-${s.name}@example.com`
      await api.call('POST', '/v1/admin/users', { email: who }, token)
      c.cookies = [...(await new Visitor(() => web.base).signIn(api, who)).cookies].map(([name, value]) => ({ name, value, url: web.base }))
      await c.tab(s, web.base)
      await says(c, 'Chess')
      await click(c, '.heading [data-find-game]')
      await c.until(`document.querySelector('.find-game[open]')`)
      assert.ok(await c.eval(`document.activeElement === document.querySelector('.find-game input')`), 'ready to type')
      if (phone) assert.equal(await c.eval(`document.querySelector('.find-game').getBoundingClientRect().width`), s.width, 'the whole screen')
      await look('finding')
      const type = async (name: string) => {
        await c.eval(`(() => { const i = document.querySelector('.find-game input'); i.value = ''; i.focus() })()`)
        await c.type(name)
        await click(c, '.find-game form .button')
      }
      await type('zzz')
      await says(c, 'No rulebook found')
      await look('finding-nothing')
      await type('broken')
      await says(c, 'The search failed')
      await type(`lanterns ${s.name}`)
      await c.until(`document.querySelectorAll('.found').length === 3 && !document.querySelector('.find-game .hint').textContent`)
      assert.equal(await shown('.page-one'), !phone)
      await look('finding-results')
      await click(c, '.find-game li:nth-child(2) .found')
      await sleep(150)
      assert.deepEqual([await shown('.page-one'), await shown('.find-game .list')], [true, !phone])
      await look('finding-page')
      if (phone) {
        await click(c, '.find-game .results')
        await sleep(100)
        assert.ok(await shown('.find-game .list'), 'back to the results')
        await click(c, '.find-game li:nth-child(2) .found')
        await sleep(100)
      }
      await click(c, '[data-add-found]')
      await c.until(`location.pathname.startsWith('/games/') && document.querySelector('h1')`)
      assert.equal(await c.eval(`document.querySelector('h1').textContent`), `Lanterns ${s.name}`)
      await click(c, 'a[href$="/settings"][aria-label="Game Settings"]')
      await says(c, 'Harbour Lights')
      // From a game's settings: its name is there, and Cancel leaves everything as it was.
      await c.until('document.readyState === "complete"')
      await sleep(500) // Its script has to be running, as in `go`.
      await click(c, '.book-rows [data-find-game]')
      await c.until(`document.querySelector('.find-game[open]')`)
      assert.equal(await c.eval(`document.querySelector('.find-game input').value`), `Lanterns ${s.name}`)
      await c.key('Escape')
      await c.until(`!document.querySelector('.find-game[open]')`)
      c.errors.length = 0 // The browser reports the search that failed.
    },
  },
  adding: {
    screens: ['iphone', 'small', 'tablet', 'desktop'],
    async run(c, s) {
      const names = ['rush-solar', 'garden', 'garden-night', 'rush-score']
      const files = names.map((n, i) => path.join(picked, `${s.name}-${i}`, `${n}.pdf`))
      files.forEach((f, i) => (mkdirSync(path.dirname(f), { recursive: true }), writeFileSync(f, new Uint8Array([...made, ...Buffer.from(`\n% ${s.name} ${i}\n`)]))))
      await c.tab(s, web.base)
      await says(c, 'Power Plant Rush')
      await pickFiles(c, files)
      await c.until(`document.querySelector('.add-books[open]')`)
      await shot(c, `adding-sending-${s.name}`)
      await c.until(`document.querySelectorAll('.new-books details').length === 4 && !document.querySelector('[data-save]').disabled`)
      await c.until(`[...document.querySelectorAll('.new-books img')].every((i) => i.complete && i.naturalWidth)`)
      await fits(c, 'The review')
      assert.ok(await c.eval(`document.querySelector('.review').scrollWidth <= document.querySelector('.review').clientWidth`), 'the review scrolls sideways')
      const groups = () => c.eval<string[]>(`[...document.querySelectorAll('.review section')].map((g) => (g.querySelector('.game-name')?.value ?? g.querySelector('h3').textContent) + ': ' + [...g.querySelectorAll('strong')].map((b) => b.textContent).join(', '))`)
      assert.deepEqual(await groups(), ['Power Plant Rush: solar', 'Garden Party: garden, garden-night', 'Not added: score'])
      await shot(c, `adding-${s.name}`)
      // The night book is a game of its own after all.
      await click(c, '.review section:nth-of-type(2) li:last-child summary')
      await sleep(250)
      await shot(c, `adding-edit-${s.name}`)
      await c.eval(`(() => { const s = document.querySelector('.review section:nth-of-type(2) li:last-child [data-game]'); s.value = 'new'; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await c.until(`document.querySelectorAll('.review section').length === 4`)
      assert.deepEqual((await groups()).slice(0, 3), ['Power Plant Rush: solar', 'Garden Party: garden', 'garden-night: garden-night'])
      // And the garden is left out, so what's added is one new game and a book.
      await c.eval(`(() => { const s = document.querySelector('.review section:nth-of-type(2) [data-game]'); s.value = 'out'; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await c.until(`document.querySelectorAll('.review section').length === 3`)
      await fill(c, '.game-name', ` ${s.name}`)
      await click(c, '[data-save]')
      await c.until(`!document.querySelector('.add-books[open]') && document.querySelector('.games')`)
      await says(c, `garden-night ${s.name}`)
    },
  },
  dropping: {
    screens: ['desktop'],
    async run(c, s) {
      await c.tab(s, `${web.base}/games/${RUSH}/settings`)
      await says(c, 'Night Shift')
      const drag = (type: string) =>
        c.eval(`(() => { const d = window.__drag ??= (() => { const d = new DataTransfer(); d.items.add(new File([new Uint8Array(${JSON.stringify([...made.slice(0, 2000)])})], 'broken.pdf', { type: 'application/pdf' })); d.items.add(new File(['x'], 'notes.txt', { type: 'text/plain' })); return d })(); document.body.dispatchEvent(new DragEvent('${type}', { bubbles: true, cancelable: true, dataTransfer: d })) })()`)
      await drag('dragenter')
      await c.until(`document.querySelector('.drop-here')`)
      await shot(c, 'dropping')
      await drag('drop')
      await c.until(`!document.querySelector('.drop-here') && document.querySelectorAll('.arriving .error').length === 2`)
      await shot(c, 'dropping-failed')
      assert.equal(await c.eval(`document.querySelector('[data-save]').disabled`), true)
      await c.key('Escape')
      await c.until(`!document.querySelector('.add-books[open]')`)
      c.errors.length = 0 // The browser reports the refused PDF.
    },
  },
  settings: {
    screens: ['iphone', 'desktop'],
    async run(c, s) {
      await c.tab(s, `${web.base}/settings`)
      await says(c, OWNER)
      await fits(c, 'Settings')
      await shot(c, `settings-${s.name}`)
      await barStays(c, `settings-scrolled-${s.name}`)
      await click(c, 'a[href="/how-it-works"]')
      await says(c, 'Name your game')
      await fits(c, 'How it works')
      await sleep(3500)
      await shot(c, `how-alone-${s.name}`)
      await barStays(c, `how-alone-scrolled-${s.name}`)
      await click(c, '.bar .me')
      await c.until(`document.querySelector('[action="/settings/invites"]')`)
      await click(c, '[action="/settings/invites"] button')
      await c.until(`document.querySelector('.invites .made')`)
      await fits(c, 'Settings with a link')
      await shot(c, `settings-invite-${s.name}`)
      const url = await c.eval<string>(`document.querySelector('.made [data-url]').dataset.url`)
      await c.eval(`(() => { window.__sent = []; navigator.share = async (d) => void __sent.push(d.url); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => void __sent.push(t) } }) })()`)
      await c.until(`(document.querySelector('.made [data-url]').click(), __sent.length > 0)`)
      assert.equal(await c.eval(`__sent[0]`), url)
      await click(c, '.made form button')
      await c.until(`!document.querySelector('.invites .made')`)
      await click(c, '.invite-group button')
      await c.until(`document.querySelector('.invites .made small')?.textContent.startsWith('0 of 10 joined')`)
      await fits(c, 'Settings with a group link')
      await shot(c, `settings-group-${s.name}`)
      await click(c, '.made form button')
      await c.until(`!document.querySelector('.invites .made')`)
      const canvas = () => c.eval<string>(`getComputedStyle(document.body).backgroundColor`)
      const dark = await canvas()
      await click(c, '[name=look][value=light]')
      await c.until(`document.documentElement.dataset.theme === 'light'`)
      assert.notEqual(await canvas(), dark)
      await click(c, '[commandfor=delete-account]')
      await c.until(`document.querySelector('dialog[open]')`)
      await shot(c, `settings-delete-${s.name}`)
      await click(c, '[command=close]')
      await click(c, '[name=look][value=system]')
      await c.until(`!document.documentElement.dataset.theme`)
    },
  },
  admin: {
    screens: ['small', 'iphone', 'desktop'],
    async run(c, s) {
      await c.tab(s, `${web.base}/admin`)
      await says(c, 'Most asked games')
      await fits(c, 'Admin')
      await shot(c, `admin-${s.name}`)
      const tall = await c.eval<number>(`Math.max(...[...document.querySelectorAll('.per-day b')].map((b) => b.getBoundingClientRect().height))`)
      assert.ok(tall > 30, `the tallest day is drawn: ${tall}`)
      await c.eval(`document.querySelector('#review').scrollIntoView()`)
      await sleep(200)
      await shot(c, `admin-review-${s.name}`)
      await c.eval(`document.querySelector('#spend').scrollIntoView()`)
      await sleep(200)
      await shot(c, `admin-spend-${s.name}`)
      await click(c, '#spend .columns section:first-child li:nth-child(3) a')
      await c.until(`document.querySelector('.pick.chosen')`)
      await fits(c, 'Admin, one use')
      await sleep(300)
      await shot(c, `admin-spend-use-${s.name}`)
      await c.eval(`document.querySelector('#spend .columns').scrollIntoView()`)
      await sleep(200)
      await shot(c, `admin-spend-lists-${s.name}`)
      await c.eval(`document.querySelector('#people').scrollIntoView()`)
      await sleep(200)
      await shot(c, `admin-people-${s.name}`)
      await click(c, '[commandfor^=person-]')
      await c.until(`document.querySelector('dialog[open]')`)
      await shot(c, `admin-edit-${s.name}`)
    },
  },
  past: {
    screens: ['iphone', 'desktop'],
    async run(c, s) {
      await c.tab(s, `${web.base}/games/${RUSH}/questions`)
      await click(c, `a[href$="${good.id}"]`)
      await c.until(`${DONE} && ${READY}`)
      const r = new Reader(c, s)
      await sleep(900)
      await r.quoteCentred('a saved answer')
      await shot(c, `past-rule-${s.name}`)
    },
  },
  photo: {
    screens: ['small', 'iphone', 'landscape', 'desktop'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'rush')
      await shot(c, `photo-0-${s.name}`)
      const field = '[data-ask-bar] input[type=file]'
      const text = path.join(picked, `${s.name}.jpg`)
      writeFileSync(text, 'not a picture')
      await pickFiles(c, [text], field)
      await says(c, 'Couldn’t read this photo')
      // Wide, and bigger than what is sent.
      const table = process.env.TABLE_PHOTO ?? path.join(picked, `table-${s.name}.png`)
      if (!process.env.TABLE_PHOTO) {
        const png = await c.eval<string>(`(() => { const p = document.createElement('canvas'); p.width = 2400; p.height = 1600; const d = p.getContext('2d'); d.fillStyle = '#7a5230'; d.fillRect(0, 0, 2400, 1600); d.fillStyle = '#cfe0bd'; d.fillRect(300, 250, 1800, 1100); ['#e5534b', '#3b82f6', '#f2c744'].forEach((x, i) => { d.fillStyle = x; d.beginPath(); d.arc(700 + i * 500, 650 + i * 150, 130, 0, 7); d.fill() }); return p.toDataURL('image/png').split(',')[1] })()`)
        writeFileSync(table, Buffer.from(png, 'base64'))
      }
      await pickFiles(c, [table], field)
      await c.until(`document.querySelector('[data-added-photos] img')?.naturalWidth`)
      assert.equal(await c.eval(`document.querySelector('[data-added-photos] img').naturalWidth`), 2324)
      await click(c, '[data-added-photos] button')
      await c.until(`!document.querySelector('[data-added-photos]')`)
      await pickFiles(c, [table], field)
      await c.until(`document.querySelector('[data-added-photos] img')?.naturalWidth`)
      await c.eval(`document.querySelector('textarea').focus()`)
      await c.type(PLANTS.question)
      await sleep(300)
      const other = path.join(picked, `cards-${s.name}.png`)
      const cards = await c.eval<string>(`(() => { const p = document.createElement('canvas'); p.width = 900; p.height = 1200; const d = p.getContext('2d'); d.fillStyle = '#5d4632'; d.fillRect(0, 0, 900, 1200); for (const [x, y, r] of [[120, 260, '#d98b4a'], [460, 330, '#5b8fc9']]) { d.fillStyle = '#f6efe0'; d.fillRect(x, y, 330, 500); d.fillStyle = r; d.fillRect(x + 30, y + 30, 270, 190) } return p.toDataURL('image/png').split(',')[1] })()`)
      writeFileSync(other, Buffer.from(cards, 'base64'))
      // The same one again changes nothing.
      await pickFiles(c, [other, table], field)
      await c.until(`document.querySelectorAll('[data-added-photos] img').length === 2 && [...document.querySelectorAll('[data-added-photos] img')].every((i) => i.naturalWidth)`)
      await sleep(200)
      await shot(c, `photo-1-${s.name}`)
      await r.press('[data-send]')
      // Stopped before its answer: the question comes back with its photo.
      await c.until(WAITS)
      await r.settled()
      await r.press('[data-header] [data-stop]')
      await c.until(`document.querySelector('[data-added-photos] img') && document.querySelector('textarea').value`)
      await r.press('[data-send]')
      await c.until(`${WAITS} && document.querySelector('[data-foot] [data-photo] img')?.naturalWidth`)
      await shot(c, `photo-asked-${s.name}`)
      await c.until(`${DONE} && document.querySelector('[data-foot] [data-photo] img')?.naturalWidth`)
      await sleep(700)
      assert.ok(!(await r.has('[data-added-photos]')))
      assert.equal(await c.eval(`document.querySelector('[data-foot] [data-photo] small').textContent`), '2')
      await r.quoteCentred('with a photo')
      await shot(c, `photo-2-${s.name}`)
      // From the server now, after a reload.
      await c.reload()
      await c.until(`document.querySelector('[data-foot] [data-photo] img')?.naturalWidth`)
      await sleep(500)
      await click(c, '[data-foot] [data-photo]')
      await c.until(`document.querySelector('[data-photo-dialog]').open`)
      await sleep(300)
      await shot(c, `photo-3-${s.name}`)
      const whole = await c.box('[data-photo-dialog] img')
      assert.ok(whole.w <= s.width && whole.h <= s.height && whole.w > 150 && whole.h > 150, 'the whole photo')
      await click(c, '[data-photo-dialog] button')
      assert.equal(await r.height(), 'medium')
    },
  },
  lost: {
    screens: ['iphone'],
    async run(c, s) {
      // The connection goes in the middle of an answer: the server finishes it, and it shows.
      const r = await Reader.open(c, s, 'azul')
      await r.send(' (slowly)')
      await c.until(`document.querySelector('[data-card]:not([data-loading])')`)
      await c.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
      await sleep(400)
      await c.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
      await c.until(`${DONE} && document.querySelectorAll('[data-card]').length === 3`)
      c.errors.length = 0 // The lost connection itself.
    },
  },
  look: {
    screens: ALL,
    async run(c, s) {
      const r = await Reader.open(c, s, 'powergrid')
      await shot(c, `nothing-asked-${s.name}`)
      await r.send(' (slowly)')
      await c.until(WAITS)
      await sleep(500)
      await shot(c, `checking-${s.name}`)
      await c.until(`document.querySelector('[data-card]:not([data-loading])')`)
      await sleep(300)
      await shot(c, `arriving-${s.name}`)
      await c.until(DONE)
      await sleep(1500)
      await shot(c, `answer-${s.name}`)
      if (s.width < s.height) {
        await r.press('[data-header] [data-close]')
        await sleep(600)
        await shot(c, `book-${s.name}`)
        assert.ok(await r.has('[data-reopen]'))
      }
      if (s.name !== 'iphone') return
      await r.press('[data-reopen]')
      await sleep(600)
      await r.press('[data-handle]')
      await sleep(700)
      await shot(c, 'answer-full')
      await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
      await r.press('[data-handle]')
      await sleep(700)
      await shot(c, 'answer-dark')
    },
  },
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
    screens: ['small', 'iphone', 'tablet'],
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
      const r = await Reader.open(c, s, 'azul')
      await r.send(' (slowly)')
      await c.until(WAITS)
      await sleep(450)
      const parts = ['[data-sheet]', '[data-header]', '[data-verdict]', '[data-proof]', '[data-shelf]', '[data-card]', '[data-dock]']
      const moved = await r.stillness(parts, () => c.until(`document.querySelectorAll('[data-card]').length === 4 && document.querySelector('[data-loading]')`))
      for (const part of parts) near(moved[part]!, 0, 0.5, `${part} while the answer arrives`)
      await c.until(DONE)
      await sleep(400) // It settles once, when it's done.
      await r.settled()
      // The next question, from here: the same sheet waits at the same height, and nothing moves until the answer is written.
      const page = await r.page()
      const sheetTop = await r.sheetTop()
      await r.send(' (slowly)')
      await c.until(WAITS)
      await sleep(350)
      near(await r.sheetTop(), sheetTop, 0.5, 'the sheet, when the next question is asked')
      near((await r.page()).top, page.top, 0.5, 'the page, when the next question is asked')
      const still = await r.stillness(['[data-page="3"]', '[data-sheet]', '[data-header]', '[data-dock]', '[data-switch]'], async () => {
        assert.match(await c.eval(`document.querySelector('[data-question]').textContent`), /slowly/, 'their question')
        assert.ok(!(await r.has('[data-spotlight]')), 'the line of the answer before')
        await shot(c, `again-${s.name}`)
        await c.until(`!${WAITS}`)
      })
      for (const [part, moved] of Object.entries(still)) near(moved, 0, 0.5, `${part} while the next answer arrives`)
      await c.until(DONE)
      await sleep(600)
      await r.quoteCentred('the next rule')
      // Stop before the first word gives the question back; later, it keeps the steps that arrived.
      await r.send(' (slowly)')
      await c.until(WAITS)
      await sleep(200)
      await r.press('[data-header] [data-stop]')
      await sleep(300)
      assert.ok((await c.eval<string>(`document.querySelector('textarea').value`)).length > 10, 'the question is back in the bar')
      assert.ok(await r.has('[data-spotlight]'), 'and the answer before is back')
      await r.press('[data-send]')
      await c.until(WAITS)
      await c.until(`document.querySelectorAll('[data-card]:not([data-loading]), [data-list] button').length >= 1`)
      await r.press('[data-header] [data-stop]')
      await sleep(1500)
      const kept = await c.eval<number>(`document.querySelectorAll('[data-card]').length`)
      assert.ok(kept >= 1 && !(await r.has('[data-loading]')), 'the steps that arrived')
      assert.ok(await r.has('[data-header] [data-close]'))
    },
  },
  keyboard: {
    screens: PHONES,
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      // Headless Chrome has no keyboard on screen: the visual viewport says there is one, as Android and iPhone do.
      const keyboard = (h: number) => c.eval(`(() => { const v = visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - ${h} }); v.dispatchEvent(new Event('resize')) })()`)
      const type = async (text: string) => {
        const moved = await r.stillness(['[data-content]'], async () => {
          await r.press('textarea')
          await keyboard(280)
          await sleep(450)
          assert.equal(await c.eval(`document.activeElement.tagName`), 'TEXTAREA')
          const field = await c.box('[data-ask-bar]')
          const top = s.height - 280
          assert.ok(field.y + field.h <= top && top - field.y - field.h < 24, `the field sits on the keyboard (${field.y + field.h} of ${top})`)
          await c.type(text)
          await sleep(100)
          if (await r.has('[data-verdict]')) assert.ok((await c.box('[data-verdict]')).y >= 40, 'what it says stays on screen')
          await shot(c, `keyboard-${s.name}`)
        })
        near(moved['[data-content]']!, 0, 0.5, 'the rulebook while typing')
        await c.key('Enter')
        await keyboard(0)
      }
      await type('Is a finished column worth points?')
      await sleep(60)
      await c.until(DONE)
      assert.match(await c.eval(`document.querySelector('[data-verdict]').textContent`), /7 points/)
      await sleep(500)
      await type('What if my floor line is full already?')
      await sleep(60)
      await c.until(DONE)
      assert.match(await c.eval(`document.querySelector('[data-sheet]').textContent`), /floor line/)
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
        return (p.top - 54) / p.width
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
      // From My Games, as a reader comes.
      const enter = async (book: string) => {
        const game = await newGame(book)
        await c.go(web.base)
        await c.eval(`document.querySelector('a[href="${game}"]').click()`)
        await c.until(`document.querySelector('[data-viewer]') && ${READY}`)
        await sleep(500)
        return new Reader(c, s, book)
      }
      const left = `document.querySelector('.games')`
      await c.tab(s, web.base)
      // Talk the first time; the button goes to the rules, and the game remembers it.
      let r = await enter('powergrid')
      assert.ok(await r.has('[data-mode=talk] [data-stage]'))
      await r.press('[data-switch]')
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
        await r.press('[data-handle]')
        await sleep(600)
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
      await c.until(left)
      // The arrow leaves the game from both modes, and never goes from one to the other.
      r = await enter('azul')
      assert.ok(await r.has('[data-mode=rules] [data-page]'), 'the mode used last')
      await r.ask()
      await r.press('[data-back]')
      await c.until(left)
      r = await enter('azul')
      await r.press('[data-switch]')
      await c.until(`document.querySelector('[data-mode=talk]')`)
      await r.press('[data-back]')
      await c.until(left)
      r = await enter('azul')
      assert.ok(await r.has('[data-mode=talk]'), 'the mode used last')
      await r.press('[data-switch]')
      // Reloading in the middle of an answer still ends with the answer.
      await r.send(' (slowly)')
      await c.until(WAITS)
      await sleep(300)
      await c.reload()
      assert.ok(await r.has('[data-turn=checking]'), 'still at it')
      await c.until(`${DONE} && document.querySelectorAll('[data-card]').length === 3`)
      // And so does leaving the game, and coming back to it.
      await c.go(web.base)
      await c.back()
      await c.until(`document.querySelector('[data-verdict]')?.textContent.length > 5`)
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
  // Chrome's own microphone beeps; what it "said" is scripted.
  talking: {
    screens: ALL,
    async run(c, s) {
      google.hears = PLANTS.question
      // One account plays every screen: a new minute for each, so they don't share its limit.
      api.clock += 60_000
      const state = (x: string) => c.until(`document.querySelector('[data-stage]')?.dataset.state === '${x}'`)
      const look = async (name: string) => {
        await sleep(250)
        await shot(c, `talk-${name}-${s.name}`)
        const out = await c.eval<string[]>(`[...document.querySelectorAll(':is([data-stage], [data-dock], .bar) :is(button, a, p, h1, img)')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) }).map((e) => e.outerHTML.slice(0, 80))`)
        assert.deepEqual(out, [], `${name}: all on screen`)
        const meeple = await c.box('[data-stage] > [data-meeple]')
        assert.ok(Math.min(meeple.w, meeple.h) > 60, `${name}: the meeple is there (${meeple.w} × ${meeple.h})`)
      }
      const down = async () => (s.touch ? c.touch('touchStart', [await c.middle('[data-mic]')]) : c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }))
      const up = () => (s.touch ? c.touch('touchEnd', []) : c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }))
      const r = await Reader.open(c, s, 'rush', 'talk')
      await state('ready')
      assert.ok(!(await r.has('textarea')), 'only the microphone and the camera')
      await look('ready')
      await down()
      await state('listening')
      await sleep(600)
      await says(c, 'Let go to ask')
      await look('listening')
      assert.ok((await c.eval<string>(`document.querySelector('[data-ring]').style.getPropertyValue('--level')`)) !== '')
      await up()
      await state('checking')
      await says(c, PLANTS.question)
      await look('checking')
      await state('speaking')
      await look('speaking')
      await state('answered')
      await look('answered')
      assert.ok(google.heard.at(-1)!.bytes > 1000, 'the recording arrived')
      assert.ok(google.said.includes(`Right. ${PLANTS.verdict}`))
      // The book: the voice stops, and that answer is there in full, on its line.
      await r.press('[data-switch]')
      await c.until(DONE)
      await sleep(900)
      await r.quoteCentred('the answer just heard')
      assert.ok(!(await r.has('[data-mic]')), 'no microphone over the rules')
      await shot(c, `talk-rules-${s.name}`)
      await r.press('[data-switch]')
      await state('answered')
      // A tap starts too; another one asks. To the rules before it has answered: the answer comes there, unsaid.
      const n = google.heard.length
      if (s.touch) await c.tap(await c.middle('[data-mic]'))
      else await down(), await up()
      await state('tapped')
      await says(c, 'Tap to ask')
      await sleep(500)
      await look('tapped')
      await down()
      await sleep(50)
      await up()
      await state('checking')
      await r.press('[data-switch]')
      await c.until(WAITS)
      await c.until(DONE)
      assert.ok(google.heard.length > n)
      await r.press('[data-switch]')
      await state('answered')
      // In French, and the browser asks for the microphone: the longest words.
      await c.send('Network.setExtraHTTPHeaders', { headers: { 'accept-language': 'fr' } })
      const { identifier } = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.permissions.query = async () => ({ state: 'prompt' })` })
      await c.go(web.base + (await newGame('rush')))
      await state('ready')
      await look('ready-fr')
      await c.eval(`navigator.mediaDevices.getUserMedia = () => new Promise((_, no) => (window.__no = () => no(new DOMException('no', 'NotAllowedError'))))`)
      await down()
      await says(c, 'Dis oui au micro')
      await look('first-time-fr')
      await c.eval('__no()')
      await state('failed')
      await up()
      await look('blocked-fr')
      await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
      await r.press('[data-switch]')
      await c.eval(`document.querySelector('textarea').focus()`)
      await c.type(PLANTS.question)
      await r.press('[data-send]')
      await sleep(60)
      await c.until(DONE)
      await sleep(900)
      await shot(c, `rule-fr-${s.name}`)
      await r.press('[data-switch]')
      await state('answered')
      await look('answered-fr')
      for (const page of ['questions', 'settings']) {
        await click(c, `a[href$="/${page}"].tool`)
        await c.until(`location.pathname.endsWith('/${page}') && document.readyState === 'complete'`)
        await fits(c, page)
        await sleep(300)
        await shot(c, `${page}-fr-${s.name}`)
        await c.back()
        await c.until(`document.querySelector('a[href$="/settings"].tool')`)
      }
    },
  },
  /** A book is read before its first question: the bar waits, the meeple says how long, and it all opens by itself. */
  reading: {
    screens: ['iphone', 'small', 'landscape', 'desktop'],
    async run(c, s) {
      const { href, read } = await unreadGame(s.name)
      await c.tab(s, web.base + href)
      await c.until(`document.querySelector('[data-stage][data-state=reading] [data-book]')`)
      const says = () => c.eval<string>(`document.querySelector('[data-short]').textContent`)
      assert.match(await says(), /^\d+ pages! Let me read it first\.$/)
      assert.deepEqual(await c.eval(`[...document.querySelectorAll('[data-talk-bar] button')].map(x => x.disabled)`), [true, true])
      const turned = () => c.eval<string>(`getComputedStyle(document.querySelector('[data-leaf]')).transform`)
      const seen = new Set<string>()
      for (let i = 0; i < 8; i++) {
        seen.add(await turned())
        await shot(c, `reading-${s.name}-${i}`)
        await sleep(110)
      }
      assert.ok(seen.size > 3, 'the pages turn')
      const first = await says()
      await c.until(`document.querySelector('[data-short]').textContent !== ${JSON.stringify(first)}`)
      await shot(c, `reading-${s.name}-aside`)
      // The rulebook can be read meanwhile.
      await c.eval(`document.querySelector('[data-switch]').click()`)
      await c.until(`document.querySelector('[data-mode=rules] [data-page]')`)
      assert.deepEqual(await c.eval(`[...document.querySelectorAll('[data-ask-bar] :is(textarea, button)')].map(x => x.disabled)`), [true, true, true])
      // The meeple says the same there: on the bar, or in the sheet beside the rulebook.
      const small = (await c.eval<boolean>(`!!document.querySelector('[data-reading-note]')`)) ? '[data-reading-note] [data-line]' : '[data-sheet] [data-verdict]'
      const line = () => c.eval<string>(`document.querySelector('${small}').textContent`)
      assert.equal(await c.eval(`[...document.querySelectorAll('[data-book]')].filter(x => x.checkVisibility()).length`), 1, 'one meeple reads')
      const before = await line()
      assert.ok(before)
      await sleep(300)
      await shot(c, `reading-${s.name}-rules`)
      const top = (await c.box('[data-ask-bar]')).y
      await c.until(`document.querySelector('${small}').textContent !== ${JSON.stringify(before)}`)
      near((await c.box('[data-ask-bar]')).y, top, 0.5, 'the bar stays where it is')
      await shot(c, `reading-${s.name}-rules-aside`)
      read()
      await c.until(`!document.querySelector('[data-ask-bar] textarea').disabled`)
      assert.equal(await c.eval(`!!document.querySelector('[data-reading-note]')`), false)
      await c.eval(`document.querySelector('[data-switch]').click()`)
      await c.until(`document.querySelector('[data-stage][data-state=ready]')`)
      assert.equal(await says(), 'Done! What are we arguing about?')
      assert.equal(await c.eval(`document.querySelectorAll('[data-talk-bar] :disabled').length`), 0)
      await shot(c, `reading-${s.name}-done`)
    },
  },
  calm: {
    screens: ['iphone'],
    async run(c, s) {
      const r = await Reader.open(c, s, 'azul')
      await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await r.send(' (slowly)')
      await c.until(WAITS)
      assert.equal(await c.eval(`document.querySelector('[data-meeple]').getAnimations({ subtree: true }).length`), 0, 'the meeple stays still')
      await c.until(DONE)
      await sleep(300)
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
  wanted.length && !wanted.includes(name) ? [] : screens.map((screen) => ({ name: `${name} ${screen}`, screen: SCREENS[screen]!, run, out: name === 'signIn' || name === 'join' })),
)
let failed = 0

const worker = async () => {
  const c = await Chrome.open()
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      c.cookies = job.out ? [] : signedIn
      await job.run(c, job.screen)
      assert.deepEqual(c.errors, [], 'console')
      console.log(`✔ ${job.name}`)
    } catch (e) {
      failed++
      console.log(`✖ ${job.name}: ${e instanceof Error ? e.message : String(e)}\n${c.errors.join('\n')}`)
      await shot(c, `failed-${job.name.replace(' ', '-')}`).catch(() => {})
    }
  }
  c.close()
}
// More at once keeps this Mac too busy for flicks to be flicks.
await Promise.all(Array.from({ length: Math.min(jobs.length, Number(process.env.WORKERS ?? 5)) }, worker))
await web.stop()
await api.stop()
model.stop()
google.stop()
search.stop()
await postgres!.stop()
await sleep(300)
process.exit(failed ? 1 : 0)
