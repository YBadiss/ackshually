# Icons over text buttons

*Amended by [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md): its Find Online (S15) part no longer applies.*

**Decision (owner, 2026-12-01, #102):** a button is an SF Symbol wherever a standard symbol or a system button role exists. Its words become its accessibility label, which VoiceOver reads and which is translated like any other string. Text stays only where no symbol is clear.

- **System roles first.** Use `Button(role: .cancel)`, `.close` or `.confirm` with no label. iOS draws ✕ or ✓ in toolbars, writes "Cancel" in alerts and dialogs, and translates it. The same goes for `ShareLink`.
- **A sheet commits with ✓** (`role: .confirm`, top trailing), and the button no longer names its result. The title and subtitle say what it does:
  - S14: "Add 5 Rulebooks".
  - S15's last step: "Woodland Court · New game · 3 books" or "Root · Adding 2 books".
  - VoiceOver still reads "Create Root" or "Add 2 Books to Root".
- **Find Online (S15):**
  - Download is `arrow.down.circle`. The count moves under the title ("3 selected"), and VoiceOver reads "Download 3 Books".
  - Try Again is `arrow.clockwise`, Back to Results `arrow.uturn.backward`, Open in Browser `safari`.
- **Elsewhere:**
  - The answer's failure header: Try Again (↻), Open Settings (gear).
  - The game page's hero: Continue (▶) and End (■).
  - The Questions sheet's End Session: `stop.circle`.
  - The undo bar: `arrow.uturn.backward`.
  - The developer token's Remove: trash.
- **Text stays:**
  - for the buttons of destructive confirmation dialogs (the system's own text buttons);
  - for alert actions ("Rename");
  - for context-menu items (menus show text next to the symbol);
  - for empty-state calls to action (Add a Rulebook, Try the Sample);
  - for the game page's Start Session, the page's main action, which carries the book count;
  - where no clear symbol exists: the Add to / Create New Game picker, the developer token's Save / Replace, and the dictation alert's OK.

**Why:** fewer words to translate (#102: French first), and toolbars that look like the system's in every language. The system roles come translated by iOS.

**Replaces:**
- The "named action to commit" part of [How sheets close](2026-11-28-sheet-close-buttons.md). ✕ for sheets that commit nothing is unchanged.
- The text buttons of [Find Online in steps](2026-11-29-find-online-steps.md): Download N, Create Root, Try Again, Back to Results.
