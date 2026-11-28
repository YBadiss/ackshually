# Several rulebooks, as built

**Decision:** A set over 22 MB of PDF is sent as an excerpt of selected pages, with no full-document retry; joined PDFs are kept on the device; a question about an unticked add-on is answered from ticked books that cover it (assumes it is in play), else not covered; a change of books starts a new conversation.

**Why:** Root's books are 41 MB, past the API's 32 MB request limit. PDFKit writes new bytes on every join, which would miss the prompt cache.
