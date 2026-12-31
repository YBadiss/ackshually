// Downloads the photos of questions/photos.json into assets/photos (git-ignored: they aren't ours to share), at the size
// the app sends. macOS only (sips): `node evals/photos.mjs`. The ones already there are kept.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const { photos } = JSON.parse(readFileSync(new URL('evals/questions/photos.json', root), 'utf8'))
mkdirSync(new URL('assets/photos/', root), { recursive: true })
for (const [file, url] of Object.entries(photos)) {
  const to = new URL(file, root)
  if (existsSync(to)) continue
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (rulebook evals)' } })
  if (!r.ok) {
    console.error(`❌ ${file}: ${r.status} from ${url}`)
    continue
  }
  writeFileSync(to, Buffer.from(await r.arrayBuffer()))
  const path = fileURLToPath(to)
  const [width, height] = ['pixelWidth', 'pixelHeight'].map((k) => Number(/(\d+)\s*$/.exec(execFileSync('sips', ['-g', k, path]).toString())[1]))
  const longest = Math.round(Math.min(1, 2576 / Math.max(width, height), Math.sqrt(3.6e6 / (width * height))) * Math.max(width, height))
  execFileSync('sips', ['-Z', String(longest), '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', path], { stdio: 'ignore' })
  console.log(`✅ ${file}`)
}
