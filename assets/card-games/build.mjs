// Makes our rulebooks for classic card games: node assets/card-games/build.mjs [--ship] [game…]
//
// Writes to assets/card-games/out (not in git). With --ship, writes the books the server offers (Server/src/find/ours).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { pages } from './pages.mjs'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const here = import.meta.dirname
const args = process.argv.slice(2)
const ship = args.includes('--ship')
const only = args.filter((a) => !a.startsWith('--'))
const out = path.join(here, ship ? '../../Server/src/find/ours' : 'out')
mkdirSync(out, { recursive: true })
for (const file of readdirSync(path.join(here, 'games')).sort()) {
  const slug = path.basename(file, '.mjs')
  if (only.length && !only.includes(slug)) continue
  const { default: game } = await import(`./games/${file}`)
  for (const lang of ['en', 'fr']) {
    if (!game[lang]) continue
    const html = path.join(here, `.${slug}-${lang}.html`)
    writeFileSync(html, pages(game, lang))
    const pdf = path.join(out, `${slug}-${lang}.pdf`)
    const profile = path.join(here, `.chrome-${slug}-${lang}`)
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-first-run', '--no-pdf-header-footer', '--virtual-time-budget=3000', `--print-to-pdf=${pdf}`, `file://${html}`], { stdio: 'ignore' })
    rmSync(html)
    rmSync(profile, { recursive: true, force: true })
    console.log(pdf)
  }
}
