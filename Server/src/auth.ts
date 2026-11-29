import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')

export const newToken = (): string => `ack_${randomBytes(32).toString('base64url')}`

/** The name of a developer token in `tokens` (sha256 hex → name), else undefined. Only hashes are stored. */
export function devTokenName(token: string, tokens: Map<string, string>): string | undefined {
  if (!token) return undefined
  const hash = Buffer.from(hashToken(token), 'hex')
  for (const [known, name] of tokens) {
    if (timingSafeEqual(hash, Buffer.from(known, 'hex'))) return name
  }
  return undefined
}
