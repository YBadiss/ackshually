import type { TokenUsage } from './stream.ts'

// Port of Core's ModelPricing: USD per million tokens (first-party list prices, 2026-11). Cache write = 5-minute
// TTL (1.25× input); 1-hour writes cost 2× input.

const prices: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  'claude-fable-5-2': { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
}

export function costUSD(model: string, u: TokenUsage): number | null {
  let p = prices[model]
  if (!p) return null
  const prompt = u.inputTokens + u.cacheReadInputTokens + u.cacheCreationInputTokens
  if (model === 'claude-haiku-5-5' && prompt > 100_000) p = { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 }
  const m = 1_000_000
  return (
    (u.inputTokens * p.input) / m +
    (u.outputTokens * p.output) / m +
    (u.cacheReadInputTokens * p.cacheRead) / m +
    ((u.cacheCreationInputTokens - u.cacheCreation1hInputTokens) * p.cacheWrite) / m +
    (u.cacheCreation1hInputTokens * p.input * 2) / m
  )
}
