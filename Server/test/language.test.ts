import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { BookDisk } from '../src/bookDisk.ts'
import { loadConfig, type Config } from '../src/config.ts'
import { bookLanguage, detectLanguage, languageCode, languageName, textLanguage } from '../src/language.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'
import { textPDF } from './support/pdf.ts'

// A rulebook's language (#102): detected once per book from its text, returned by every route that describes a
// book, kept on disk, and found lazily for a book kept from before. The texts are written for these tests (no
// rulebook's words).

const en =
  'Each player takes a turn in clockwise order. On your turn, you may move one of your pieces to an adjacent clearing, ' +
  'then you must draw a card from the deck. If the deck is empty, shuffle the discard pile and draw from it. The player ' +
  'with the most points at the end of the game wins, and ties are broken by the number of cards they have in hand.'
const fr =
  'Chaque joueur joue son tour dans le sens des aiguilles d’une montre. Pendant votre tour, vous pouvez déplacer une de ' +
  'vos pièces vers une clairière adjacente, puis vous devez piocher une carte. Si la pioche est vide, mélangez la défausse ' +
  'et piochez dans celle-ci. Le joueur qui a le plus de points à la fin de la partie gagne, et les égalités sont ' +
  'départagées par le nombre de cartes dans sa main.'
const de =
  'Jeder Spieler ist im Uhrzeigersinn am Zug. In deinem Zug darfst du eine deiner Figuren auf eine angrenzende Lichtung ' +
  'ziehen, dann musst du eine Karte vom Stapel nehmen. Wenn der Stapel leer ist, mische den Ablagestapel und ziehe von ' +
  'ihm. Der Spieler mit den meisten Punkten am Ende des Spiels gewinnt, und bei Gleichstand entscheidet die Zahl der ' +
  'Karten auf der Hand.'
const es =
  'Cada jugador juega su turno en el sentido de las agujas del reloj. En tu turno, puedes mover una de tus piezas a un ' +
  'claro adyacente, y después debes robar una carta del mazo. Si el mazo está vacío, baraja los descartes y roba de ' +
  'ellos. El jugador con más puntos al final de la partida gana.'

describe('language detection', () => {
  it('tells English, French, German and Spanish apart on one page', () => {
    assert.equal(textLanguage(en), 'en')
    assert.equal(textLanguage(fr), 'fr')
    assert.equal(textLanguage(de), 'de')
    assert.equal(textLanguage(es), 'es')
  })

  it("names a book by most of its pages; a cover, credits or an English glossary don't change it", () => {
    assert.equal(detectLanguage(['ROOT', fr, fr, fr, fr, en, 'Credits: Jane Doe']), 'fr')
    assert.equal(detectLanguage([de, de, de]), 'de')
  })

  it('marks a book with one section per language "multi"', () => {
    assert.equal(detectLanguage([en, en, en, fr, fr, fr, de, de]), 'multi')
  })

  it('is unknown without enough text (a scan before OCR, an image-only book)', () => {
    assert.equal(detectLanguage([]), null)
    assert.equal(detectLanguage(['', '', '']), null)
    assert.equal(detectLanguage(['Root', 'A Game of Woodland Might and Right']), null)
  })

  it('judges a short book on all its text when no page is long enough alone', () => {
    const half = (s: string) => s.slice(0, s.length / 2)
    assert.equal(detectLanguage([half(fr), fr.slice(fr.length / 2)]), 'fr')
  })

  it('reads language codes and names', () => {
    assert.equal(languageCode('fr-FR'), 'fr')
    assert.equal(languageCode('DE'), 'de')
    assert.equal(languageCode('french'), null)
    assert.equal(languageCode(3), null)
    assert.equal(bookLanguage('Multi'), 'multi')
    assert.equal(bookLanguage('en_GB'), 'en')
    assert.equal(languageName('fr'), 'French')
    assert.equal(languageName('de'), 'German')
  })
})

const TOKEN = 'ack_test-token'

describe('book language on the routes', () => {
  let app: Server
  let base: string
  let dir: string
  let config: Config
  let auth: Record<string, string> = {}
  const frenchPDF = textPDF([`ROOT ${fr}`, fr, fr])
  const frenchID = createHash('sha256').update(frenchPDF).digest('hex')
  const english = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
  const englishID = createHash('sha256').update(english).digest('hex')

  const start = async (): Promise<void> => {
    app = createApp(config, new Store(':memory:'), { limiter: new RateLimiter(100) })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const s = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
    auth = { authorization: `Bearer ${((await s.json()) as { token: string }).token}` }
  }
  const stop = () => new Promise<void>((r) => app.close(() => r()))
  const upload = async (pdf: Uint8Array) => (await fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: Buffer.from(pdf) })).json() as Promise<Record<string, unknown>>
  const get = async (id: string) => (await fetch(`${base}/v1/rulebooks/${id}`, { headers: auth })).json() as Promise<Record<string, unknown>>

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ack-lang-'))
    config = loadConfig({ DEV_TOKENS: `test-phone:${hashToken(TOKEN)}`, ANTHROPIC_API_KEY: 'sk-ant-real', OCR_WORKERS: '0', RULEBOOK_DIR: dir, INDEX_BOOKS: '0', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' })
    await start()
  })

  after(async () => {
    await stop()
    rmSync(dir, { recursive: true, force: true })
  })

  it('returns it on upload, GET and HEAD, and keeps it with the book on disk', async () => {
    const up = await upload(frenchPDF)
    assert.equal(up.id, frenchID)
    assert.equal(up.language, 'fr')
    assert.equal((await get(frenchID)).language, 'fr')
    const head = await fetch(`${base}/v1/rulebooks/${frenchID}`, { method: 'HEAD', headers: auth })
    assert.equal(head.headers.get('x-rulebook-language'), 'fr')
    assert.equal(new BookDisk(dir, 30).readMeta<{ language: string }>(frenchID)?.language, 'fr')
    assert.equal((await upload(english)).language, 'en')
  })

  it('finds it lazily for a book kept from before languages were detected', async () => {
    await stop()
    const disk = new BookDisk(dir, 30)
    disk.writeMeta(englishID, { ocr: { state: 'none', pages: 0, done: 0 } })
    await start()
    assert.equal((await get(englishID)).language, 'en')
    // Kept, alongside what the meta had.
    assert.deepEqual(disk.readMeta(englishID), { ocr: { state: 'none', pages: 0, done: 0 }, language: 'en' })
  })

  it('has no language for a book it doesn\'t have', async () => {
    const res = await fetch(`${base}/v1/rulebooks/${'0'.repeat(64)}`, { headers: auth })
    assert.equal(res.status, 404)
    assert.equal((await res.json()).language, undefined)
  })
})
