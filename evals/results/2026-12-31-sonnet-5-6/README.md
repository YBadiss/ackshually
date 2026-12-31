# Sonnet 5.6 against 5.5, with the prompt for setup, points and "I need more"

Real calls, effort `low`, the prompt of #195. Raw records next to this file; checks by code (`expect`), rulings by the judge and then read by hand.

| Set | Sonnet 5.5 (live until now) | Sonnet 5.6 | Opus 5.6 |
|---|---|---|---|
| Rulings, `m1.json` (28) | 28 | 28 | |
| Hard Root rulings, 8 books, `root-all.json` (8) | 6: one wrong, one leaves the tie open | **8** | |
| Setup, points in words, "I need more", spoken, French, `kinds.json` (15) | 15 | 15 | |
| Azul photos (6) | 4 (with closer looks) | **6** | 6 |
| Harmonies photos (11) | the real table: 66, 69, 70, 71; one empty, two timeouts | **11** (75, the real score) | 11 |
| Output tokens per ruling, mean | 518 | 660 | |
| Cost per ruling, book already cached | $0.009 | $0.011 | |

- The judge marked 6 M1 answers down (2 for 5.5, 4 for 5.6; 1 "incorrect"). Read by hand, every ruling is right: it disliked extra details, which were correct.
- **Closer looks at the photo are gone.** On 5.5 each round sent the book again: up to 2 minutes, and no better. 5.6 reads the photo at once.
- **Root's two core books missed the 90,000-token limit** for sending their whole text (counted as about 103,000). Setup then read a few pages, gave up, and
  sent both PDFs: 48 s to the verdict, $0.93. With the limit at 110,000: 10 s, $0.38, and the text stays cached for the next question.
- On the hard Root set 5.6 said twice that its first pages were not enough and read more (about $0.20 each): the two tie questions, both right.
- Verdict times here include sending the PDF from a home connection each time (about 12 s for Azul). Not the app's speed.
- The owl photo is ambiguous (17 or 20): a tree may be hidden. Both are accepted.
