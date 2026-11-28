// Just enough CBOR (RFC 8949) to read App Attest's attestation and assertion objects: unsigned and negative
// integers, byte and text strings, arrays, maps, and the simple values. No indefinite lengths, tags or floats
// (Apple doesn't send them), and the whole input must be one item.

export type CBOR = number | Buffer | string | CBOR[] | Map<CBOR, CBOR> | boolean | null | undefined

export class CBORError extends Error {}

export function decodeCBOR(data: Buffer): CBOR {
  let pos = 0
  const need = (n: number): void => {
    if (pos + n > data.length) throw new CBORError('CBOR: unexpected end of input')
  }

  const length = (info: number): number => {
    if (info < 24) return info
    const size = { 24: 1, 25: 2, 26: 4, 27: 8 }[info]
    if (!size) throw new CBORError(`CBOR: unsupported additional info ${info}`)
    need(size)
    const n = size === 8 ? data.readBigUInt64BE(pos) : BigInt(data.readUIntBE(pos, size))
    pos += size
    if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new CBORError('CBOR: length too large')
    return Number(n)
  }

  const item = (depth: number): CBOR => {
    if (depth > 16) throw new CBORError('CBOR: nested too deeply')
    need(1)
    const initial = data[pos++]!
    const major = initial >> 5
    const info = initial & 0x1f
    switch (major) {
      case 0:
        return length(info)
      case 1:
        return -1 - length(info)
      case 2:
      case 3: {
        const n = length(info)
        need(n)
        const bytes = data.subarray(pos, pos + n)
        pos += n
        return major === 2 ? Buffer.from(bytes) : bytes.toString('utf8')
      }
      case 4: {
        const n = length(info)
        if (n > data.length - pos) throw new CBORError('CBOR: array longer than the input')
        return Array.from({ length: n }, () => item(depth + 1))
      }
      case 5: {
        const n = length(info)
        if (n > data.length - pos) throw new CBORError('CBOR: map longer than the input')
        const map = new Map<CBOR, CBOR>()
        for (let i = 0; i < n; i++) {
          const key = item(depth + 1)
          map.set(key, item(depth + 1))
        }
        return map
      }
      case 7:
        if (info === 20) return false
        if (info === 21) return true
        if (info === 22) return null
        if (info === 23) return undefined
        throw new CBORError(`CBOR: unsupported simple value ${info}`)
      default:
        throw new CBORError(`CBOR: unsupported major type ${major}`)
    }
  }

  const result = item(0)
  if (pos !== data.length) throw new CBORError('CBOR: trailing bytes')
  return result
}
