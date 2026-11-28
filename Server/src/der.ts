// Just enough DER (X.690) to find one extension in an X.509 certificate: node:crypto checks the chain, dates and
// signatures, but doesn't expose a certificate's extensions.

export interface TLV {
  tag: number
  /** The value's bytes (without tag and length). */
  value: Buffer
  /** Offset just past this element in the buffer it was read from. */
  end: number
}

export class DERError extends Error {}

export function readTLV(buf: Buffer, pos = 0): TLV {
  if (pos + 2 > buf.length) throw new DERError('DER: unexpected end of input')
  const tag = buf[pos]!
  if ((tag & 0x1f) === 0x1f) throw new DERError('DER: multi-byte tags are not supported')
  let len = buf[pos + 1]!
  let start = pos + 2
  if (len & 0x80) {
    const n = len & 0x7f
    if (n === 0 || n > 4 || start + n > buf.length) throw new DERError('DER: bad length')
    len = buf.readUIntBE(start, n)
    start += n
  }
  const end = start + len
  if (end > buf.length) throw new DERError('DER: element longer than the input')
  return { tag, value: buf.subarray(start, end), end }
}

/** The elements inside a constructed value (SEQUENCE, SET, context tag). */
export function children(value: Buffer): TLV[] {
  const out: TLV[] = []
  for (let pos = 0; pos < value.length; ) {
    const t = readTLV(value, pos)
    out.push(t)
    pos = t.end
  }
  return out
}

/** OID in dotted form → its DER content bytes. */
export function encodeOID(oid: string): Buffer {
  const parts = oid.split('.').map(Number)
  const bytes = [40 * parts[0]! + parts[1]!]
  for (const p of parts.slice(2)) {
    const groups = [p & 0x7f]
    for (let v = p >>> 7; v > 0; v >>>= 7) groups.unshift((v & 0x7f) | 0x80)
    bytes.push(...groups)
  }
  return Buffer.from(bytes)
}

const SEQUENCE = 0x30
const OID = 0x06
const OCTET_STRING = 0x04
const EXTENSIONS = 0xa3

/** The `extnValue` (the DER inside the OCTET STRING) of a certificate's extension, or undefined. */
export function certificateExtension(certDER: Buffer, oid: string): Buffer | undefined {
  const cert = readTLV(certDER)
  if (cert.tag !== SEQUENCE) throw new DERError('DER: certificate is not a SEQUENCE')
  const tbs = children(cert.value)[0]
  if (tbs?.tag !== SEQUENCE) throw new DERError('DER: no tbsCertificate')
  const wanted = encodeOID(oid)
  for (const field of children(tbs.value)) {
    if (field.tag !== EXTENSIONS) continue
    const list = children(field.value)[0]
    if (list?.tag !== SEQUENCE) throw new DERError('DER: bad extensions')
    for (const ext of children(list.value)) {
      const [id, ...rest] = children(ext.value)
      if (id?.tag !== OID || !id.value.equals(wanted)) continue
      const value = rest.at(-1)
      if (value?.tag !== OCTET_STRING) throw new DERError('DER: bad extension value')
      return value.value
    }
  }
  return undefined
}
