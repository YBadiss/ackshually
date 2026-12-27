import { OWNER, postgres, startApi, startWeb } from './api.ts'

// `npm run dev`: the web version with the real server behind it, on a throwaway database. Emails are printed.
const api = await startApi()
const web = await startWeb(api, Number(process.env.PORT ?? 44100), process.env.HOST ?? '127.0.0.1')
console.log(`\n${web.base}: sign in as ${OWNER}\n`)
let shown = 0
setInterval(() => {
  for (; shown < api.emails.length; shown++) console.log(`To ${api.emails[shown]!.to}: ${api.emails[shown]!.subject}\n${api.emails[shown]!.text}`)
}, 200)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => void postgres!.stop().finally(() => process.exit(0)))
