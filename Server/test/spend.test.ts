import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { it } from 'node:test'
import { type Use, spending } from '../src/spend.ts'
import { Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'

const spend = (s: Store, client: string, use: Use, usd: number, daysAgo = 0) => {
  s.record({ client, use, status: 200, durationMs: 1, usage: emptyUsage(), costUSD: usd })
  s.db.prepare(`UPDATE requests SET day = date('now', ?) WHERE id = (SELECT MAX(id) FROM requests)`).run(`-${daysAgo} days`)
}
const read = (s: Store, query = '') => spending(s.db, new URLSearchParams(query), ['user:me'])

it('adds up what was spent each day, by person and by use', () => {
  const s = new Store(':memory:')
  spend(s, 'user:me', 'question', 1)
  spend(s, 'user:ann', 'question', 2, 1)
  spend(s, 'user:ann', 'night', 4, 6)
  spend(s, 'server:index', 'read', 8, 7)

  const week = read(s, 'days=7')
  assert.deepEqual(week.perDay.map((d) => d.usd), [4, 0, 0, 0, 0, 2, 1])
  assert.equal(week.totalUSD, 7)
  assert.deepEqual(week.subjects.map((x) => [x.subject, x.usd]), [['user:ann', 6], ['user:me', 1]])
  assert.deepEqual(read(s).uses.map((x) => [x.use, x.usd]), [['read', 8], ['night', 4], ['question', 3]])

  const ann = read(s, 'subject=user:ann&use=night')
  assert.equal(ann.totalUSD, 4)
  assert.deepEqual(ann.uses.map((x) => x.use), ['night', 'question'], 'her other uses')
  assert.deepEqual(ann.subjects.map((x) => x.subject), ['user:ann'], 'who else used it')
  assert.equal(read(s, 'team=0').totalUSD, 14)
  // The owner's iPhone, from before accounts.
  spend(s, 'device:1a2b3c4d5e6f', 'question', 16)
  assert.deepEqual([read(s).totalUSD, read(s, 'team=0').totalUSD], [31, 14])
  assert.throws(() => read(s, 'days=5'), /days must be/)
})

it('knows what older requests were for, once', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'spend-')), 'x.db')
  const old = new DatabaseSync(file)
  old.exec(`CREATE TABLE requests (id INTEGER PRIMARY KEY, ts TEXT NOT NULL DEFAULT 'x', day TEXT NOT NULL DEFAULT (date('now')), client TEXT NOT NULL, status INTEGER NOT NULL DEFAULT 200,
    duration_ms INTEGER NOT NULL DEFAULT 1, request_id TEXT, model TEXT, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, cache_write_5m_tokens INTEGER NOT NULL DEFAULT 0,
    cache_write_1h_tokens INTEGER NOT NULL DEFAULT 0, cache_read_tokens INTEGER NOT NULL DEFAULT 0, cost_usd REAL NOT NULL DEFAULT 1);
    INSERT INTO requests (client, model) VALUES ('server:index', 'claude-sonnet-5-5'), ('user:a', 'chirp3-hd'), ('user:a', 'brave-search'), ('user:a', 'claude-haiku-5-5'), ('user:a', 'claude-sonnet-5-5'), ('user:a', NULL)`)
  old.close()
  new Store(file).close()
  const s = new Store(file)
  assert.deepEqual((s.db.prepare(`SELECT use FROM requests ORDER BY id`).all() as { use: string }[]).map((r) => r.use), ['read', 'night', 'find', 'find', 'question', 'question'])
  s.close()
})
