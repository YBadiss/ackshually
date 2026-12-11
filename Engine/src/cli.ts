import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { outcomeKind } from './match/quoteMatcher.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

const usage = `usage (from Engine/):
  npm run engine -- match PDF PAGE "QUOTE"             one quote → highlight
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

switch (cmd) {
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
