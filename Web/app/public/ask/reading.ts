import type { Words } from '../words.ts'

/** The books in play that can't be asked about yet: still being read, or one that couldn't be. */
export type Reading = { pages: number; seconds: number; scans: { of: number; done: number } } | { failed: { id: string; title: string } }

/** Looks again this often. */
const LOOK_EVERY_MS = 2000
/** More pages than this is worth a remark. */
const LONG = 80

/** Said one after the other, every few seconds: a long book takes a minute or two. */
const asides = (t: Words): string[] => [
  t('So far, so good.'),
  t('Ooh, a table.'),
  t('Who wrote this? I love it.'),
  t('I’m not skipping the fine print.'),
  t('Wait, you can do that?'),
  t('This will settle so many arguments.'),
]

/** What the meeple says while it reads. `line`: how many it has said already. */
export function readingWords(r: Reading, line: number, t: Words): { text: string; hint: string } {
  if ('failed' in r) return { text: t('I couldn’t read “%@”.', r.failed.title), hint: t('Give me another go at it.') }
  const first = r.pages > LONG ? t('%@ pages! Let me read it first.', r.pages) : t('Let me read the rules first.')
  const said = asides(t)
  const scans = r.scans.done < r.scans.of && r.scans.of > 2 ? `${t('Scanned pages: %@ of %@.', r.scans.done, r.scans.of)} ` : ''
  return { text: line ? said[(line - 1) % said.length]! : first, hint: `${scans}${timeLeft(r.seconds, t)} ${t('Only this once.')}` }
}

function timeLeft(seconds: number, t: Words): string {
  if (seconds <= 20) return t('A few seconds left.')
  if (seconds <= 50) return t('Less than a minute left.')
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1 ? t('About a minute left.') : t('About %@ minutes left.', minutes)
}

/** Follows the reading until there is nothing left to read. */
export class ReadingWatch {
  private next: ReturnType<typeof setTimeout> | undefined
  /** It was read while this page was open. */
  justDone = false

  constructor(
    public now: Reading | null,
    private readonly server: { reading(): Promise<Reading | null>; readAgain(): Promise<Reading | null> },
    private readonly changed: () => void,
    private readonly every = LOOK_EVERY_MS,
  ) {}

  start(): void {
    this.stop()
    if (this.now && !('failed' in this.now)) this.next = setTimeout(() => void this.look(() => this.server.reading()), this.every)
  }

  stop(): void {
    clearTimeout(this.next)
  }

  async again(): Promise<void> {
    await this.look(() => this.server.readAgain())
  }

  private async look(ask: () => Promise<Reading | null>): Promise<void> {
    this.stop()
    try {
      this.now = await ask()
      this.justDone = !this.now
    } catch (e) {
      console.info(e) // No connection: what it said stands, and it looks again.
    }
    this.changed()
    this.start()
  }
}
