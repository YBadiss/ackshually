# Admin on the web, not in the app

**Superseded in part by [Spend by use](2027-01-01-spend-by-use.md):** each paid request now also keeps what it was for.
**Superseded in part by [The daily review](2027-01-01-daily-review.md):** "Totals only" no longer holds for that list.

**Decision** (28 December 2026): everything for admins is on one web page, `/admin`, linked from Settings for an admin.
Settings › Admin is removed from the iPhone app.

- **What it shows**, over 7, 28 or 90 days: people, sessions, questions, answers rated wrong or not in the rulebook,
  questions per day, how far invited people get (invited, signed in, added a game, asked, came back) and the games asked
  about most. *Without me* leaves out the admins' own use. Apple's reviewer is never counted.
- **People and spend:** everyone's last visit, spend and daily limit; names and limits can be changed there.
- All of it comes from what the server already keeps (`GET /v1/admin/insights`, and the routes of
  [2026-12-05](2026-12-05-admin-usage-and-caps.md)). Nothing new is recorded.
- **Totals only:** never the text of a question or an answer. The privacy page says that use is counted.
- Anyone who isn't an admin gets the "not found" page; the server also refuses them.
- In English only: it's an internal page.

**Why:** charts need a bigger screen, and a web page changes without a new build. Two admin screens would drift apart.

**Replaces:** the Admin section of [Settings](2026-12-26-simpler-settings.md) and of
[Admin: spend and caps](2026-12-05-admin-usage-and-caps.md), whose server routes stay.
