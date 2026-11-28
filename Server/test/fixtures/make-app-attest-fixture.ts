// Regenerates test/fixtures/app-attest.json: a stand-in App Attest chain (a test root CA, an intermediate, one
// credential certificate per environment with Apple's nonce extension) and the attestation objects, laid out
// exactly as Apple's. Test-only keys; nothing here is trusted outside the tests.
// Usage (needs openssl): node test/fixtures/make-app-attest-fixture.ts
import { createHash, createPublicKey } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { encodeCBOR, type Value } from '../support/cbor-encode.ts'

const appID = 'V6C8VFG8GJ.app.ackshually.viewer'
const dir = mkdtempSync(join(tmpdir(), 'app-attest-'))
const f = (name: string): string => join(dir, name)
const openssl = (...args: string[]): void => void execFileSync('openssl', args, { stdio: ['ignore', 'ignore', 'inherit'] })
const sha256 = (...parts: Buffer[]): Buffer => parts.reduce((h, p) => h.update(p), createHash('sha256')).digest()
const der = (pem: string): Buffer => Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64')
const days = '36500'

openssl('req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-384', '-nodes', '-keyout', f('root.key'), '-out', f('root.pem'),
  '-days', days, '-subj', '/CN=Test App Attestation Root CA/O=ackshually tests',
  '-addext', 'basicConstraints=critical,CA:true', '-addext', 'keyUsage=critical,keyCertSign,cRLSign')
openssl('req', '-new', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-384', '-nodes', '-keyout', f('ca.key'), '-out', f('ca.csr'),
  '-subj', '/CN=Test App Attestation CA 1/O=ackshually tests')
writeFileSync(f('ca.ext'), 'basicConstraints=critical,CA:true,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\n')
openssl('x509', '-req', '-in', f('ca.csr'), '-CA', f('root.pem'), '-CAkey', f('root.key'), '-CAcreateserial', '-days', days,
  '-extfile', f('ca.ext'), '-out', f('ca.pem'))

const AAGUID = { production: Buffer.concat([Buffer.from('appattest'), Buffer.alloc(7)]), development: Buffer.from('appattestdevelop') }

function attestation(env: 'production' | 'development') {
  const challenge = `fixture-challenge-${env}`
  openssl('genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256', '-out', f(`${env}.key`))
  const privateKeyPEM = readFileSync(f(`${env}.key`), 'utf8')
  const jwk = createPublicKey(privateKeyPEM).export({ format: 'jwk' })
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')])
  const keyID = sha256(point)
  // COSE_Key (EC2, ES256, P-256) as the authenticator data carries it; the server reads the key from the certificate.
  const cose = encodeCBOR(new Map<number, number | Buffer>([[1, 2], [3, -7], [-1, 1], [-2, point.subarray(1, 33)], [-3, point.subarray(33)]]))
  const len = Buffer.alloc(2)
  len.writeUInt16BE(keyID.length)
  const authData = Buffer.concat([sha256(Buffer.from(appID)), Buffer.from([0x40]), Buffer.alloc(4), AAGUID[env], len, keyID, cose])
  const nonce = sha256(authData, sha256(Buffer.from(challenge, 'utf8')))
  openssl('req', '-new', '-key', f(`${env}.key`), '-out', f(`${env}.csr`), '-subj', `/CN=${keyID.toString('hex')}/OU=AAA Certification/O=ackshually tests`)
  writeFileSync(f(`${env}.ext`), `keyUsage=critical,digitalSignature\n1.2.840.113635.100.8.2=DER:3024a1220420${nonce.toString('hex')}\n`)
  openssl('x509', '-req', '-in', f(`${env}.csr`), '-CA', f('ca.pem'), '-CAkey', f('ca.key'), '-CAcreateserial', '-days', days,
    '-extfile', f(`${env}.ext`), '-out', f(`${env}.pem`))
  const object = new Map<string, Value>([
    ['fmt', 'apple-appattest'],
    ['attStmt', new Map<string, Value>([['x5c', [der(readFileSync(f(`${env}.pem`), 'utf8')), der(readFileSync(f('ca.pem'), 'utf8'))]], ['receipt', Buffer.from('test receipt')]])],
    ['authData', authData],
  ])
  return { challenge, keyID: keyID.toString('base64'), attestation: encodeCBOR(object).toString('base64'), privateKeyPEM }
}

const out = { appID, rootPEM: readFileSync(f('root.pem'), 'utf8'), production: attestation('production'), development: attestation('development') }
writeFileSync(join(import.meta.dirname, 'app-attest.json'), `${JSON.stringify(out, null, 2)}\n`)
rmSync(dir, { recursive: true })
console.log('wrote test/fixtures/app-attest.json')
