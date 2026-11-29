// Prints a new developer token and its DEV_TOKENS entry for the server's env file (the simulator, local tools;
// exchanged at /v1/auth/dev for a session). No shipped build carries one.
// Usage: npm run token -- <client-name>   (e.g. yacine-iphone)
import { hashToken, newToken } from '../src/auth.ts'

const name = process.argv[2]
if (!name || !/^[\w.-]+$/.test(name)) {
  console.error('Usage: npm run token -- <client-name>   (letters, digits, . _ -)')
  process.exit(1)
}
const token = newToken()
console.log(`Token (put it in App/Config/Secrets.xcconfig or Settings → Developer, then forget it):\n  ${token}\n`)
console.log(`Add to DEV_TOKENS in the server env file (comma-separated):\n  ${name}:${hashToken(token)}`)
