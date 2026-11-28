# Engine port: TypeScript (PDFium) vs Core (Swift, PDFKit)

Question: can the answer engine move to the server (for web and Android clients) without getting worse?
`Engine/` is a TypeScript port of Core's json evidence mode on PDFium (WebAssembly). This compares the two
engines on the same inputs.

## Offline: same inputs, no API calls ([offline-compare.md](offline-compare.md))

`bench engine-dump` and `npm run engine -- dump` produce the same outputs from both engines. The inputs are 11
rulebooks and 358 quotes (the matcher regression set plus every quote in the kept runs), with page selection for
the 28 M1 questions.

| | Core (Swift) | Engine (TS) |
|---|---|---|
| Quotes found | 355/358 | 358/358 |
| Quotes located (a spotlight, not the whole page) | 323 (90%) | 352 (98%) |
| Request body (system, schema, contents note, document, history, cache markers) | — | **byte-identical** |
| Page selection, same pages (k4 / k3n1) | — | 25/28 and 25/28, same recall (23/27, 22/27) |
| Parse 11 books + match 358 quotes, this Mac | 21.6 s + 3.0 s | 1.9 s + 0.04 s |

**Every disagreement was checked by eye** (83 crops, Swift outlined in red and TS in blue; images stay in the
git-ignored `Engine/out/`):

- Where both engines located a quote but in different places, TS sits on the quoted words and Swift is shifted
  or covers only part of the quote. This is PDFKit's geometry drift; `GlyphLocator` doesn't always recover from it.
- Where only TS located the quote, the TS placement is right.
- Four quotes Swift found no position for, or matched only as a partial, are found and placed correctly by TS:
  Root p.5 ("They do rule this clearing…"), Root p.24 ("It is not a warrior…"), Root p.12 and Azul p.6.
- Three quotes Swift located are deliberately not located by TS:
  - Root p.2: a player board drawn at 3.5 pt.
  - Root p.15: text hidden under the artwork, which Swift placed on unrelated words.
  - Power Grid p.6: a table drawn tiny on a card.

  TS refuses text under 5.5 pt and rotated text. A whole page is better than slivers.
- Only blemish seen: one stray box where the model's quote included the labels of an illustration (Root p.6).

**The regression set scores 37/53 for TS.** The 16 misses are expectation labels, not wrong placements:

- 12 entries expect `fragments` or `partial` because PDFKit interleaves sidebar lines into the text layer.
  PDFium's text is in reading order, so the same quotes match as one continuous run, in the right place.
- 3 entries expect `not_matched` where TS finds the text, and it is really there (checked).
- 1 entry expects "not located", and TS locates it correctly.

The set's expectations describe PDFKit's text layer. A TS engine would need its own expectations, re-checked by
hand.

**Text layer:** pages agree closely (mean word-pair similarity 0.94–1.0) except on Root's books (0.79–0.88). On
those, PDFium also returns text drawn inside illustrations (map labels, card text at 2–5 pt) that PDFKit skips:
up to 1.5× more characters on Root: Clockwork. Retrieval recall wasn't affected on M1, but Root's headings by font
size differ (Clockwork: 0.07 similarity). Worth a look before relying on them.

## Live: M1, 28 questions, `claude-sonnet-5-5`, json, effort low ([live-compare.md](live-compare.md))

Both run on 2026-11-28, graded by the same judge (`bench judge` for the TS run). Reports:
[live-swift](live-swift/report.md), [live-ts](live-ts/report.md).

| | Core (Swift) | Engine (TS) |
|---|---|---|
| Judge: correct / partial / incorrect | 24 / 4 / 0 | 25 / 3 / 0 |
| Cites an expected page | 27/27 | 27/27 |
| Answers with every quote matched | 25/28 | **28/28** |
| Quotes located (spotlight) | 77/88 (88%) | **89/90 (99%)** |
| Verdict median / p90 (s), warm + follow-ups | 3.6 / 7.0 | 3.2 / 8.2 |
| Step 1 median / p90 (s), warm + follow-ups | 4.4 / 7.3 | 4.0 / 8.8 |
| Cost, warm + follow-ups | $0.23 | $0.23 |

- **Same answers.** Same confidence on 27/28 questions and the same verdicts in substance. The three judge
  labels that differ are wording: pg-02 and rt-06 were graded partial for Swift and correct for TS, with the same
  ruling; az-01 TS says "costs you 1 point", which holds only with an empty floor line.
- **Latency is the model's, not the engine's.** Both engines send the same bytes; local work is milliseconds.
  The p90 difference is run-to-run noise: Azul and Dune ran about 20 minutes later for TS.
- **The two engines share the prompt cache.** Identical request bytes mean the same cache entry. Swift's first
  Power Grid question read the cache TS had just written ($0.008 instead of $0.14), and vice versa for Azul and
  Dune. So cold-question cost and latency here belong to whichever engine asked first; compare warm questions.
- **Highlights are ready with step 1.** The TS stream emits each evidence item's highlight right after it (at
  most 0.3 s after step 1 in this run). The app today matches on the device after the step arrives.

## Not covered

- Several books joined (`root-sets.json`) wasn't run live. The join is unit-tested: page map and the same bytes
  on every join.
- Page selection (`--pages auto`) wasn't run live. Selection was compared offline (above).
- Citations evidence mode: not ported (parked since M1).
