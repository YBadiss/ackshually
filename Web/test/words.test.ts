import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { it } from 'node:test'

import { hasFrench, languageFrom, words } from '../app/public/words.ts'

it('picks the browser’s first choice between English and French', () => {
  assert.equal(languageFrom('fr-CA,fr;q=0.9,en;q=0.8'), 'fr')
  assert.equal(languageFrom('en-GB,en;q=0.9,fr;q=0.8'), 'en')
  assert.equal(languageFrom('de,fr;q=0.5,en;q=0.3'), 'fr')
  assert.equal(languageFrom('de'), 'en')
  assert.equal(languageFrom(null), 'en')
})

it('fills in values', () => {
  assert.equal(words('fr')('Enter the code sent to %@', 'a@b.fr'), 'Entrez le code envoyé à a@b.fr')
  assert.equal(words('en')('Let %@ in?', '$&'), 'Let $& in?')
})

it('has French for every text in the app', () => {
  const files = readdirSync('app', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
  const missing = files.flatMap((f) => [...readFileSync(`app/${f}`, 'utf8').matchAll(/\bt\(\s*(['"`])((?:(?!\1).)+)\1/g)].map((m) => m[2]!).filter((k) => !hasFrench(k)))
  assert.deepEqual(missing, [])
})
