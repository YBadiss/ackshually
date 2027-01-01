# The daily review: Claude reads the day's questions

**Decision** (1 January 2027, owner: "Claude reads them"): each night Claude Haiku reads the day's questions and answers and
lists the few worth a look. `/admin` shows the list, a day at a time.

- **Shown:** how many were asked, rated wrong, not covered, failed (ended in an error) and slow (over 15 seconds before the
  verdict), then at most six questions with their game and what looks doubtful. A day with nothing has only its counts.
- **Leads, not proof:** it sees the passages an answer quotes, not the whole rulebook, so it says what looks doubtful, never
  that an answer is wrong.
- **Never who asked:** no name, email, account or time of day is sent or shown, and an email address typed in a question is
  hidden. A name typed in a question stays in it.
- **Not read:** Apple's reviewer, what someone deleted, and questions asked before the day after this was installed (the
  privacy page didn't say it yet).
- **Kept:** a note with a link to its question, never a copy of the question. Deleting the account deletes both
  (`009-daily-review.sql`), and deleting a game hides its notes.
- **Cost:** about 1 cent on a very busy day, usually far less; recorded as the use *Daily review*. It waits when the day's
  total limit is reached. A missed day is read later, up to a week.
- The privacy page says so, in English and French.

**Why:** counts say that something went wrong, not what. Reading every answer by hand takes too long.

**Replaces:** "Totals only" in [Admin on the web](2026-12-28-admin-on-the-web.md), for this list.
