import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'

import { assemblePDF } from '../../Engine/src/pdf/pdfium.ts'
import { OWNER, postgres, save, startApi, upload } from '../../Web/test/support/api.ts'
import { startGoogle } from '../../Web/test/support/google.ts'
import { startModel } from '../../Web/test/support/model.ts'
import { startSearch } from '../../Web/test/support/search.ts'

// A server to try the app with, on the emulator: the real one, on a throwaway database, with scripted answers. Nothing is
// paid. From Web/ (README.md):
//   READS=30 node --import remix/node-tsx ../Android/scripts/demo-server.ts
// The emulator finds it at http://10.0.2.2:44200. Codes are printed. The rulebooks aren't in the repository: RULEBOOKS_DIR.

const PORT = 44200
const folder = process.env.RULEBOOKS_DIR ?? '../assets/rulebooks'
const NAMES: Record<string, string> = { azul: 'Azul', powergrid: 'Power Grid', 'dune-imperium': 'Dune: Imperium' }

const model = await startModel(Number(process.env.PACE ?? 0.5))
// It hears this, whatever is said, and answers with a hum. GOOGLE=off: it refuses, and the phone's own voice speaks.
const google = await startGoogle(3)
if (process.env.GOOGLE === 'off') google.fail = 503
google.hears = process.env.HEARS ?? 'Can I build twice in one turn?'
// Add a Game finds rulebooks for these names, and nothing for any other. Each is the made-up one.
const search = await startSearch(
  {
    Carcassonne: [{ title: 'Carcassonne Rules' }, { title: 'Carcassonne Big Box', slow: true }, { title: 'A dead link', dead: true }],
    Root: [{ title: 'Law of Root' }, { title: 'Riverfolk Expansion', slow: true }],
  },
  spawnSync('mutool', ['-v']).error === undefined,
)
const api = await startApi(model, search, google, { INDEX_BOOKS: '1' })
const token = (await api.signIn(OWNER)).token
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const book = (id: string, title: string, role = 'core') => ({ id, title, role, language: 'en', ticked: true })
const game = (title: string, days: number, books: object[]) => ({ id: randomUUID(), title, added: ago(20), lastOpened: ago(days), books })

const made = new Uint8Array(readFileSync('../evals/fixtures/fake-rulebook.pdf'))
const [core, night] = await upload(api, token, [made, new Uint8Array([...made, 10, 37, 10])])
// The id of the Chess every account starts with: it suggests questions.
const chess = { ...game('Chess', 4, [book(core!, 'Chess')]), id: 'c4e55000-0000-4000-8000-000000000001' }
const games = [chess, game('Power Plant Rush', 3, [book(core!, 'Core rules'), book(night!, 'Night Shift', 'add_on')])]
for (const [i, [file, title]] of Object.entries(NAMES).entries()) {
  const pdf = path.join(folder, `${file}.pdf`)
  if (!existsSync(pdf)) continue
  const [id] = await upload(api, token, [new Uint8Array(readFileSync(pdf))])
  games.push(game(title, i + 1, [book(id!, title)]))
}
await save(api, token, { games })

// A new, long book: the model reads it for READS seconds from the first time someone looks at it.
let look = () => {}
const looked = new Promise<void>((r) => (look = r))
model.reads = looked.then(() => new Promise((r) => setTimeout(r, Number(process.env.READS ?? 30) * 1000)))
const long = await assemblePDF(Array.from({ length: 30 }, () => ({ pdf: made, pages: [1, 2, 3, 4] })))
const [unread] = await upload(api, token, [long])
await save(api, token, { games: [game('Long Haul', 12, [book(unread!, 'Long Haul')])] })

// On a port that doesn't change.
http
  .createServer((req, res) => {
    if (req.url === `/v1/rulebooks/${unread}`) look()
    const to = http.request(api.base + req.url, { method: req.method, headers: req.headers }, (from) => {
      res.writeHead(from.statusCode!, from.headers)
      from.pipe(res)
      from.on('error', () => res.destroy())
    })
    to.on('error', () => res.destroy())
    res.on('close', () => to.destroy())
    req.pipe(to)
  })
  .listen(PORT, '127.0.0.1', () => console.log(`http://10.0.2.2:${PORT} from the emulator: sign in as ${OWNER}`))

let shown = 0
setInterval(() => {
  for (; shown < api.emails.length; shown++) console.log(`To ${api.emails[shown]!.to}: ${api.emails[shown]!.subject}`)
}, 200)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => void postgres!.stop().finally(() => process.exit(0)))
