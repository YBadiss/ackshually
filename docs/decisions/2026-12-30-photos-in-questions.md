# A photo can go with a question

**Decision (owner, 2026-12-30, #192):** showing the table is easier than describing it. One photo per question, in the
rulebook and in Game Night.

- **Rulebook:** a camera in front of the question box (in place of the speech bubble, which did nothing). Take one or pick
  one; it waits in the box, then shows beside the question on the answer.
- **Game Night:** the photo first, then hold and ask, with the iPhone's own camera. The other design turned the big button
  into a viewfinder and did both in one hold: more code, and no way to retake a blurry photo.
- **Kept with its question:** in past sessions, on the account's other devices, and for follow-ups. It is stored in the file
  store under the account (`photos/<user>/<sha256>`), a turn only has its id (`turns.photo`), and it goes with the account.
- **Made small before it is sent:** 1568 pixels at most, upright, without the location, date or phone the camera wrote in it.
- **Sent inside the question** (`photo` on `/v1/answer`), so there is no upload to wait for or to clean up: the server keeps
  it only once there is an answer. Follow-ups name earlier photos by id.
- **Big rulebooks:** the model that picks the pages sees the photo too. For follow-ups it gets the question as the answer
  restated it: "can I do this?" says nothing by itself.
- **Text questions are unchanged:** what the model is told about the photo travels with the photo, not in the system prompt.

**The web does the same:** a camera in the question box, the photo made small in the browser, and beside the verdict on the
answer.
