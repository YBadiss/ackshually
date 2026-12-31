// The photos that go with a question (decision 2026-12-30-photos-in-questions): made small here, sent inside the question,
// and kept by the server once there is an answer.

export type Photo = { id: string; base64: string }

/** How many a question can have. */
export const MOST = 4
/** The most the model sees of a picture, in pixels. */
const LONGEST_SIDE = 2576
const MOST_PIXELS = 3_600_000
/** Under the server's limit (`Server/src/photos.ts`). */
const MAX_BYTES = 1_350_000

/** The ones added on this page: shown from here, as the server has them only after the answer. */
const here = new Map<string, string>()
export const photoSource = (id: string): string => here.get(id) ?? `/photos/${id}`

/** Small and upright, without what the camera wrote in it (the place, the date): drawing it again keeps only the picture. */
export async function readPhoto(file: Blob): Promise<Photo> {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height), Math.sqrt(MOST_PIXELS / (picture.width * picture.height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const draw = canvas.getContext('2d')!
  // See-through parts would turn black.
  draw.fillStyle = '#fff'
  draw.fillRect(0, 0, canvas.width, canvas.height)
  draw.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  for (const quality of [0.75, 0.5, 0.25]) {
    const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
    if (!jpeg || jpeg.size > MAX_BYTES) continue
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await jpeg.arrayBuffer()))
    const id = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('')
    here.set(id, URL.createObjectURL(jpeg))
    return { id, base64: await base64(jpeg) }
  }
  throw new Error('This picture can’t be made small enough')
}

const base64 = (blob: Blob): Promise<string> =>
  new Promise((done, failed) => {
    const reader = new FileReader()
    reader.onload = () => done(String(reader.result).split(',')[1]!)
    reader.onerror = () => failed(reader.error)
    reader.readAsDataURL(blob)
  })
