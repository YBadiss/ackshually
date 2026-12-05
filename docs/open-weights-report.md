# Open-weight models for answers: desk research (2026-12-05)

**Question.** Can a hosted open-weight model give Sonnet-level rules answers at Haiku prices? Only on-demand,
pay-per-token APIs count: we don't run inference ourselves.

**Short answer (desk research only, no answers run yet).** Probably not. **Haiku 5.5 is already the price floor.**
The best open-weight model you can rent cheaply (DeepSeek V4.1 Flash) costs about the same per answer as Haiku,
1.5–2× more on most hosts. On the only broad independent benchmark it scores *below* Haiku, not near Sonnet. The
open-weight models that come close to Sonnet are either priced like Sonnet (Kimi K3.1 Pro, whose weights aren't
even released yet) or closed (Qwen4 Max). None of them reads PDFs, so every book would have to take the text path,
which today still needs Claude (the Haiku page router and figure notes). Stage 2 (live evals) is wired but has not
run: it needs a provider key (§7).

Prices move weekly in this market. Every price below was read on **2026-12-05** from the page cited, and is in USD
per million tokens.

## 1. What an answer needs (our baseline)

From `Engine/` and [evals/results](../evals/results/README.md):

- **Contract.** One JSON object streamed in a fixed key order: `restated_question`, `verdict`, `confidence`,
  `steps`, `branches`, `assumptions`, `needs_web` (`Engine/src/answer/prompts.ts`). The app shows the verdict and
  each step as they arrive, so streaming **with** the key order matters, not just valid JSON at the end.
- **Evidence.** Every step cites a page and a 5–30-word quote copied verbatim. Highlights depend on it: the quote is
  matched against the page's text layer and spotlit in the PDF. Figures get a normalised `box` instead.
- **Language.** French or English answers (#102). Quotes stay in the book's language, never translated.
- **Rules reading.** Includes table-talk nicknames ("the cats", "my guys walk"). The index path adds a game
  glossary and a note on first-person examples (rt-03).
- **Speed.** The verdict and first step within about 5 s.
- **Two paths today.** (a) One book that fits goes to Claude as the **PDF**, cached for an hour (`singleBookAsPDF`,
  on by default since the [rulebook index](../evals/results/2026-11-30-rulebook-index/README.md): as text, rt-03
  was wrong 4/4). (b) Several books, or a big one, take the **routed text path**: a Haiku router picks pages from
  the book index, the pages go as text with Haiku-written picture notes, and a not_covered answer retries with the
  PDF.
- **Accuracy so far.** M1 (28 questions, PDF path): Sonnet 27/28, Haiku 25/28 +3 partial. Root with all 8 books
  (17 questions, index path): Sonnet 13/17 +2 partial after hand-check, $0.044 per question.

**Token profile.** An answer reads 24–65k input tokens, mostly cached after the first question, and writes
500–1,000 output tokens.

## 2. Candidate models (late 2026)

The open-weight families that matter now are Chinese labs' mixture-of-experts models (DeepSeek, Moonshot/Kimi,
Zhipu/GLM, MiniMax, Qwen), plus Mistral and NVIDIA Nemotron. Meta's Llama line has stalled. Only the
"Flash"-class models (small active parameter counts) are priced anywhere near Haiku. The large ones are priced
between Haiku and Sonnet, or at Sonnet.

[Artificial Analysis Intelligence Index v5](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
(published 2026-10-27) and its [leaderboard](https://artificialanalysis.ai/leaderboards/models) (read 2026-12-05)
are the one broad benchmark that scores both the Claude models and these. It leans on agentic and coding work, not
reading comprehension, so it is a rough guide for us:

| Model | Weights | AA Index v5 | Cheapest serverless list price (in / cached / out) | Notes |
|---|---|---|---|---|
| Claude Sonnet 5.5 (max) | closed | **55** | $2 / $0.10 / $10 | Our default (we run effort `low`) |
| Kimi K3.1 Pro | **not yet released** | 46–47 | $2.00 / $0.20 / $10 | The best "open" model costs exactly as much as Sonnet |
| Qwen4 Max | closed (passthrough to Alibaba) | 43 | $1.50 / $0.075 / $4.50 | Not open weights; off when Together's zero data retention is on |
| **Claude Haiku 5.5 (max)** | closed | **36–37** | **$0.10 / $0.01 / $0.50** | Above 100k-token prompts: $0.50 / $2.50 |
| **DeepSeek V4.1 Flash 1017 (max)** | MIT | **32** | $0.30 / $0.006 / $1.20 (DeepInfra: $0.14 / $0.004 / $0.42 on promotion) | Best released-weight model on the index; 1M context |
| GLM-5.3 (max) | open | 32 | $1.40 / $0.26 / $4.40 (DeepInfra $0.56 / $0.125 / $2.50) | 14× Haiku's input price for Haiku-or-lower scores |
| MiniMax M3.1 Flash | open | 29 | $0.15 / $0.015 / $0.60 | |
| GLM-5.3 Flash (max) | open | 28 | $0.15 / $0.03 / $0.50 | |
| Mistral Large 4 (high) | weights promised | 26 | $0.70 / $0.07 / $2.10 (Mistral) | EU endpoints at +10% |
| DeepSeek V4 Pro 0813 (max) | MIT | 23 | $1.30 / $0.10 / $2.60 | Superseded by V4.1 Flash |
| gpt-oss-120b (high) | Apache 2.0 | 4 | $0.33 / – / $0.71 (Groq) | Fast (500–3,000 tok/s on Groq/Cerebras), far too weak |

**Which sizes matter.**
- *Price-matched to Haiku:* DeepSeek V4.1 Flash (about 550B total parameters, small active set), MiniMax M3.1
  Flash and GLM-5.3 Flash. All three score below Haiku.
- *Quality-matched to Sonnet:* nothing with released weights. Kimi K3.1 Pro is the nearest at 46–47 vs 55, at
  Sonnet's list price.
- Dense 27–32B models (Qwen 3.8 27B, Nemotron) are cheap and very fast on Groq/Cerebras but well below Haiku.

**Two caveats.**
1. AA runs these models with reasoning at *max*. We need reasoning off or minimal for latency, and that usually
   costs open models more accuracy than it costs Claude at effort `low`. Only our eval can say.
2. Our task is mostly careful reading plus exact copying, which flatters smaller models less than the index
   suggests (quotes) and perhaps more (no agentic tool loops). Again, only our eval can say.

## 3. On-demand providers

All read on 2026-12-05. "ZDR": zero data retention, meaning prompts are not stored after the request.

| Provider | Relevant models (in / cached / out) | Prompt caching | Streaming + JSON schema | Data & training | EU hosting |
|---|---|---|---|---|---|
| [Fireworks](https://docs.fireworks.ai/serverless/pricing) | DeepSeek V4.1 Flash $0.30 / $0.006 / $1.20; GLM-5.3 $1.40 / $0.26 / $4.40; GLM-5.3 Flash $0.15 / $0.03 / $0.50; MiniMax M3 $0.30 / $0.06 / $1.20; Kimi K3.1 Pro $2 / $0.20 / $10 | Automatic, on by default; default 50% off, per model up to 98% (V4.1 Flash) | Yes; `response_format: json_schema` (grammar-constrained, turns reasoning output off) | [Not stored for open models by default](https://docs.fireworks.ai/guides/security_compliance/data_handling), only in memory (caches for minutes); enterprise ZDR switch. Training not mentioned | Not on serverless; "(US)" variants cost +50% |
| [Together](https://docs.together.ai/docs/serverless/models) | DeepSeek V4.1 Flash $0.30 / $0.006 / $1.20; MiniMax M3.1 Flash $0.15 / $0.015 / $0.60; GLM-5.3 $1.40 / $0.26 / $4.40; Kimi K3.1 Pro $2 / $0.20 / $10 | [Automatic on selected models](https://docs.together.ai/docs/inference/pricing), "best-effort and short-lived" | Yes, structured outputs on every model listed | [New orgs start with ZDR on](https://docs.together.ai/docs/privacy-and-security); storage and training are separate opt-ins | US-only option (+25%); EU only via dedicated or VPC deployments |
| [DeepInfra](https://deepinfra.com/pricing) | DeepSeek V4.1 Flash $0.14 / $0.004 / $0.42 (30% off, end date not stated); GLM-5.3 $0.56 / $0.125 / $2.50 (38% off); GLM-5.3 Flash $0.15 / $0.03 / $0.50 | Cached rates listed per model | OpenAI-compatible | [In memory only, no training](https://docs.deepinfra.com/account/data-privacy) | Not stated |
| [Mistral](https://docs.mistral.ai/inference/pricing) | DeepSeek V4.1 Flash 1017 $0.30 / $0.007 / $1.20; GLM-5.3 $1.40 / $0.14 / $4.40; GLM-5.3 Flash $0.15 / $0.03 / $0.50; Mistral Large 4 $0.70 / $0.07 / $2.10 | Cached rates listed | OpenAI-style API | European company | **EU endpoints, +10%** ("supported models", list not given) |
| [Scaleway](https://www.scaleway.com/en/pricing/model-as-a-service) | DeepSeek V4.1 Flash 1017 €0.60 / €0.12 / €1.80; GLM-5.3 €1.80 / €5.50 | Cached rate listed | OpenAI-compatible | European company | **Paris, guaranteed EU** |
| [DeepSeek API](https://api-docs.deepseek.com/quick_start/pricing) | V4.1 Flash: peak $0.30 / $0.006 / $1.20, off-peak half; V4 Pro $1.32 / $0.044 / $3.96 peak | [Automatic, on disk](https://api-docs.deepseek.com/guides/kv_cache), hours to days | JSON output | [Stored in the PRC](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html); training listed as a purpose | No. **Rule out** |
| [Groq](https://console.groq.com/docs/models) | gpt-oss-120b $0.33 / $0.71; Qwen 3.8 27B $0.80 / $4.00 (preview) | Not listed | Yes | – | – |
| [Cerebras](https://inference-docs.cerebras.ai/models/overview) | gpt-oss-120b, Qwen 3.8 27B (~1,850–3,000 tok/s) | Not listed | – | – | – |
| [OpenRouter](https://openrouter.ai/docs/faq) | Pass-through prices, no inference markup; 5.5% fee on card top-ups | Depends on provider | OpenAI-compatible | [Per-request ZDR filter](https://openrouter.ai/docs/features/privacy-and-logging) | `eu.openrouter.ai` on Business/Enterprise plans |
| Bedrock / Vertex model gardens | Bedrock: [Kimi K3](https://aws.amazon.com/jp/blogs/machine-learning/introducing-kimi-k3-on-amazon-bedrock/) (first open model with prompt caching there), DeepSeek V3.2 $0.74 / $2.22; Vertex: DeepSeek V3.x, Qwen3, GLM 5, Kimi K2 | Kimi K3 only (Bedrock) | Yes | AWS/Google terms (no training) | Regional, but these models are mostly US/global profiles and **a generation behind** (no V4.1 Flash) |

**Latency.** I found no comparable published number. Artificial Analysis lists time to first answer token for
DeepSeek V4.1 Flash at 21–135 s across 15 hosts
([providers page](https://artificialanalysis.ai/models/deepseek-v4-1-flash/providers)), but that is with
reasoning at max. With JSON-schema output, reasoning is off on Fireworks, and time to first token on a cached 30k
prompt should be around a second, but that is unmeasured. Stage 2 measures step 1.

## 4. Gaps

1. **No PDFs.** None of these APIs takes a PDF document block (Claude does). Our single-book path sends the PDF, so
   an open model would have to answer **every** book on the text path. That changes three things:
   - *Text-only reading.* The index report found that, as text, rt-03 ("can my guys walk from a spot the cats own")
     was read from the wrong player's side 4/4 with Sonnet. The first-person "voice" note added since targets
     exactly that, but it is unproven on another model.
   - *Figures.* Diagrams, card layouts and tile pictures only reach the model as Haiku's picture notes, written
     once per book at upload. Evidence boxes for figures (`box`) can't be produced from text, so figure highlights
     are lost.
   - *No PDF retry.* The not_covered retry sends the PDF, so it would have to go to Claude (a mixed path) or be
     dropped.
2. **The text path still needs Claude.** The book index and picture notes (Haiku, reading the PDF at upload), the
   game glossary (Sonnet) and the page router (Haiku, per question) are Claude calls. Switching the answer model
   keeps the Anthropic account and adds a second vendor. It doesn't replace one.
3. **The contract holds mechanically.** Fireworks, Together and Mistral enforce JSON schemas with a grammar, and
   our schema has `additionalProperties: false` and an explicit property order (the order the model emits fields,
   and so the order the app streams them). Whether the *quotes* are verbatim is the real risk: smaller models
   paraphrase. Only the eval shows it.
4. **Caching works differently.** Open-model caches are automatic prefix caches with no write premium and no
   guaranteed lifetime ("best effort", minutes on Fireworks/Together). Our 1-hour Claude cache, which keeps a game
   night's follow-ups cheap across 5–60 min gaps, has no equivalent. A follow-up after a long gap pays full input
   again. At these prices that's a fraction of a cent, so it matters little for cost and more for latency.
5. **French.** All the candidates are multilingual. DeepSeek and Qwen are weakest on French register. Unmeasured.

## 5. Cost per answer

Assumptions: first question on a book = context uncached (Claude: 1-hour cache write, 2× input) + 800 output
tokens. Follow-up = context cached + 1,500 new input tokens (question, new pages) + 800 output tokens. Context of
24k or 65k tokens. The text path adds a Haiku router call (~$0.0005) for every model. List prices from §3,
computed 2026-12-05.

| Model · host | First question (24k – 65k) | Follow-up (24k – 65k) | vs Haiku follow-up |
|---|---|---|---|
| Claude Sonnet 5.5 | $0.104 – 0.268 | $0.013 – 0.018 | 15–17× |
| **Claude Haiku 5.5** | **$0.005 – 0.013** | **$0.0008 – 0.0012** | 1× |
| DeepSeek V4.1 Flash · Fireworks / Together / DeepSeek | $0.008 – 0.021 | $0.0016 – 0.0018 | 1.5–2× |
| DeepSeek V4.1 Flash · DeepInfra (promo) | $0.004 – 0.009 | $0.0006 – 0.0008 | 0.7× |
| DeepSeek V4.1 Flash · Mistral EU | $0.009 – 0.023 | $0.0017 – 0.0021 | 1.8–2× |
| DeepSeek V4.1 Flash · Scaleway Paris | $0.016 – 0.040 | $0.005 – 0.010 | 6–8× |
| MiniMax M3.1 Flash · Together | $0.004 – 0.010 | $0.0011 – 0.0017 | 1.4× |
| GLM-5.3 Flash | $0.004 – 0.010 | $0.0013 – 0.0026 | 1.6–2× |
| GLM-5.3 · Fireworks / Together | $0.037 – 0.095 | $0.012 – 0.023 | 15–19× (Sonnet's price) |
| Kimi K3.1 Pro | $0.056 – 0.138 | $0.016 – 0.024 | 20× (Sonnet's price) |

Cost is not where an open model could win: the cheap ones land within ±2× of Haiku, a fraction of a cent per
answer either way. The case would have to be **quality**: Sonnet's rulings at roughly Haiku's price. On the
benchmark evidence the price-matched models are below Haiku, not above it.

## 6. Shortlist for stage 2

1. **DeepSeek V4.1 Flash (1017) on Fireworks.** The best released-weight model on the index, priced near Haiku,
   prompts not stored, automatic cache at 98% off. If anything meets the bar, this does. The same model is on
   Mistral's EU endpoint (+10%) for a production trial, so the eval result carries over.
2. **GLM-5.3 on Fireworks.** The other top released-weight model, at about 14× Haiku's input price. It tests
   whether a bigger open model buys rulings quality that Haiku lacks. If it doesn't beat Haiku, nothing open does.
3. (Control) **Haiku 5.5 on the same text path** (`--pages index-text`), so the comparison isn't PDF vs text.

Left out: Kimi K3.1 Pro (Sonnet's price, weights unreleased), Qwen4 Max (closed), gpt-oss and the 27B models (far
below Haiku), DeepSeek's own API (data stored in the PRC).

## 7. Stage 2: wired, not run

`npm run engine -- run` takes an OpenAI-compatible provider (`Engine/src/answer/openai.ts`): ClaudeProvider builds
the same request, the transport translates it to `/chat/completions` (system prompt, turns, `response_format:
json_schema`, `stream_options.include_usage`), and the streamed text goes through the same incremental JSON
assembler, so step-1 timing, quote matching and the judge are unchanged. A request with a PDF fails on purpose.
The app and server paths are untouched (the transport is only used when `openai` is set in the config).

```sh
cd Engine
# Haiku control on the text path
ANTHROPIC_API_KEY=… npm run engine -- run --model claude-haiku-5-5 --pages index-text --questions questions/m1.json
# An open model (the router and index still use ANTHROPIC_API_KEY)
ANTHROPIC_API_KEY=… OPENAI_COMPAT_API_KEY=… npm run engine -- run --provider openai \
  --base-url https://api.fireworks.ai/inference/v1 --model accounts/fireworks/models/deepseek-v4p1-flash \
  --price 0.30,0.006,1.20 --pages index-text --questions questions/m1.json --budget 3
(cd ../evals && swift run -c release bench judge out/<run dir>)
```

`--budget` stops before the next question once answers + router calls reach it, and each line prints the run's
running cost. Planned runs: M1 (28) and `root-all.json` (17) for each shortlisted model and the Haiku control, then
`m1-fr.json` for French and `root-followups.json` once it lands. Estimated spend: about $3–4 at Fireworks,
about $1.5 at Anthropic (judge about $0.2 per run, plus router and Haiku control). The book indexes and glossaries
are already cached, so they cost nothing to rebuild.

**Blocked on:** a Fireworks API key (prepaid credit of $10 also caps the spend), and an `ANTHROPIC_API_KEY` in the
shell (judge, router, Haiku control).

## 8. Recommendation (so far)

**Not worth it, on the desk evidence. Confirm with one stage-2 run before closing.** If DeepSeek V4.1 Flash on the
text path beats the Haiku control on M1 + Root *and* matches its quote rate, the trial would be: V4.1 Flash on
Mistral's EU endpoint as the cheap first tier of the Haiku→Sonnet escalation, text path only, Claude keeping the
index, the router and the PDF retry. Otherwise keep Haiku as the cheap tier.

Risks if we did it anyway:

- **Quotes.** Verbatim copying is where smaller models slip, and every paraphrase is a lost highlight.
- **JSON.** Grammar enforcement makes the shape safe. Truncation (`finish_reason=length`) and empty fields remain
  possible.
- **Latency.** Unmeasured. Reasoning must stay off; some hosts ignore the switch (reported for DeepSeek on NVIDIA's
  API).
- **Privacy.** Fireworks, Together and DeepInfra don't store prompts. The rulebook pages sent are copyrighted text,
  and the user's question is personal data under GDPR, which favours Mistral's or Scaleway's EU hosting. Never the
  DeepSeek API.
- **Provider churn.** Model IDs get deprecated within weeks (V4.1 Flash already points to "1017"), promotional
  prices end, and serverless catalogues drop models without notice. Our Claude path is pinned by contract; this
  wouldn't be.
- **Two vendors.** The text path still needs Claude for the index and router, so this adds a dependency rather than
  replacing one.
