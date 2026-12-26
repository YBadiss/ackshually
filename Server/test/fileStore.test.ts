import { after, before, describe } from 'node:test'
import { Postgres } from '../src/postgres.ts'
import { PostgresFiles } from '../src/postgresFiles.ts'
import { fileStoreContract } from './support/file-store.ts'
import { testPostgres } from './support/postgres.ts'

const server = await testPostgres()

describe('files in Postgres', { skip: server ? false : 'no Postgres' }, () => {
  let pg: Postgres
  before(async () => {
    pg = new Postgres(await server!.create(), () => {})
  })
  after(async () => {
    await pg.close()
    await server!.stop()
  })
  fileStoreContract(() => new PostgresFiles(pg))
})
