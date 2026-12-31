import assert from 'node:assert/strict'
import { it } from 'node:test'
import sharp from 'sharp'
import { zoom } from '../src/zoom.ts'

// 400 × 200: the left half red, the right half blue.
const half = (background: string) => ({ create: { width: 200, height: 200, channels: 3 as const, background } })
const photo = await sharp({ create: { width: 400, height: 200, channels: 3, background: 'red' } })
  .composite([{ input: await sharp(half('blue')).png().toBuffer(), left: 200, top: 0 }])
  .jpeg()
  .toBuffer()
const at = async (jpeg: Uint8Array, x: number, y: number): Promise<string> => {
  const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true })
  const i = (Math.floor(y * (info.height - 1)) * info.width + Math.floor(x * (info.width - 1))) * info.channels
  return data[i]! > 128 ? 'red' : 'blue'
}

it('shows a piece bigger', async () => {
  const piece = await zoom(photo, { x: 150, y: 0, w: 100, h: 50, rotate: 0 })
  const { width, height, format } = await sharp(piece).metadata()
  assert.deepEqual([width, height, format], [600, 300, 'jpeg'])
  assert.deepEqual([await at(piece, 0, 0.5), await at(piece, 1, 0.5)], ['red', 'blue'])
})

it('turns it clockwise', async () => {
  const piece = await zoom(photo, { x: 0, y: 0, w: 400, h: 200, rotate: 90 })
  const { width, height } = await sharp(piece).metadata()
  assert.deepEqual([width, height], [700, 1400])
  assert.deepEqual([await at(piece, 0.5, 0), await at(piece, 0.5, 1)], ['red', 'blue'])
})

it('keeps to the photo', async () => {
  const { width, height } = await sharp(await zoom(photo, { x: 300, y: 100, w: 900, h: 900, rotate: 0 })).metadata()
  assert.equal(width, height)
  await assert.rejects(zoom(photo, { x: 500, y: 0, w: 50, h: 50, rotate: 0 }))
})
