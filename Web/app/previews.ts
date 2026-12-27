import { execFile } from 'node:child_process'
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

import { bookIds, bookPath } from './books.ts'

// A picture of every page, made once per book, so a book opens on readable pages while PDF.js is still loading.
// The server already has `mutool` (it shrinks big rulebooks); `ffmpeg` only writes the WebP here, in the trial.

const WIDTH = 1000
const dir = path.resolve('.cache/previews')
const run = promisify(execFile)

export const previewPath = (id: string, page: number): string => path.join(dir, id, `${page}.webp`)

export async function makeAllPreviews(): Promise<void> {
  for (const id of await bookIds()) await makePreviews(id).catch((e: unknown) => console.error(`No page pictures for ${id}:`, e))
}

export async function makePreviews(id: string): Promise<void> {
  const out = path.join(dir, id)
  if (await stat(path.join(out, 'done')).catch(() => null)) return
  await mkdir(out, { recursive: true })
  await run('mutool', ['draw', '-q', '-w', String(WIDTH), '-o', path.join(out, '%d.png'), bookPath(id)])
  for (const png of (await readdir(out)).filter((f) => f.endsWith('.png'))) {
    const file = path.join(out, png)
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-quality', '75', file.replace(/png$/, 'webp')])
    await rm(file)
  }
  await writeFile(path.join(out, 'done'), '')
}
