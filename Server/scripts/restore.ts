// Puts a backup (src/backup.ts) into a new, empty database:
//   DATABASE_URL=postgres://… node scripts/restore.ts <data>/backups/db-….jsonl.gz
// The stored files come from `files/` next to it. Then point the server's DATABASE_URL at the new database.
import { backupHeader, restore } from '../src/backup.ts'
import { Postgres } from '../src/postgres.ts'
import { PostgresFiles } from '../src/postgresFiles.ts'

const file = process.argv[2]
const url = process.env.DATABASE_URL
if (!file || !url) {
  console.error('Usage: DATABASE_URL=postgres://… node scripts/restore.ts <backup file>')
  process.exit(1)
}
const header = await backupHeader(file)
console.log(`Backup of ${header.made}, into ${new URL(url).hostname}${new URL(url).pathname}`)
const pg = new Postgres(url, (f) => console.log(JSON.stringify(f)), header.migrations)
try {
  const r = await restore({ pg, files: new PostgresFiles(pg), file })
  console.log(`Restored ${r.rows} rows and ${r.files} files`)
  if (r.missing.length) console.log(`Books without their PDF (not saved yet when the backup was made): ${r.missing.map((b) => b.slice(0, 12)).join(', ')}`)
} catch (e) {
  console.error(`Not restored: ${(e as Error).message}`)
  process.exitCode = 1
} finally {
  await pg.close()
}
