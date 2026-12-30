# Game Night says an answer written to be heard

**Decision (owner, 2026-12-30):** the voice is good but the sentences were robotic: it read the sheet's verdict aloud, then a
sentence of why. The model now writes the whole spoken answer (`spoken_answer`, in place of `spoken_reason`) and the app says
that and nothing else.

- **How it talks:** the friend who knows the rules. The ruling first, in the words of the question, then why; one to three short
  sentences, at most 40 words; no page numbers. It says itself when the rules don't spell it out or don't settle it, so the
  app no longer adds "It's not spelled out, but I'd say" or "The rulebook doesn't say."
- **Same rules as the sheet:** it is written after the verdict and its confidence, and must say the same thing.
- **The cost:** the voice starts once the whole spoken answer is written, a little later than with the verdict alone.
- **Older apps** (build 79 and before) don't know the new field: they say the verdict only, until updated.
- **Without one** (an answer asked in the rulebook, then heard with Say It Again), the verdict is said.

**Replaces:** "the verdict, then one sentence of why" in [2026-12-28-game-night-mode](2026-12-28-game-night-mode.md).
