# Sheet margins; detents frozen while streaming

**Decision:** `sheetMargin` 20 pt, `sheetTop` 28 pt. Detent heights are set once from the first token (a placeholder card and the follow-up row reserve the space) and don't change while streaming.

**Why:** The verdict touched the grabber, and the sheet "hid and reappeared" while streaming because detents were re-measured on every event.
