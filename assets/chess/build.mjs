// Makes the starter game's rulebook, in English and in French: node assets/chess/build.mjs [folder]
//
// It writes to the folder given (default: assets/chess/out, not in git), never over the PDFs the server ships: Chrome
// writes other bytes each time, and a book is known by its bytes. README.md says how to ship a new edition.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import en from './en.mjs'
import fr from './fr.mjs'
import { pages } from './pages.mjs'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const here = import.meta.dirname
const out = path.resolve(process.argv[2] ?? path.join(here, 'out'))
mkdirSync(out, { recursive: true })
for (const t of [en, fr]) {
  const html = path.join(here, `.${t.lang}.html`)
  writeFileSync(html, pages(t))
  const pdf = path.join(out, `chess-${t.lang}.pdf`)
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=3000', `--print-to-pdf=${pdf}`, `file://${html}`], { stdio: 'ignore' })
  rmSync(html)
  console.log(pdf)
}
