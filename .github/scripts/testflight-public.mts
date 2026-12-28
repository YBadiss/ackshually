// TestFlight for people outside the team: a group with a public link, and Apple's beta review of the latest build.
//
//   node .github/scripts/testflight-public.mts open     creates the group, fills in what Apple's reviewers need, submits
//   node .github/scripts/testflight-public.mts update   after an upload: gives the group the new build (nothing without a group)
//   env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8_BASE64, BUNDLE_ID; for open: REVIEW_EMAIL, REVIEW_CODE
//
// The reviewers' contact (name, phone, email) is typed in App Store Connect › TestFlight › Test Information, never here:
// this repo and its logs are public. The public link isn't printed either.
import { createPrivateKey, sign } from 'node:crypto'

const GROUP = 'Friends'
const TESTERS = 100
const CONTACT = 'hello@mail.badyass.xyz'
const PRIVACY = 'https://ackshually.badyass.xyz/privacy'
const ABOUT: Record<string, string> = {
  'en-US': `Ackshually is that friend who has really read the rules. Give it your game's rulebook, ask your question, and it answers with the exact quote, right there on the page. No house rules, no "I'm pretty sure…". And if the rules don't say, it admits it.\n\nYou need an invitation to sign in.`,
  'fr-FR': "Ackshually, c'est l'ami qui a vraiment lu les règles. Donnez-lui le livret de votre jeu, posez votre question, et il répond avec la citation exacte, directement sur la page. Fini les « je suis presque sûr que… ». Et si les règles n'en parlent pas, il l'avoue.\n\nIl faut une invitation pour se connecter.",
}
const NOTES = `Signing in: enter the user name above as the email, tap Send Code, then enter the password above as the 6-digit code. For this account the code never changes and no email is sent.

To try it: on My Games, tap Try the Sample, then Start Session, and ask "What happens to my energy at the end of my turn if I have the battery?".`

interface Item {
  id: string
  attributes: Record<string, any>
}

const need = (name: string): string => {
  const v = process.env[name]?.trim()
  if (!v) throw new Error(`${name} is not set`)
  return v
}
const key = createPrivateKey(Buffer.from(need('ASC_KEY_P8_BASE64'), 'base64'))
const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url')

function token(): string {
  const now = Math.floor(Date.now() / 1000)
  const input = `${b64({ alg: 'ES256', kid: need('ASC_KEY_ID'), typ: 'JWT' })}.${b64({ iss: need('ASC_ISSUER_ID'), iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`
  return `${input}.${sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}

async function call(method: string, path: string, data?: object): Promise<any> {
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
    body: data && JSON.stringify({ data }),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await res.text()
  const body = text ? JSON.parse(text) : {}
  // Codes and titles only: a detail can repeat a value we sent.
  if (!res.ok) throw new Error(`${method} ${path.split('?')[0]}: ${res.status} ${(body.errors ?? []).map((e: any) => `${e.code} ${e.title} ${e.source?.pointer ?? ''}`).join('; ')}`)
  return body.data
}

const mode = process.argv[2]
if (mode !== 'open' && mode !== 'update') throw new Error('usage: testflight-public.mts open|update')

const app = ((await call('GET', `apps?filter[bundleId]=${need('BUNDLE_ID')}`)) as Item[])[0]?.id
if (!app) throw new Error('No such app')
let group = ((await call('GET', `apps/${app}/betaGroups?limit=50`)) as Item[]).find((g) => !g.attributes.isInternalGroup && g.attributes.name === GROUP)

if (mode === 'update' && !group) {
  console.log('No public testing yet: nothing to do.')
  process.exit(0)
}

if (mode === 'open') {
  const review = (await call('GET', `apps/${app}/betaAppReviewDetail`)) as Item
  const missing = ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail'].filter((k) => !review.attributes[k])
  if (missing.length) throw new Error(`Fill in App Store Connect › TestFlight › Test Information first: ${missing.join(', ')}`)
  await call('PATCH', `betaAppReviewDetails/${review.id}`, {
    type: 'betaAppReviewDetails',
    id: review.id,
    attributes: { demoAccountRequired: true, demoAccountName: need('REVIEW_EMAIL'), demoAccountPassword: need('REVIEW_CODE'), notes: NOTES },
  })
  const there = (await call('GET', `apps/${app}/betaAppLocalizations`)) as Item[]
  for (const [locale, description] of Object.entries(ABOUT)) {
    const attributes = { description, feedbackEmail: CONTACT, privacyPolicyUrl: PRIVACY }
    const known = there.find((l) => l.attributes.locale === locale)
    if (known) await call('PATCH', `betaAppLocalizations/${known.id}`, { type: 'betaAppLocalizations', id: known.id, attributes })
    else await call('POST', 'betaAppLocalizations', { type: 'betaAppLocalizations', attributes: { ...attributes, locale }, relationships: { app: { data: { type: 'apps', id: app } } } })
  }
  group ??= (await call('POST', 'betaGroups', {
    type: 'betaGroups',
    attributes: { name: GROUP, publicLinkEnabled: true, publicLinkLimitEnabled: true, publicLinkLimit: TESTERS, feedbackEnabled: true },
    relationships: { app: { data: { type: 'apps', id: app } } },
  })) as Item
  console.log(`Group "${GROUP}": public link on, ${TESTERS} testers at most.`)
}

const build = ((await call('GET', `builds?filter[app]=${app}&filter[processingState]=VALID&filter[expired]=false&sort=-uploadedDate&limit=1`)) as Item[])[0]
if (!build) throw new Error('No build to test')
await call('POST', `betaGroups/${group!.id}/relationships/builds`, [{ type: 'builds', id: build.id }] as unknown as object)
// Later builds of an approved version are usually approved at once, but each has to be submitted, one at a time.
const state = async (): Promise<string> => ((await call('GET', `builds/${build.id}/buildBetaDetail`)) as Item).attributes.externalBuildState
const inReview = ((await call('GET', `builds?filter[app]=${app}&filter[betaAppReviewSubmission.betaReviewState]=WAITING_FOR_REVIEW,IN_REVIEW&limit=1`)) as Item[])[0]
if ((await state()) === 'READY_FOR_BETA_SUBMISSION') {
  if (inReview) console.log(`Apple is still reviewing build ${inReview.attributes.version}: this one waits for the next upload, or for this workflow run by hand.`)
  else await call('POST', 'betaAppReviewSubmissions', { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: build.id } } } })
}
console.log(`Build ${build.attributes.version}: ${await state()}. The link is in App Store Connect › TestFlight › ${GROUP}.`)
