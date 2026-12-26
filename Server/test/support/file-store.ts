import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { FileStore } from '../../src/fileStore.ts'

/** What any file store must do. A new one (Spaces/S3) runs this in test/fileStore.test.ts before it's used. */
export function fileStoreContract(store: () => FileStore): void {
  const MB = 1024 * 1024
  const bytes = (n: number, seed: number): Uint8Array => Uint8Array.from({ length: n }, (_, i) => (i * 31 + (i >> 8) + seed) & 255)
  const keys = async (prefix: string): Promise<string[]> => (await store().list(prefix)).map((f) => f.key)
  const same = (a: Uint8Array | undefined, b: Uint8Array): void => assert.ok(a && Buffer.compare(a, b) === 0, 'the same bytes')

  it('gives back what was saved, whatever the size', async () => {
    for (const n of [0, 1, MB - 1, MB, MB + 1, 3 * MB + 7]) {
      await store().put(`size/${n}`, bytes(n, 1))
      same(await store().get(`size/${n}`), bytes(n, 1))
    }
  })

  it('saves part of a bigger buffer as that part only', async () => {
    const big = bytes(100, 2)
    await store().put('part', big.subarray(10, 20))
    same(await store().get('part'), big.slice(10, 20))
  })

  it('has nothing under an unknown key', async () => {
    assert.equal(await store().get('nope'), undefined)
  })

  it('replaces the whole file, by a shorter one too', async () => {
    await store().put('again', bytes(2 * MB + 5, 3))
    await store().put('again', bytes(10, 4))
    same(await store().get('again'), bytes(10, 4))
  })

  it('a reader sees the old or the new file, never a mix', async () => {
    const [a, b] = [new Uint8Array(3 * MB).fill(1), new Uint8Array(3 * MB).fill(2)]
    await store().put('race', a)
    const writes = (async () => {
      for (let i = 0; i < 6; i++) await store().put('race', i % 2 ? a : b)
    })()
    for (let i = 0; i < 12; i++) {
      const got = (await store().get('race'))!
      assert.equal(got.length, 3 * MB)
      assert.ok(got.every((x) => x === got[0]), 'one version')
    }
    await writes
  })

  it('says how big a file is and when it was last saved', async () => {
    await store().put('when', bytes(5, 1))
    const [a] = await store().list('when')
    // A store may keep whole seconds only.
    await new Promise((r) => setTimeout(r, 1100))
    await store().put('when', bytes(7, 1))
    const [b] = await store().list('when')
    assert.deepEqual([a!.size, b!.size], [5, 7])
    assert.ok(b!.updated > a!.updated)
  })

  it('lists by prefix, taken literally, and deletes', async () => {
    for (const k of ['l/a', 'l/b', 'l_c', 'm/a']) await store().put(k, bytes(3, 5))
    assert.deepEqual((await keys('l/')).sort(), ['l/a', 'l/b'])
    assert.deepEqual(await keys('l_'), ['l_c'])
    await store().delete(['l/a', 'not there'])
    await store().delete([])
    assert.deepEqual(await keys('l/'), ['l/b'])
    assert.equal(await store().get('l/a'), undefined)
  })
}
