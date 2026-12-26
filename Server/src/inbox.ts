import { createHmac, timingSafeEqual } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'

// Emails people write to the server's own address (EMAIL_FROM, the privacy policy's contact). Resend receives and keeps
// them, and calls `POST /v1/email/received`; the admins get a note with the sender and subject.

const TOLERANCE_SECONDS = 300
const one = (v: string | string[] | undefined): string => (typeof v === 'string' ? v : '')

/** Resend signs its calls the Svix way: HMAC-SHA256 of `<id>.<timestamp>.<body>`. */
export function signedByResend(headers: IncomingHttpHeaders, body: Buffer, secret: string, now: number): boolean {
  const id = one(headers['svix-id'])
  const timestamp = one(headers['svix-timestamp'])
  if (!secret || !id || !/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false
  const expected = createHmac('sha256', Buffer.from(secret.replace(/^whsec_/, ''), 'base64')).update(`${id}.${timestamp}.`).update(body).digest()
  return one(headers['svix-signature']).split(' ').some((s) => {
    const given = Buffer.from(s.replace(/^v1,/, ''), 'base64')
    return s.startsWith('v1,') && given.length === expected.length && timingSafeEqual(given, expected)
  })
}

/** Who wrote and about what; undefined for any other event. */
export function received(body: Buffer): { from: string; subject: string } | undefined {
  let e: { type?: unknown; data?: { from?: unknown; subject?: unknown } }
  try {
    e = JSON.parse(body.toString('utf8')) as typeof e
  } catch {
    return undefined
  }
  if (e?.type !== 'email.received') return undefined
  const line = (v: unknown): string => (typeof v === 'string' ? v.replace(/\p{Cc}+/gu, ' ').trim().slice(0, 200) : '') || '(none)'
  return { from: line(e.data?.from), subject: line(e.data?.subject) }
}
