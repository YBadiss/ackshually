import { type Changes, Library } from './library.ts'
import type { Person } from './person.ts'

// Each signed-in person's library, kept in memory between their pages: a page only asks the server what changed since.

const HOUR = 3_600_000
const kept = new Map<string, { library: Library; used: number; pulling: Promise<void> }>()

setInterval(() => {
  for (const [k, v] of kept) if (Date.now() - v.used > HOUR) kept.delete(k)
}, HOUR / 6).unref()

export async function libraryOf(person: Person): Promise<Library> {
  const { subject } = await person.session()
  let k = kept.get(subject)
  if (!k) kept.set(subject, (k = { library: new Library(), used: 0, pulling: Promise.resolve() }))
  k.used = Date.now()
  const { library } = k
  // One at a time: two pages at once must not add the same changes in a different order.
  k.pulling = k.pulling.catch(() => {}).then(() => pull(person, library))
  await k.pulling
  return library
}

async function pull(person: Person, library: Library): Promise<void> {
  let c: Changes
  // A new account's Chess comes in this language.
  const headers = { 'accept-language': person.languages }
  do library.add((c = await person.api<Changes>(`/v1/library/changes?since=${library.revision}`, { headers })))
  while (c.more)
}

type Patch = { id: string } & Record<string, unknown>

export async function saveChanges(person: Person, changes: { games?: Patch[]; sessions?: Patch[]; turns?: Patch[] }): Promise<void> {
  const { rejected } = await person.api<{ rejected: { kind: string; message: string }[] }>('/v1/library/changes', { json: changes })
  if (rejected.length) throw new Error(`Not saved: ${rejected.map((r) => `${r.kind}: ${r.message}`).join('; ')}`)
}
