import { costUSD } from './answer/pricing.ts'
import { conversations, type Game, loadDoc, type TurnRecord } from './convEval.ts'
import { claudeJSON } from './index/claudeJSON.ts'

// conv-eval's judge: one call per conversation, every turn graded with the turns before it, against the books'
// whole text. The books are one cached block, so grading a run costs a fraction of sending each answer's pages.

const schema = {
  type: 'object',
  properties: {
    turns: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, reason: { type: 'string' }, label: { type: 'string', enum: ['correct', 'partially_correct', 'incorrect'] } },
        required: ['id', 'reason', 'label'],
        additionalProperties: false,
      },
    },
  },
  required: ['turns'],
  additionalProperties: false,
}

const system =
  "You grade a board-game rules assistant, turn by turn, against the expected rulings and the rulebooks' text below.\n" +
  '"correct": same outcome for the situation asked (wording may differ; extra correct detail is fine).\n' +
  '"partially_correct": right direction but misses or gets wrong an important condition or exception, or only gives ' +
  'the right answer as a branch.\n' +
  '"incorrect": different outcome, or claims the rulebook says something it does not.\n' +
  'Check every extra claim (steps, branches) against the rulebooks: a claim they support is fine even if the expected ' +
  'ruling does not mention it; a claim they contradict or do not contain is an error (the text may be scrambled by ' +
  'layout: read generously). A detail the question did not ask for is not a miss.\n' +
  'If the expected ruling says the rulebook does not cover it, an answer that clearly says so is correct.\n' +
  'Read each question with the turns before it (who "I", "they", "it" are). Books and answers may be in French: judge ' +
  'the meaning. Reasons: one short sentence.'

const turnText = (r: TurnRecord): string => {
  const a = r.answer
  if (!a) return `## Turn ${r.id}\nQuestion: ${r.question}\nAssistant: (no answer)`
  return [
    `## Turn ${r.id}`,
    `Question: ${r.question}`,
    `Expected ruling: ${r.expectedVerdict}`,
    `Assistant verdict: ${a.verdict} (${a.confidence})`,
    ...a.steps.map((s, i) => `Step ${i + 1}: ${s.text}`),
    ...a.branches.map((b) => `If ${b.condition}: ${b.verdict}`),
    ...(a.assumptions.length ? [`Assumes: ${a.assumptions.join('; ')}`] : []),
  ].join('\n')
}

/** Grades the turns of `recs` that have an answer and no grade yet (in place). Returns the cost. */
export async function judgeTurns(root: string, key: string, recs: TurnRecord[], games: Game[], model: string): Promise<number> {
  let cost = 0
  for (const g of games) {
    const queue = conversations({ games: [g] })
      .map((c) => recs.filter((r) => c.turns.some((t) => t.id === r.id)).sort((x, y) => x.turn - y.turn))
      .filter((rs) => rs.some((r) => r.answer && !r.judge))
    if (!queue.length) continue
    const d = await loadDoc(root, key, g)
    const book = d.index.excerptText(Array.from({ length: d.rulebook.pageCount }, (_, i) => i + 1), g.name)
    const grade = async (turns: TurnRecord[]): Promise<void> => {
      const r = await claudeJSON<{ turns: { id: string; label: string; reason: string }[] }>(
        { apiKey: key, baseURL: 'https://api.anthropic.com', anthropicVersion: '2026-10-21', timeoutMs: 180_000 },
        {
          model,
          max_tokens: 8000,
          system: [{ type: 'text', text: system }, { type: 'text', text: book, cache_control: { type: 'ephemeral' } }],
          output_config: { effort: 'low', format: { type: 'json_schema', schema } },
          messages: [{ role: 'user', content: `${turns.map(turnText).join('\n\n')}\n\nGrade every turn.` }],
        },
      )
      cost += costUSD(r.model, r.usage) ?? 0
      for (const t of r.value.turns) {
        const rec = turns.find((x) => x.id === t.id)
        if (rec?.answer) rec.judge = { label: t.label, reason: t.reason, model: r.model }
      }
    }
    // The first call writes the book to the cache; the others read it.
    await grade(queue.shift()!)
    const worker = async (): Promise<void> => {
      for (let c = queue.shift(); c; c = queue.shift()) await grade(c).catch((e) => console.error(`judge failed: ${String(e).slice(0, 200)}`))
    }
    await Promise.all([worker(), worker(), worker()])
  }
  return cost
}
