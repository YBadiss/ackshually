#!/usr/bin/env node
// The app's words: App/Sources/Resources/Localizable.xcstrings (the iPhone's, in English and French) → strings.xml.
//   node Android/scripts/texts.mjs           writes the texts the Kotlin code asks for
//   node Android/scripts/texts.mjs --check   fails if they don't match (CI)
// A text is asked for by its English words: "Ask a question…" is R.string.ask_a_question. To use another one of the
// catalog, write its name in Kotlin and run this. Texts only Android has are in `own` below.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const at = (path) => new URL(`../../${path}`, import.meta.url)
const main = 'Android/app/src/main'

const own = {
  "Allow the microphone in Settings to ask by voice.": 'Autorise le micro dans les paramètres pour poser tes questions à voix haute.',
  Back: 'Retour',
  Cancel: 'Annuler',
  Share: 'Partager',
  'Show the whole answer': 'Afficher toute la réponse',
  'Next Page': 'Page suivante',
  'Previous Page': 'Page précédente',
  'Show less': 'Réduire',
  'Group link': 'Lien de groupe',
  '%@ of %@ joined, until %@': "%@ sur %@ à la table, jusqu'au %@",
  'All %@ at the table': 'Les %@ à la table',
  "Your games, questions, answers and rulebooks are deleted, here and on your other devices. This can't be undone.":
    "Tes jeux, questions, réponses et règles sont supprimés, ici et sur tes autres appareils. C'est définitif.",
  "The scanner didn't open. Check your connection, or choose a PDF.": "Le scanner ne s'est pas ouvert. Vérifie ta connexion, ou choisis un PDF.",
  "I can't hear you. Is another app using the microphone?": "Je ne t'entends pas. Une autre app utilise le micro ?",
  'Open Phone Settings': 'Ouvrir les paramètres',
  Add: 'Ajouter',
  'Several languages': 'Plusieurs langues',
  "Couldn't sort these. The menu beside each moves it to its game.": 'Impossible de les trier. Le menu à côté de chacun le déplace vers son jeu.',
  'Not added. The menu beside each moves it to a game.': 'Pas ajoutés. Le menu à côté de chacun le déplace vers un jeu.',
  "Couldn't load your games. Check your connection and try again.": 'Impossible de charger tes jeux. Vérifie ta connexion et réessaie.',
}

/** Texts whose words alone make a name that's taken, or that isn't one. */
const names = {
  'Let me check…': 'let_me_check_dots',
  'If %@': 'if_condition',
  '6-digit code': 'six_digit_code',
  'Sign out?': 'sign_out_question',
  '%lld invitations left.': 'invitations_left',
  'New game': 'new_game_badge',
  'Rename Game…': 'rename_game_dots',
  'Rename…': 'rename_dots',
  'Delete %@?': 'delete_question',
  '%@ · %lld pages': 'site_and_pages',
  '%lld rulebooks': 'number_of_rulebooks',
  "Couldn't download the rulebooks of %@. Check your connection and try again.": 'couldnt_download_the_rulebooks',
  'Step %lld': 'step_number',
  'Step %lld of %lld': 'step_of',
  'p.%lld': 'page_short',
  '%lld pages': 'number_of_pages',
  '%@, page %lld': 'book_page',
}

const catalog = JSON.parse(readFileSync(at('App/Sources/Resources/Localizable.xcstrings'), 'utf8')).strings

/** "You asked: %@" → you_asked */
const nameOf = (english) => names[english] ?? english.replace(/%(\d\$)?(@|lld)/g, ' ').replace(/['’]/g, '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').slice(0, 60).replace(/^_+|_+$/g, '')

/** One text, or its plural forms. */
function wordsOf(entry, language, english) {
  const l = entry.localizations?.[language]
  const plural = l?.variations?.plural
  if (plural) return Object.fromEntries(Object.entries(plural).map(([k, v]) => [k, v.stringUnit.value]))
  return l?.stringUnit?.value ?? (language === 'en' ? english : undefined)
}

const all = new Map()
const add = (name, value) => all.set(name, [...(all.get(name) ?? []), value])
for (const [english, entry] of Object.entries(catalog)) add(nameOf(english), { english, en: wordsOf(entry, 'en', english), fr: wordsOf(entry, 'fr') })
for (const [english, fr] of Object.entries(own)) add(nameOf(english), { english, en: english, fr })

const kotlin = readdirSync(at(`${main}/java`), { recursive: true }).filter((f) => f.endsWith('.kt')).map((f) => readFileSync(at(`${main}/java/${f}`), 'utf8')).join('\n')
const used = [...new Set([...kotlin.matchAll(/\bR\.(?:string|plurals)\.(\w+)/g)].map((m) => m[1]))].filter((n) => n !== 'app_name').sort()

const problems = []
const picked = used.flatMap((name) => {
  const found = all.get(name)
  if (!found) return problems.push(`R.string.${name}: no such text in the catalog`), []
  if (new Set(found.map((t) => JSON.stringify([t.en, t.fr]))).size > 1) problems.push(`R.string.${name}: several texts have this name: ${found.map((t) => t.english).join(' / ')}`)
  if (!found[0].fr) problems.push(`R.string.${name}: no French`)
  return [[name, found[0]]]
})
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}

/** Apple's %@ and %lld are %1$s and %1$d here. */
function android(text) {
  let n = 0
  const args = text.replace(/%(?:(\d)\$)?(@|lld)/g, (_, i, kind) => `%${i ?? ++n}$${kind === '@' ? 's' : 'd'}`)
  return args.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/^([@?])/, '\\$1')
}

const file = (language) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Generated from the iPhone's texts by Android/scripts/texts.mjs. Don't edit. -->
<resources>
${picked.map(([name, t]) => {
  const words = t[language]
  if (typeof words === 'string') return `    <string name="${name}">${android(words)}</string>`
  // French and "many" (a million): the same words.
  const forms = language === 'fr' && !words.many ? { ...words, many: words.other } : words
  return `    <plurals name="${name}">\n${Object.entries(forms).map(([k, v]) => `        <item quantity="${k}">${android(v)}</item>`).join('\n')}\n    </plurals>`
}).join('\n')}
</resources>
`

const files = { [`${main}/res/values/strings.xml`]: file('en'), [`${main}/res/values-fr/strings.xml`]: file('fr') }
const read = (path) => { try { return readFileSync(at(path), 'utf8') } catch { return null } }
const stale = Object.entries(files).filter(([path, text]) => read(path) !== text)
if (process.argv.includes('--check')) {
  for (const [path] of stale) console.error(`${path} is out of date: run node Android/scripts/texts.mjs`)
  process.exit(stale.length ? 1 : 0)
}
for (const [path, text] of stale) {
  mkdirSync(at(path.replace(/\/[^/]+$/, '')), { recursive: true })
  writeFileSync(at(path), text)
  console.log(`wrote ${path}`)
}
