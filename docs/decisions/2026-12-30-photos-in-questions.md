# Photos can go with a question

**Decision (owner, 2026-12-30, #192):** showing the table is easier than describing it. Up to 4 per question (the board,
a hand, a card up close; the owner, 2026-12-31), in the rulebook, in Game Night and on the web.

- **Rulebook:** a camera in front of the question box (in place of the speech bubble, which did nothing). Take one or pick
  some; they wait in the box, then the first shows beside the question on the answer, with how many there are.
- **Game Night:** the photos first, then hold and ask, with the iPhone's own camera (or the library, or a file: [2026-12-31](2026-12-31-one-voice-photo-menu-api-address.md)). One dashed tile adds them, and they line up
  beside it, so the button and the photos are one thing; the line above doesn't change. The other design turned the big button
  into a viewfinder and did both in one hold: more code, and no way to retake a blurry photo.
- **Kept with its question:** in past sessions, on the account's other devices, and for follow-ups. It is stored in the file
  store under the account (`photos/<user>/<sha256>`), a turn only has their ids (`turns.photos`), and they go with the account.
- **Made small before it is sent:** 2576 pixels at most (was 1568: [2026-12-31](2026-12-31-setup-points-needs-more.md)), upright, without the location, date or phone the camera wrote in it.
- **Sent inside the question** (`photos` on `/v1/answer`, 1.4 MB each), so there is no upload to wait for or to clean up: the server keeps
  it only once there is an answer. Follow-ups name earlier photos by id.
- **Big rulebooks:** the model that picks the pages sees the photo too. For follow-ups it gets the question as the answer
  restated it: "can I do this?" says nothing by itself.
- **Text questions are unchanged:** what the model is told about the photo travels with the photo, not in the system prompt.

**The web does the same:** a camera in the question box, the photo made small in the browser, and beside the verdict on the
answer.
