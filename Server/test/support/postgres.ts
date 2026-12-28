import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pg from 'pg'

// A real Postgres for the tests: TEST_DATABASE_URL (CI's service container), else a throwaway one made with the
// machine's own initdb. `null` when there is neither (the tests are skipped; on CI that fails instead).

const DIRS = ['', '/opt/homebrew/opt/postgresql@17/bin/', '/opt/homebrew/bin/', '/usr/local/bin/', '/usr/lib/postgresql/17/bin/', '/usr/lib/postgresql/16/bin/']

const bin = (): string | undefined =>
  DIRS.find((d) => {
    try {
      execFileSync(`${d}initdb`, ['--version'], { stdio: 'ignore' })
      return d === '' || existsSync(`${d}pg_ctl`)
    } catch {
      return false
    }
  })

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number }
      s.close(() => resolve(port))
    })
  })

export interface TestPostgres {
  /** A new, empty database. */
  create(): Promise<string>
  stop(): Promise<void>
}

export async function testPostgres(): Promise<TestPostgres | null> {
  let base = process.env.TEST_DATABASE_URL
  let stop = (): void => {}
  if (!base) {
    const dir = bin()
    if (dir === undefined) {
      if (process.env.CI) throw new Error('CI needs TEST_DATABASE_URL')
      return null
    }
    const data = mkdtempSync(join(tmpdir(), 'acks-pg-'))
    const port = await freePort()
    const env = { ...process.env, LC_ALL: 'C' }
    execFileSync(`${dir}initdb`, ['-D', data, '-U', 'postgres', '-A', 'trust', '--no-sync', '-E', 'UTF8'], { stdio: 'ignore', env })
    execFileSync(`${dir}pg_ctl`, ['-D', data, '-w', '-l', join(data, 'log'), '-o', `-p ${port} -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c fsync=off`, 'start'], { stdio: 'ignore', env })
    base = `postgres://postgres@127.0.0.1:${port}/postgres`
    stop = () => {
      execFileSync(`${dir}pg_ctl`, ['-D', data, '-m', 'immediate', 'stop'], { stdio: 'ignore', env })
      rmSync(data, { recursive: true, force: true, maxRetries: 5 })
    }
  }
  let n = 0
  return {
    async create() {
      const name = `t_${process.pid}_${Date.now()}_${n++}`
      const c = new pg.Client({ connectionString: base })
      await c.connect()
      await c.query(`CREATE DATABASE ${name}`)
      await c.end()
      const url = new URL(base!)
      url.pathname = `/${name}`
      return url.toString()
    },
    async stop() {
      stop()
    },
  }
}
