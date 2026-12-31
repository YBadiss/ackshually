import { createHash } from 'node:crypto'
import type { Photo } from '../../Engine/src/answer/contract.ts'
import { HttpError } from './engine.ts'
import type { FileStore } from './fileStore.ts'
import type { Postgres } from './postgres.ts'

// The photos sent with questions (decision 2026-12-30-photos-in-questions). Each is kept in the file store under its
// account, by the sha256 of its bytes, which is what the question (`turns.photos`) and later questions name it by.
//
//   GET /v1/photos/<sha256> → image/jpeg, one of the caller's own

export const MAX_PHOTOS = 4
/** The apps send up to 1.35 MB; `MAX_PHOTOS` of them in base64 have to fit nginx's 8 MB. */
export const MAX_PHOTO_BYTES = 1_400_000
export const PHOTO_ID = /^[0-9a-f]{64}$/

const prefix = (user: string): string => `photos/${user}/`

/** `photos` in a question: JPEGs in base64. The same one twice is one. */
export function sentPhotos(v: unknown): Photo[] {
  if (v === undefined || v === null) return []
  if (!Array.isArray(v) || v.length > MAX_PHOTOS) throw new HttpError(400, 'invalid_request_error', `photos: a list of up to ${MAX_PHOTOS}`)
  return [...new Map(v.map(sentPhoto).map((p) => [p.id, p])).values()]
}

function sentPhoto(v: unknown): Photo {
  const jpeg = typeof v === 'string' && v.length <= Math.ceil(MAX_PHOTO_BYTES / 3) * 4 ? Buffer.from(v, 'base64') : null
  if (!jpeg || jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) {
    throw new HttpError(400, 'invalid_request_error', `photos: each a JPEG up to ${MAX_PHOTO_BYTES} bytes, in base64`)
  }
  return { id: createHash('sha256').update(jpeg).digest('hex'), jpeg }
}

export class Photos {
  private readonly pg: Postgres
  private readonly files: FileStore

  constructor(pg: Postgres, files: FileStore) {
    this.pg = pg
    this.files = files
  }

  async keep(user: string, photos: Photo[]): Promise<void> {
    // An answer can end after its account was deleted.
    const there = await this.pg.tx((db) => db.query('SELECT 1 FROM users WHERE id = $1', [user]))
    if (there.rowCount) for (const p of photos) await this.files.put(prefix(user) + p.id, p.jpeg)
  }

  async get(user: string, id: string): Promise<Photo | undefined> {
    const jpeg = PHOTO_ID.test(id) ? await this.files.get(prefix(user) + id) : undefined
    return jpeg && { id, jpeg }
  }

  /** The account is deleted. */
  async forget(user: string): Promise<void> {
    await this.files.delete((await this.files.list(prefix(user))).map((f) => f.key))
  }
}
