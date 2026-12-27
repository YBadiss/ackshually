import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

import { OWNER, postgres, startApi, startWeb } from '../support/api.ts'
import { Chrome, type Screen } from './chrome.ts'

// The pages in a headless Chrome, on the real server with a throwaway database:
//   npm run check:browser [name…]      SHOTS=<folder> also saves pictures

const SCREENS: Record<string, Screen> = {
  iphone: { name: 'iphone', width: 390, height: 700, touch: true },
  small: { name: 'small', width: 320, height: 560, touch: true },
  desktop: { name: 'desktop', width: 1280, height: 800, touch: false },
}
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })

const api = await startApi()
const web = await startWeb(api)
const chrome = await Chrome.open()

const shot = async (name: string) => shots && writeFileSync(`${shots}/${name}.png`, await chrome.screenshot())
const press = (selector: string) => chrome.eval(`document.querySelector(${JSON.stringify(selector)}).click()`)
const fits = async (what: string) => assert.ok(await chrome.eval('document.documentElement.scrollWidth <= innerWidth'), `${what} scrolls sideways`)
const type = async (selector: string, text: string) => {
  await chrome.eval(`document.querySelector(${JSON.stringify(selector)}).focus()`)
  await chrome.type(text)
}

const checks: Record<string, { screens: string[]; run: (s: Screen) => Promise<void> }> = {
  signIn: {
    screens: Object.keys(SCREENS),
    async run(s) {
      await chrome.tab(s, web.base)
      await fits('Sign in')
      await shot(`sign-in-${s.name}`)
      const n = api.emails.length
      await type('#email', OWNER)
      await press('.button')
      await chrome.until(`document.querySelector('#code')`)
      await fits('The code')
      await shot(`code-${s.name}`)
      const code = /\d{6}/.exec((await api.email(OWNER, n)).subject)![0]
      await sleep(300)
      await type('#code', code)
      await chrome.until(`location.pathname === '/'`)
      await shot(`home-${s.name}`)
      await chrome.until(`document.body.innerText.includes(${JSON.stringify(OWNER)})`)
    },
  },
  askIn: {
    screens: ['iphone'],
    async run(s) {
      const who = `ann-${Date.now()}@example.com`
      await chrome.tab(s, web.base)
      const n = api.emails.length
      await type('#email', who)
      await press('.button')
      await chrome.until(`document.querySelector('.ask-in')`)
      await press('.ask-in button')
      await chrome.until(`location.search === '?asked'`)
      await shot('asked')
      const path = /example\.com(\/let-in\/\S+)/.exec((await api.email(OWNER, n)).text)![1]
      await chrome.go(web.base + path)
      await shot('let-in')
      await press('.button')
      await chrome.until(`document.body.innerText.includes('is invited')`)
      await api.email(who, n)
      await shot('let-in-done')
    },
  },
}

let failed = 0
const wanted = process.argv.slice(2)
for (const [name, { screens, run }] of Object.entries(checks)) {
  if (wanted.length && !wanted.includes(name)) continue
  for (const s of screens) {
    try {
      await run(SCREENS[s]!)
      assert.deepEqual(chrome.errors, [])
      console.log(`✔ ${name} ${s}`)
    } catch (e) {
      failed++
      console.log(`✖ ${name} ${s}: ${String((e as Error).message)}\n${chrome.errors.join('\n')}`)
      if (shots) await shot(`failed-${name}-${s}`)
    }
  }
}
chrome.close()
await web.stop()
await api.stop()
await postgres!.stop()
await sleep(300)
process.exit(failed ? 1 : 0)
