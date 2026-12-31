import sharp from 'sharp'
import type { Zoomer } from '../../Engine/src/answer/zoom.ts'

// A piece of a question's photo, made bigger for the model (`Engine/src/answer/zoom.ts`).

/** Pixels: bigger than this helps nobody, and neither does blowing up a few of them more than `MOST`. */
const LONGEST_SIDE = 1400
const MOST = 6

// Few and small: they leave the memory to the rulebooks.
sharp.cache(false)
sharp.concurrency(1)

/** Throws when the piece is outside the photo. */
export const zoom: Zoomer = async (jpeg, { x, y, w, h, rotate }) => {
  const { width, height } = await sharp(jpeg).metadata()
  const left = Math.max(0, Math.min(x, x + w))
  const top = Math.max(0, Math.min(y, y + h))
  const piece = { left, top, width: Math.min(width, Math.max(x, x + w)) - left, height: Math.min(height, Math.max(y, y + h)) - top }
  if (piece.width < 1 || piece.height < 1) throw new Error('outside the photo')
  const longest = Math.max(piece.width, piece.height)
  const scale = Math.min(MOST, LONGEST_SIDE / longest)
  const cut = await sharp(jpeg).extract(piece).resize(Math.max(1, Math.round(piece.width * scale)), Math.max(1, Math.round(piece.height * scale)), { fit: 'fill' }).toBuffer()
  return sharp(cut).rotate(rotate).jpeg({ quality: 85 }).toBuffer()
}
