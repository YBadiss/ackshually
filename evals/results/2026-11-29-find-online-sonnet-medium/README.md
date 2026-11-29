# Find Online (#57): search for official rulebooks

Question: does one Claude search (web search + web fetch, run by the server) find a game's official, current rulebook
PDFs, label add-ons right, flag old versions and refuse rehosts? Set: `questions/find-online.json`, 10 games (Root with
Riverfolk + Underworld, Azul, Power Grid Recharged, Dune: Imperium + Rise of Ix, Catan, Brass: Birmingham, Ticket to
Ride + USA 1910; no official PDF: Wingspan (Stonemaier links only a Dropbox folder), Kingdom Death: Monster (a paid
hardcover), and a made-up game). Official hosts and books were checked by hand on the publishers' pages.

Run: `ANTHROPIC_API_KEY=… node evals/find-online/run.ts --label sonnet-medium --download` (same code as
`POST /v1/rulebooks/search`; `--download` also fetches each ticked row through the server's guard and checks).
Every row below was checked by hand: [report.md](report.md).

| Run | Core rules | Add-ons | Old versions | Rehosts refused | Downloads | Median time | Median cost |
|---|---|---|---|---|---|---|---|
| **sonnet-5-5, effort medium (kept)** | **10/10** | **8/8** | **2/2** | **10/10** | 12/13 | 19 s | $0.16 |
| sonnet-5-5, effort medium (earlier run, same prompt minus the retailer line) | 10/10 | 8/8 | 2/2 | 10/10 | — | 19 s | $0.20 |
| sonnet-5-5, effort low (tuned prompt, 3 runs) | 9–10/10 | 7–8/8 | 1–2/2 | 9–10/10 | — | 14–18 s | $0.16 |

## Decision

- **Effort medium** (`SEARCH_EFFORT`). Low was unstable on the same prompt: in one run it put "Oct 2025" on the June 2022
  Law of Root URL, in another it skipped Rise of Ix after using its page reads, and once it called a retailer
  (fgbradleys.com) official. Medium costs a few cents more and isn't slower.
- **Prompt changes found by the eval** (`Server/src/find/prompt.ts`): read the publisher's page before answering
  (Catan's search results surfaced the archived 2020 rules as current); only the exact game (Azul returned the Azul Mini
  rulebook); check the URL's date against the version; a retailer isn't a distributor.
- **Engine fix found by the eval**: with dynamic filtering, server-tool inputs arrive whole in `content_block_start`,
  not as deltas; the stream reader had reset them to `{}` (Wingspan lost its search).
- **Downloads**: 12/13 ticked rows downloaded and matched their game. Rio Grande Games (Power Grid) is behind a
  Cloudflare bot challenge for every non-browser client: that row says "The site doesn't allow app downloads. Open it
  in Safari" and the app offers the link. Not worked around.
