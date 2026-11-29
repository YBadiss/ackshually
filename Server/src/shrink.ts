import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'

// Big rulebooks (print-quality scans and art, often 50–150 MB) are shrunk once, when they reach the server (an upload
// or a Find Online download): only their images are subsampled and recompressed (MuPDF's `mutool clean`); fonts,
// text and page content are left as they are. The smaller copy is kept only when every page still reads the same
// words (text extraction, which search, page selection and highlights depend on), so a tool that mangles the text
// never reaches an answer. Ghostscript was tried first and rejected: it rewrites fonts and loses ligatures ("first"
// read "rst").

/** Rewrites a PDF; null when it couldn't (missing tool, error, timeout). */
export type Shrinker = (pdf: Uint8Array) => Promise<Uint8Array | null>

export interface MutoolOptions {
  /** The `mutool` binary: a MuPDF whose `mutool clean` has the image subsampling options (`--color-image-subsample-dpi`). */
  bin: string
  /** Images above 1.5× this resolution are subsampled to it. */
  dpi: number
  timeoutMs: number
  /** On Linux, mutool's memory cap (it decodes the images: ~375 MB for a 21 MB rulebook). Over it, mutool fails and
   *  the original is kept. 0 = no cap. */
  memoryBytes: number
}

/** The command that runs mutool. On Linux (the droplet: 1 GB of RAM, the server already ~400 MB) mutool gets a memory
 *  cap and is the first process the kernel kills when memory runs out, never the server. */
export function mutoolCommand(bin: string, args: string[], memoryBytes: number, platform = process.platform): [string, string[]] {
  if (platform !== 'linux' || memoryBytes <= 0) return [bin, args]
  // No core dump: it would hold the book's bytes (Ubuntu's MuPDF 1.27 segfaults on some books' images).
  const script = 'echo 1000 > /proc/self/oom_score_adj 2>/dev/null; ulimit -c 0; ulimit -v "$1" || exit 1; shift; exec "$@"'
  return ['/bin/sh', ['-c', script, 'sh', String(Math.floor(memoryBytes / 1024)), bin, ...args]]
}

/** `mutool clean` with image subsampling and JPEG recompression, one book at a time (memory), in a private
 *  temporary folder deleted when it ends. On disk, not in `/dev/shm`: that would take the server's RAM. */
export function mutoolShrinker(o: MutoolOptions): Shrinker {
  const dpi = `${Math.round(o.dpi * 1.5)},${o.dpi}`
  let last: Promise<unknown> = Promise.resolve()
  const one = (pdf: Uint8Array): Promise<Uint8Array | null> => {
    const run = last.then(() => shrinkOnce(pdf))
    last = run.catch(() => {})
    return run
  }
  const shrinkOnce = async (pdf: Uint8Array): Promise<Uint8Array | null> => {
    const dir = await mkdtemp(join(tmpdir(), 'ackshually-shrink-'))
    try {
      const input = join(dir, 'in.pdf')
      const output = join(dir, 'out.pdf')
      await writeFile(input, pdf, { mode: 0o600 })
      // prettier-ignore
      const args = [
        'clean', '-gggg', '-z', '-f', '-i', '-Z',
        '--color-image-subsample-method', 'bicubic', '--gray-image-subsample-method', 'bicubic',
        '--color-image-subsample-dpi', dpi, '--gray-image-subsample-dpi', dpi,
        '--color-image-recompress-method', 'jpeg:80', '--gray-image-recompress-method', 'jpeg:80',
        input, output,
      ]
      const [cmd, argv] = mutoolCommand(o.bin, args, o.memoryBytes)
      const ok = await new Promise<boolean>((resolve) => {
        execFile(cmd, argv, { timeout: o.timeoutMs, killSignal: 'SIGKILL', maxBuffer: 1 << 20 }, (e) => resolve(!e))
      })
      return ok ? new Uint8Array(await readFile(output)) : null
    } catch {
      return null
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
  return one
}

export interface ShrinkOptions {
  shrinker: Shrinker | null
  /** Only PDFs bigger than this are shrunk. */
  aboveBytes: number
  /** Parses a PDF (the engine's cache, so the kept copy is parsed once). */
  parse: (pdf: Uint8Array) => Promise<RulebookIndex>
}

export interface Shrunk {
  pdf: Uint8Array
  rulebook: RulebookIndex
  /** For the log: what happened, and the sizes. */
  outcome: 'small' | 'off' | 'failed' | 'no gain' | 'text changed' | 'shrunk'
}

/** Kept only when it saves at least this share of the bytes. */
const minSaving = 0.1

const compact = (s: string): string => s.replace(/\s+/g, '')

/** The same pages with the same words (whitespace aside). */
export function sameText(a: RulebookIndex, b: RulebookIndex): boolean {
  return a.pageCount === b.pageCount && a.pageTexts.every((t, i) => compact(t) === compact(b.pageTexts[i]!))
}

/** `pdf` (already parsed as `rulebook`), or its shrunk copy when that is smaller and reads the same. */
export async function shrinkPDF(pdf: Uint8Array, rulebook: RulebookIndex, o: ShrinkOptions): Promise<Shrunk> {
  const original = (outcome: Shrunk['outcome']): Shrunk => ({ pdf, rulebook, outcome })
  if (pdf.length <= o.aboveBytes) return original('small')
  if (!o.shrinker) return original('off')
  const out = await o.shrinker(pdf)
  if (!out) return original('failed')
  if (out.length > pdf.length * (1 - minSaving)) return original('no gain')
  let parsed: RulebookIndex
  try {
    parsed = await o.parse(out)
  } catch {
    return original('failed')
  }
  if (!sameText(rulebook, parsed)) return original('text changed')
  return { pdf: out, rulebook: parsed, outcome: 'shrunk' }
}
