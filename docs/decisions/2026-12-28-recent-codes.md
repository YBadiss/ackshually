# Any recent sign-in code works

**Decision** (28 December 2026)

- Signing in takes **any code sent to the same address in the last 10 minutes**, not only the one sent for this request.
- A code works **once on the iPhone and once on the web**. A request that signed someone in is over.
- Unchanged: 6 digits, 10 minutes, 5 tries per request, 5 requests an hour per address, and the same answer for an
  address without an account.
- Disabling or deleting an account, changing its email, or signing out everywhere forgets all its codes: used ones, and those sent with
  an invitation link before the account existed.
- The iPhone app sends a code by itself only once, even when autofill sets the field twice.

**Why:** someone signed in on the website, then in the app, within a minute. iOS filled in the code from the email it already
had, the website's, before the app's own arrived. The server refused it, several times; only copying the last code by hand
worked. We can't choose which email iOS reads, so the server takes what it offers.

**What it costs:**

- *Guessing.* Someone asking for codes for another person's address can now hit any of the codes still valid. With the 5
  requests of an hour made together, 25 tries face up to 5 codes: about 125 chances in a million, instead of 25. The person
  gets 5 emails each time. Accepted for what an account holds.
- *A code someone saw* can be used from their own device, within 10 minutes and on the platform where it wasn't used yet.
  Before, it was no use without the device that asked. Whoever reads the mailbox could already ask for their own.
- *A copy of the table:* each code is hashed with the hash of its request, which is in the table too, so six digits can be
  found by trying them all. Before, that needed the request itself. A code is only useful for 10 minutes, and a new request
  for the same address is needed to use it.

**Deploy:** codes sent in the 10 minutes before it stop working, because they're hashed differently. Asking for a new one
is enough.

**Replaces:** "a code is checked together with a random id that only the device asking for it has"
([accounts](2026-12-26-accounts-and-library.md)).
