import { mkdir, open, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'

import { addedDir, openBook } from './books.ts'
import { makePreviews } from './previews.ts'

// PDFs added in the trial stay on this Mac, in `.cache/added/` (git-ignored). Delete the folder to forget them.

export const MAX_BYTES = 150_000_000

export class NotAdded extends Error {}

/** Saves one PDF as it arrives, then makes its page pictures. Returns the new book's id. */
export async function addBook(name: string, body: ReadableStream<Uint8Array> | null): Promise<string> {
  if (!body) throw new NotAdded('The file is empty.')
  await mkdir(addedDir, { recursive: true })
  const part = path.join(addedDir, `${crypto.randomUUID()}.part`)
  try {
    const file = await open(part, 'w')
    try {
      let size = 0
      for await (const chunk of body) {
        if (size === 0 && !Buffer.from(chunk.subarray(0, 1024)).includes('%PDF-')) throw new NotAdded('That file isn’t a PDF.')
        size += chunk.length
        if (size > MAX_BYTES) throw new NotAdded('The PDF is too big (over 150 MB).')
        await file.write(chunk)
      }
      if (size === 0) throw new NotAdded('The file is empty.')
    } finally {
      await file.close()
    }
    const id = await freeId(name)
    const saved = path.join(addedDir, `${id}.pdf`)
    await rename(part, saved)
    try {
      await makePreviews(id)
      await openBook(id)
    } catch {
      await rm(saved, { force: true })
      throw new NotAdded('Couldn’t open that PDF. It may be damaged or need a password.')
    }
    return id
  } finally {
    await rm(part, { force: true })
  }
}

async function freeId(name: string): Promise<string> {
  const slug = name.replace(/\.pdf$/i, '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  for (let n = 1; ; n++) {
    const id = `added-${slug || 'rulebook'}${n > 1 ? `-${n}` : ''}`
    if (!(await stat(path.join(addedDir, `${id}.pdf`)).catch(() => null))) return id
  }
}
