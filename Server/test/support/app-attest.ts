import { createHash, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { encodeCBOR } from './cbor-encode.ts'

// The generated App Attest fixtures (test/fixtures/app-attest.json, made by make-app-attest-fixture.ts) and a
// device-side assertion, signed as the Secure Enclave would.

export interface AttestFixture {
  challenge: string
  keyID: string
  attestation: string
  privateKeyPEM: string
}

export const fixtures = JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/app-attest.json'), 'utf8')) as {
  appID: string
  rootPEM: string
  production: AttestFixture
  development: AttestFixture
}

const sha256 = (...parts: Buffer[]): Buffer => {
  const h = createHash('sha256')
  for (const p of parts) h.update(p)
  return h.digest()
}

/** An assertion for `challenge` with the fixture's key: what `generateAssertion` returns on the phone. */
export function makeAssertion(f: AttestFixture, challenge: string, counter: number, appID = fixtures.appID): string {
  const counterBytes = Buffer.alloc(4)
  counterBytes.writeUInt32BE(counter)
  const authenticatorData = Buffer.concat([sha256(Buffer.from(appID)), Buffer.from([0x40]), counterBytes])
  const nonce = sha256(authenticatorData, sha256(Buffer.from(challenge, 'utf8')))
  const signature = sign('sha256', nonce, f.privateKeyPEM)
  return encodeCBOR(new Map<string, Buffer>([['signature', signature], ['authenticatorData', authenticatorData]])).toString('base64')
}
