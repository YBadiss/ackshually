# Mistral 5 Nano and Flash on M1 (2026-12-26, #136)

`questions/m1.json` (28 questions, 4 single books), run twice per model through `Engine/`'s OpenAI-compatible
provider: whole book as text (`--pages text`, no index or router), `--reasoning-effort low`. No Claude calls.

| | Nano (2 runs) | Flash (2 runs) | Sonnet 5.5, saved answers |
|---|---|---|---|
| Correct | 27/28 + 27/28 (1 unanswered, 1 wrong) | 27/28 (+1 partial) + 28/28 | 28/28 |
| Verdict median / p90 | 5.7 / 15.0 s | 11.4 / 21.9 s | 2.9 / 8.7 s |
| Step 1 median / p90 | 6.0 / 15.5 s | 12.0 / 22.5 s | 3.6 / 9.4 s |
| Step 1 ≤ 5 s | 18/55 | 2/56 | 19/28 |
| Quotes matched | 203/204 | 199/199 | 90/90 |
| Cost per question | $0.0010 | $0.0021 | $0.023 |

- **Grading**: by Claude Opus 5.6 in the Claude Code session, model names hidden and answers shuffled per question,
  against the verified expected answers. Not the usual `bench judge`: don't compare with other rows' scores (that
  judge gave the same Sonnet answers 25/28 +3 partial).
- **Sonnet** is `2026-11-28-engine-ts-vs-swift/live-ts`: another day, whole PDFs attached, mostly warm cache (shared
  with the Swift run). Its times and cost are a reference, not a same-day control.
- **Mistral timings** were taken with up to 8 requests in parallel, which may have slowed them.
- **Not fully correct**: `az-06` Nano run 1 (spent the 16,000-token limit reasoning, no answer), `az-06` Nano run 2
  (says five floor spaces and −11; the board has seven, −14: Azul p.2/p.5), `rt-02` Flash run 1 (verdict assumes the
  player is the Eyrie; the general case, Root p.5, is only in a branch).
- **Reasoning is the latency**: 1,500–2,200 output tokens per answer against Sonnet's ~550. These models accept only
  `low`, `high` or `max`; the default took 20 s (Nano) and 43 s (Flash) on `az-01`.
- **Attached PDFs** (`document_url`, one-off probe, 3 questions, low effort): step 1 at 14–63 s with upload, and wrong
  page numbers in 3 of 6 answers.
- **Not tested**: French, follow-up conversations beyond `pg-06`, several books, figure questions.

## Speeding it up (probe, same day)

Whole book as text, 8 M1 questions, 7–14 calls per option, options side by side. Small samples on a noisy API: a
second or two of difference means little.

| Option | Step 1 median / p90 | Outcome |
|---|---|---|
| Nano, effort low (baseline) | 7.1 / 10.5 s | first chunk 1.1 s, ~1,400 reasoning tokens, ~300 tokens/s |
| `prompt_cache_key` | 5.3 / 10.3 s | no more cache hits than the baseline (caching already happens without it); these answers reasoned less |
| `api.eu.mistral.ai` (+10%) | 9.8 / 22.2 s | no gain |
| "Think briefly" in the prompt | 6.3 / 12.3 s | reasoning barely shorter (~1,300 tokens) |
| Same, with `prompt_cache_key` | 7.0 / 8.2 s | no gain |
| `service_tier` (priority, 1.75× price) | – | `fast`: 403, needs an entitlement from Mistral; `auto` fell back to standard |
| Mistral Small 4, `reasoning_effort: none` | **2.8 / 3.9 s** | often wrong (`du-05` "Game ends immediately", `az-06` "Lose 8 points", `rt-03` "Yes") |

The wait is the reasoning, 4–5 s of it, which caching, region and priority don't shorten. Mistral 5 has no documented
way to turn it off or cap it, and predicted outputs aren't listed for these models
([features](https://docs.mistral.ai/inference/model-features)). Nano and Flash are in
[public preview](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview)
since 2026-12-17: worth a re-run if a no-reasoning setting appears.

**Conclusion: the default stays `claude-sonnet-5-5`.**

## Re-run

```sh
cd Engine
OPENAI_COMPAT_API_KEY=… npm run engine -- run --provider openai --base-url https://api.mistral.ai/v1 \
  --model mistral-5-nano --price 0.105,0.0125,0.30 --pages text --reasoning-effort low --budget 0.5
```
