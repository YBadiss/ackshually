# Prompt cache TTL: 1 hour

**Decision:** Cache the rulebook with a 1-hour TTL.

**Why:** Questions at the table are often more than 5 minutes apart; a cold cache re-pays the whole rulebook. A write costs 2× input instead of 1.25×, which pays off from the third question.

**Replaces:** the 5-minute TTL.
