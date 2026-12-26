import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it } from 'node:test'

const script = new URL('../scripts/set-env.sh', import.meta.url).pathname

it('deploy: sets secrets in the env file, keeps the rest, and prints no value', () => {
  const dir = mkdtempSync(join(tmpdir(), 'acks-env-'))
  const file = join(dir, 'server.env')
  writeFileSync(file, '# note\nKEEP=1\nA=old\nAB=other', { mode: 0o600 })
  const run = (input: string) => spawnSync('bash', [script, file], { input, encoding: 'utf8' })
  const url = 'postgres://u:p#a$b%20"c@h:5432/x?y=z&w=1'
  const r = run(`A=${url}\nFROM=Ackshually <hello@example.com>\n`)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, 'Set A\nSet FROM\n')
  assert.equal(readFileSync(file, 'utf8'), `# note\nKEEP=1\nAB=other\nA='${url}'\nFROM='Ackshually <hello@example.com>'\n`)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  // What node reads back.
  const read = execFileSync(process.execPath, [`--env-file=${file}`, '-e', 'console.log(JSON.stringify([process.env.A, process.env.FROM, process.env.KEEP]))'], { encoding: 'utf8', env: {} })
  assert.deepEqual(JSON.parse(read), [url, 'Ackshually <hello@example.com>', '1'])
  const before = readFileSync(file, 'utf8')
  assert.equal(run(`A=${url}\nFROM=Ackshually <hello@example.com>\n`).status, 0)
  assert.equal(readFileSync(file, 'utf8'), before)
  // A bad line changes nothing, and says which one without its value.
  const bad = run("A=new\nB=it's\n")
  assert.equal(bad.status, 1)
  assert.doesNotMatch(bad.stderr + bad.stdout, /it's/)
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.deepEqual(readdirSync(dir), ['server.env'])
})
