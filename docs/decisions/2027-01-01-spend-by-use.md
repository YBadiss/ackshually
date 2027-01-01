# Spend by use

**Decision** (1 January 2027): each paid request keeps what it was for, and `/admin` shows the cost over time by use and by
person.

- **Uses:** questions (setup guides are in it: nothing tells them apart), scores (an answer that counts points), Game Night
  (its answers and its voice), reading new rulebooks, finding and sorting rulebooks, other tools
  (and, since, [the daily review](2027-01-01-daily-review.md)).
- **On the page:** the total and a bar per day for the page's period and *Without me*, then what each use and each person
  cost. Choosing a line filters the rest; its own list keeps the other choices. Days are in UTC, like the daily limits.
- **Older requests** are guessed once, from their model and who asked: Game Night answers and scores from before count as
  questions. The page says so.
- **Only what is paid by use** (Claude, the rulebook search, Google's voice). The server, the database and email are fixed
  monthly costs and aren't recorded.

**Why:** the daily limits say who spends, not on what, nor how it changes.

**Replaces:** "Nothing new is recorded" in [Admin on the web](2026-12-28-admin-on-the-web.md).
