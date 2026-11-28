// Attested devices and sessions, on the server's database (run on the droplet, or locally against ./data).
// Usage:
//   npm run devices -- list
//   npm run devices -- revoke <subject>   e.g. device:1a2b3c4d5e6f, or dev:<name> (also remove it from APP_TOKENS)
// A revoked device can't get a session again; its open sessions end at once.
import { join, resolve } from 'node:path'
import { Devices } from '../src/devices.ts'
import { Sessions } from '../src/sessions.ts'
import { Store } from '../src/store.ts'

const [command, subject] = process.argv.slice(2)
const store = new Store(join(resolve(process.env.DATA_FOLDER?.trim() || './data'), 'ackshually.db'))
const devices = new Devices(store.db)
const sessions = new Sessions(store.db)

if (command === 'list') {
  for (const d of devices.list()) {
    console.log([d.subject, d.environment, `created ${d.created}`, `seen ${d.lastSeen ?? '-'}`, d.revokedAt ? `REVOKED ${d.revokedAt}` : ''].join('  '))
  }
} else if (command === 'revoke' && subject) {
  const device = subject.startsWith('dev:') ? undefined : devices.revoke(subject)
  const ended = sessions.revoke(device ?? subject)
  if (!device && !subject.startsWith('dev:')) {
    console.error(`No device ${subject} (see: npm run devices -- list)`)
    process.exitCode = 1
  } else {
    console.log(`Revoked ${device ?? subject}: ${ended} session(s) ended`)
  }
} else {
  console.error('Usage: npm run devices -- list | revoke <subject>')
  process.exitCode = 1
}
store.close()
