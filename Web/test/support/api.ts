import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { AccountServer, OWNER } from '../../../Server/test/support/account-server.ts'
import { testPostgres } from '../../../Server/test/support/postgres.ts'

// The real server (Server/) on a throwaway database, emails kept instead of sent: the tests and `npm run dev` use the
// contract as it is, not a copy of it.

export { OWNER }
export const postgres = await testPostgres()

export async function startApi(env: Record<string, string> = {}): Promise<AccountServer> {
  if (!postgres) throw new Error('Postgres is needed: brew install postgresql@17')
  return new AccountServer(await postgres.create(), env).start()
}

/** The web program, in this process, calling `api`. */
export async function startWeb(api: AccountServer, port = 0, host = '127.0.0.1'): Promise<{ base: string; stop(): Promise<void> }> {
  process.env.API_URL = api.base
  const [{ createRequestListener }, { router }] = await Promise.all([import('remix/node-fetch-server'), import('../../app/router.ts')])
  const server = http.createServer(createRequestListener((r) => router.fetch(r)))
  await new Promise<void>((r) => server.listen(port, host, r))
  return {
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop() {
      server.closeAllConnections()
      return new Promise((r) => server.close(() => r()))
    },
  }
}
