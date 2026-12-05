import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compare } from './compare.ts'
import { dump } from './dump.ts'
import { outcomeKind } from './match/quoteMatcher.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

const usage = `usage (from Engine/):
  npm run engine -- dump [--swift DIR] [--out DIR]     outputs for the inputs of bench's engine-dump
                                                      (defaults ../evals/out/engine-swift, out/engine-ts)
  npm run engine -- compare [--swift DIR] [--ts DIR]   markdown report: Swift vs TS (writes <ts>/compare.md)
  npm run engine -- compare --live SWIFT_RUN,TS_RUN    two bench-format live runs side by side
  npm run engine -- match PDF PAGE "QUOTE"             one quote → highlight
  npm run engine -- render-diffs [--swift DIR] [--ts DIR]
                                                      crops where the engines disagree (red Swift, blue TS)
  npm run engine -- run [options]                      live eval through this engine (see src/run.ts)
  npm run engine -- index-eval build|recall|run [options]  rulebook index experiment (see src/indexEval.ts)
  npm run engine -- conv-eval check|run|judge|report   conversations with follow-ups (see src/convEval.ts)
  npm run engine -- ocr-eval [--lang eng]             scanned variants of Azul / Power Grid, OCR'd, vs the text PDFs`

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const cmd = args.shift()
const option = (name: string): string | undefined => {
  const i = args.indexOf(name)
  if (i < 0 || i + 1 >= args.length) return undefined
  return args.splice(i, 2)[1]
}
const swiftDir = (): string => resolve(option('--swift') ?? join(root, 'evals/out/engine-swift'))

switch (cmd) {
  case 'dump':
    await dump(root, swiftDir(), resolve(option('--out') ?? 'out/engine-ts'))
    break
  case 'compare': {
    const live = option('--live')
    if (live) {
      const { compareLive } = await import('./compareLive.ts')
      const [a, b] = live.split(',')
      console.log(compareLive(resolve(a!), resolve(b!)))
    } else {
      console.log(compare(root, swiftDir(), resolve(option('--ts') ?? 'out/engine-ts')))
    }
    break
  }
  case 'match': {
    const [pdf, page, quote] = args
    if (!pdf || !page || !quote) {
      console.log(usage)
      process.exit(1)
    }
    const rb = await RulebookIndex.open(new Uint8Array(readFileSync(pdf)))
    const o = rb.matcher.match(quote, Number(page))
    console.log(outcomeKind(o), JSON.stringify(o, null, 2))
    break
  }
  case 'render-diffs': {
    const { renderDiffs } = await import('./renderDiffs.ts')
    await renderDiffs(root, swiftDir(), resolve(option('--ts') ?? 'out/engine-ts'))
    break
  }
  case 'run': {
    const { run } = await import('./run.ts')
    await run(root, args)
    break
  }
  case 'index-eval': {
    const { indexEval } = await import('./indexEval.ts')
    await indexEval(root, args)
    break
  }
  case 'conv-eval': {
    const { convEval } = await import('./convEval.ts')
    await convEval(root, args)
    break
  }
  case 'ocr-eval': {
    const { ocrEval } = await import('./ocrEval.ts')
    await ocrEval(root, args)
    break
  }
  default:
    console.log(usage)
    process.exit(cmd ? 1 : 0)
}
