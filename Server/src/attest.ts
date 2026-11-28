import { createHash, createVerify, X509Certificate } from 'node:crypto'
import { decodeCBOR, type CBOR } from './cbor.ts'
import { certificateExtension, children, readTLV } from './der.ts'

// App Attest (DeviceCheck), server side: Apple's documented steps for validating an attestation and an
// assertion (developer.apple.com › "Validating apps that connect to your server"), with node:crypto for the
// certificates and signatures. No third-party dependency: the deploy copies `src/` only.

/** Apple App Attestation Root CA (https://www.apple.com/certificateauthority/Apple_App_Attestation_Root_CA.pem),
 *  valid 2020-03-18 → 2045-03-15, SHA-256 fingerprint 1C:B9:82:3B:A2:8B:A6:AD:2D:33:A0:06:94:1D:E2:AE:4F:51:3E:F1:D4:E8:31:B9:F7:E0:FA:7B:62:42:C9:32. */
export const APPLE_APP_ATTEST_ROOT_CA = `-----BEGIN CERTIFICATE-----
MIICITCCAaegAwIBAgIQC/O+DvHN0uD7jG5yH2IXmDAKBggqhkjOPQQDAzBSMSYw
JAYDVQQDDB1BcHBsZSBBcHAgQXR0ZXN0YXRpb24gUm9vdCBDQTETMBEGA1UECgwK
QXBwbGUgSW5jLjETMBEGA1UECAwKQ2FsaWZvcm5pYTAeFw0yMDAzMTgxODMyNTNa
Fw00NTAzMTUwMDAwMDBaMFIxJjAkBgNVBAMMHUFwcGxlIEFwcCBBdHRlc3RhdGlv
biBSb290IENBMRMwEQYDVQQKDApBcHBsZSBJbmMuMRMwEQYDVQQIDApDYWxpZm9y
bmlhMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAERTHhmLW07ATaFQIEVwTtT4dyctdh
NbJhFs/Ii2FdCgAHGbpphY3+d8qjuDngIN3WVhQUBHAoMeQ/cLiP1sOUtgjqK9au
Yen1mMEvRq9Sk3Jm5X8U62H+xTD3FE9TgS41o0IwQDAPBgNVHRMBAf8EBTADAQH/
MB0GA1UdDgQWBBSskRBTM72+aEH/pwyp5frq5eWKoTAOBgNVHQ8BAf8EBAMCAQYw
CgYIKoZIzj0EAwMDaAAwZQIwQgFGnByvsiVbpTKwSga0kP0e8EeDS4+sQmTvb7vn
53O5+FRXgeLhpJ06ysC5PrOyAjEAp5U4xDgEgllF7En3VcE3iexZZtKeYnpqtijV
oyFraWVIyd/dganmrduC1bmTBGwD
-----END CERTIFICATE-----
`

/** The certificate extension holding the nonce: SEQUENCE { [1] EXPLICIT OCTET STRING nonce }. */
export const NONCE_OID = '1.2.840.113635.100.8.2'

/** `aaguid` in the authenticator data: which App Attest environment (the entitlement) made the key. */
export type AttestEnvironment = 'production' | 'development'
const AAGUIDS: Record<AttestEnvironment, Buffer> = {
  production: Buffer.concat([Buffer.from('appattest'), Buffer.alloc(7)]),
  development: Buffer.from('appattestdevelop'),
}

export class AttestError extends Error {}

const sha256 = (...parts: Buffer[]): Buffer => {
  const h = createHash('sha256')
  for (const p of parts) h.update(p)
  return h.digest()
}

/** The challenge the app was given, as the `clientDataHash` it passes to DCAppAttestService. */
export const clientDataHash = (challenge: string): Buffer => sha256(Buffer.from(challenge, 'utf8'))

export interface AttestOptions {
  /** `<team ID>.<bundle ID>`. */
  appID: string
  rootCA: X509Certificate
  environments: ReadonlySet<AttestEnvironment>
  now?: Date
}

export interface AttestedKey {
  /** The key's public key (P-256), to verify later assertions. */
  publicKeyPEM: string
  environment: AttestEnvironment
  /** Apple's receipt (for fraud metrics; unused for now). */
  receipt: Buffer
}

interface AuthenticatorData {
  rpIDHash: Buffer
  counter: number
  aaguid?: Buffer
  credentialID?: Buffer
}

function parseAuthData(data: Buffer, attested: boolean): AuthenticatorData {
  if (data.length < 37) throw new AttestError('authenticator data is too short')
  const out: AuthenticatorData = { rpIDHash: data.subarray(0, 32), counter: data.readUInt32BE(33) }
  if (attested) {
    if (data.length < 55) throw new AttestError('authenticator data has no attested credential')
    out.aaguid = data.subarray(37, 53)
    const len = data.readUInt16BE(53)
    if (data.length < 55 + len) throw new AttestError('authenticator data credential ID is truncated')
    out.credentialID = data.subarray(55, 55 + len)
  }
  return out
}

const field = (map: CBOR, key: string): CBOR => (map instanceof Map ? map.get(key) : undefined)
const bytes = (v: CBOR, what: string): Buffer => {
  if (!Buffer.isBuffer(v)) throw new AttestError(`${what} is missing`)
  return v
}

function checkDates(cert: X509Certificate, now: Date, what: string): void {
  if (now < new Date(cert.validFrom) || now > new Date(cert.validTo)) throw new AttestError(`${what} certificate is not valid now`)
}

/** The uncompressed EC point (04 || x || y) of a P-256 public key: what the key ID hashes. */
function publicPoint(cert: X509Certificate): Buffer {
  const jwk = cert.publicKey.export({ format: 'jwk' })
  if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) throw new AttestError('credential key is not P-256')
  return Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])
}

/**
 * Apple's steps for an attestation object, in order:
 * 1. the `x5c` chain (credential certificate, intermediate) leads to the App Attest root CA;
 * 2-4. the nonce in the credential certificate's extension is SHA256(authData ‖ clientDataHash);
 * 5. the key ID is SHA256 of the credential's public key;
 * 6. the RP ID hash is SHA256 of the app ID;
 * 7. the counter is 0;
 * 8. `aaguid` is an accepted environment (production, or development for Xcode builds);
 * 9. the credential ID is the key ID.
 */
export function verifyAttestation(keyID: Buffer, attestation: Buffer, clientData: Buffer, opts: AttestOptions): AttestedKey {
  let object: CBOR
  try {
    object = decodeCBOR(attestation)
  } catch (e) {
    throw new AttestError(`attestation is not CBOR: ${(e as Error).message}`)
  }
  if (field(object, 'fmt') !== 'apple-appattest') throw new AttestError('attestation format is not apple-appattest')
  const statement = field(object, 'attStmt')
  const x5c = field(statement, 'x5c')
  if (!Array.isArray(x5c) || x5c.length < 2) throw new AttestError('attestation has no certificate chain')
  const receipt = bytes(field(statement, 'receipt'), 'receipt')
  const authDataRaw = bytes(field(object, 'authData'), 'authData')

  // 1. Chain: credential ← intermediate ← root.
  const now = opts.now ?? new Date()
  let credCert: X509Certificate, intermediate: X509Certificate
  try {
    credCert = new X509Certificate(bytes(x5c[0], 'credential certificate'))
    intermediate = new X509Certificate(bytes(x5c[1], 'intermediate certificate'))
  } catch (e) {
    if (e instanceof AttestError) throw e
    throw new AttestError('attestation certificates are not valid X.509')
  }
  if (!intermediate.ca || !intermediate.checkIssued(opts.rootCA) || !intermediate.verify(opts.rootCA.publicKey)) {
    throw new AttestError('intermediate certificate is not signed by the App Attest root CA')
  }
  if (!credCert.checkIssued(intermediate) || !credCert.verify(intermediate.publicKey)) {
    throw new AttestError('credential certificate is not signed by the intermediate')
  }
  checkDates(opts.rootCA, now, 'root')
  checkDates(intermediate, now, 'intermediate')
  checkDates(credCert, now, 'credential')

  // 2-4. Nonce.
  const nonce = sha256(authDataRaw, clientData)
  let certNonce: Buffer | undefined
  try {
    const ext = certificateExtension(Buffer.from(credCert.raw), NONCE_OID)
    const outer = ext && readTLV(ext)
    const tagged = outer && children(outer.value).find((c) => c.tag === 0xa1)
    const octets = tagged && readTLV(tagged.value)
    if (octets?.tag === 0x04) certNonce = octets.value
  } catch {
    certNonce = undefined
  }
  if (!certNonce) throw new AttestError('credential certificate has no nonce')
  if (!certNonce.equals(nonce)) throw new AttestError('nonce does not match the challenge')

  // 5. Key ID.
  const point = publicPoint(credCert)
  if (!sha256(point).equals(keyID)) throw new AttestError('key ID does not match the credential key')

  // 6-9. Authenticator data.
  const auth = parseAuthData(authDataRaw, true)
  if (!auth.rpIDHash.equals(sha256(Buffer.from(opts.appID)))) throw new AttestError('attestation is for another app')
  if (auth.counter !== 0) throw new AttestError('attestation counter is not 0')
  const environment = (Object.keys(AAGUIDS) as AttestEnvironment[]).find((env) => AAGUIDS[env].equals(auth.aaguid!))
  if (!environment) throw new AttestError('unknown App Attest environment')
  if (!opts.environments.has(environment)) throw new AttestError(`App Attest ${environment} keys are not accepted`)
  if (!auth.credentialID!.equals(keyID)) throw new AttestError('credential ID does not match the key ID')

  return { publicKeyPEM: credCert.publicKey.export({ type: 'spki', format: 'pem' }).toString(), environment, receipt }
}

/**
 * Apple's steps for an assertion: the signature over SHA256(authenticatorData ‖ clientDataHash) verifies with
 * the attested key, the RP ID hash is the app ID's, and the counter went up. Returns the new counter (store it).
 */
export function verifyAssertion(assertion: Buffer, clientData: Buffer, key: { publicKeyPEM: string; counter: number }, appID: string): number {
  let object: CBOR
  try {
    object = decodeCBOR(assertion)
  } catch (e) {
    throw new AttestError(`assertion is not CBOR: ${(e as Error).message}`)
  }
  const signature = bytes(field(object, 'signature'), 'signature')
  const authDataRaw = bytes(field(object, 'authenticatorData'), 'authenticatorData')
  const nonce = sha256(authDataRaw, clientData)
  if (!createVerify('sha256').update(nonce).verify(key.publicKeyPEM, signature)) throw new AttestError('assertion signature is invalid')
  const auth = parseAuthData(authDataRaw, false)
  if (!auth.rpIDHash.equals(sha256(Buffer.from(appID)))) throw new AttestError('assertion is for another app')
  if (auth.counter <= key.counter) throw new AttestError('assertion counter did not increase')
  return auth.counter
}
