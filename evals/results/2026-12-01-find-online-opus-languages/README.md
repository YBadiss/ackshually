# Find Online in the players' language, Sonnet vs Opus (#102)

Question: with the search taking a language (the device's, or the one picked next to the query), does it find the
official books in that language, still list the original-language ones, and is Opus worth switching to? Set:
`questions/find-online.json`, the 10 searches of [find-online-sonnet-medium](../2026-11-29-find-online-sonnet-medium/README.md)
in English plus 3 new ones: Azul in French and in German (Next Move's own pages link both PDFs), Catan in German
(catan.de, 2025 edition current, 2022 in the archive). Each new expectation was checked by hand on 2026-12-01 (see
`checked` in the set). Same prompt for both models (`Server/src/find/prompt.ts` after #102), effort medium, both
runs on 2026-12-01 with `--download`.

Run: `ANTHROPIC_API_KEY=… node evals/find-online/run.ts --label opus-medium --model claude-opus-5-5 --download`
(and `--model claude-sonnet-5-5`). Both were re-scored with `--rescore` after one fix to the set: Catan in German
also comes from Kosmos's shop CDN (the same 2025 file as catan.de), and an add-on pattern matched digits in that URL.

| Run | Core rules | Add-ons | Old versions | Rehosts refused | Downloads | Time / search (median, p90) | Cost / search (median, mean) |
|---|---|---|---|---|---|---|---|
| **opus-5-5, medium (kept)** | **13/13** | **11/11** | **3/3** | **13/13** | 19/20 | 30 s, 39 s | $0.40, $0.41 |
| sonnet-5-5, medium | 12/13 | 11/11 | 3/3 | 13/13 | 16/17 | 23 s, 30 s | $0.19, $0.20 |
| French and German searches only: opus | 3/3 | — | 1/1 | 3/3 | 6/6 | 39 s | $0.63, $0.54 |
| French and German searches only: sonnet | 2/3 | — | 1/1 | 3/3 | 4/4 | 26 s | $0.22, $0.25 |

Reports: [report-opus.md](report-opus.md), [report-sonnet.md](report-sonnet.md) (every row, hand-checked).

## What the language search does

- **Azul in French**: both models list the French rulebook first, then the English one, both on the publisher's CDN
  and both downloadable; each row carries its language, so the app ticks the French one and marks the English one.
- **Azul in German**: Opus finds "Azul Spielanleitung" (Next Move's German PDF) plus the English book. **Sonnet
  missed it** and wrote "No official German PDF found" on the English row, although the publisher's German page links
  it: the one fail of the comparison.
- **Catan in German**: Opus lists catan.de's 2025 "Das Spiel" manual as current and the 2022 manual and almanac as
  older versions, plus an English book. Sonnet found the same 2025 file on kosmos.de. One Opus slip, not scored: the
  English row it adds is the 2020 "Game Rules & Almanac", marked current, while catan.com's current English book is
  the 2025 one (the English Catan search gets this right).
- The English searches are unchanged by the new prompt line (10/10 core for both, as on 2026-11-29).

## Decision

- **Search model: Opus 5.5** (`SEARCH_MODEL` default `claude-opus-5-5`, effort medium), as the owner asked: it is
  the only one that found every book in the asked language. It costs about **2× per search** ($0.40 vs $0.19 median;
  $0.63 vs $0.22 for the French and German searches, which take more reading) and is **~7 s slower** (30 vs 23 s
  median). Searches are rare (once per game added), so the cost is small next to answers.
- The one download that fails for both is Rio Grande (Power Grid), still behind a Cloudflare bot check: the row
  offers Safari, as before.
