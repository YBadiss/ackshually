import type { Words } from '../words.ts'

/** What the meeple says while the answer comes, read or heard: true whatever it is, and short (decision 2026-12-31-one-voice-photo-menu-api-address). */
const all = (t: Words): string[] => [
  t('Let me check.'),
  t('Hold on, I know this one.'),
  t('Give me a second.'),
  t('Ooh, good question.'),
  t('Flipping through the rulebook.'),
  t('Nobody touch anything.'),
  t('Hands off the board, I’m checking.'),
  t('Let’s see what the rules say.'),
  t('I read the rulebook so you don’t have to.'),
  t('One moment, this is serious.'),
  t('Let me settle this.'),
  t('Okay, everybody breathe.'),
  t('Someone’s about to be right.'),
  t('Ah, a classic.'),
  t('Don’t flip the table just yet.'),
  t('I was hoping someone would ask.'),
  t('No cheating while I look.'),
  t('Let me find the right page.'),
  t('Stay friends, I’m on it.'),
  t('Drumroll, please.'),
  t('Hmm, let me think.'),
  t('Checking the fine print.'),
  t('Place your bets.'),
  t('I live for this.'),
]

const shuffled = (lines: string[]): string[] => lines.map((l) => [Math.random(), l] as const).sort(([a], [b]) => a - b).map(([, l]) => l)
/** Fetched before they're needed. */
const AHEAD = 2

/** Each comes once before any is back. */
export class WaitingLines {
  private coming: string[]
  constructor(private readonly t: Words) {
    this.coming = shuffled(all(t))
  }

  get upcoming(): string[] {
    return this.coming.slice(0, AHEAD)
  }

  next(): string {
    const line = this.coming.shift()!
    // The one just said isn't among the next ones.
    if (this.coming.length < AHEAD) this.coming.push(...shuffled(all(this.t).filter((l) => l !== line && !this.coming.includes(l))))
    return line
  }
}
