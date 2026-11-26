# 02: Create and edit an annotation

**What to build:** every way to make an annotation and its card, plus the alias and the conversions. Spec stories 5–16, 25–36 (except the activity card's `Shift+Enter` removal and chaining, in 04), 54–57.

- `T` with exactly one selected Activity creates a one-slot annotation centred vertically on the middle of that Activity, in its column, and opens the card. With one selected Annotation it creates one at the same place one slot lower. With several items or none it does nothing and a transient message says why.
- A drag on empty grid decides live, on the horizontal axis: right-to-left makes an annotation (dotted outline), left-to-right an activity; crossing back switches; a press with no travel creates nothing; the card opens on release.
- The empty-grid context menu gains « Nouvelle annotation ici ».
- The annotation card: a large multi-line text field, three alignment buttons (vertical always top). `Enter` validates, `Shift+Enter` inserts a line break, `Escape` abandons; `Ctrl+Enter` chaining comes in 04. Empty text on validation deletes the annotation. The height is written on close, rounded up to the slot, never shrinking by itself. The whole card, a create included, is one undo entry.
- A fixed « Texte → annotation » entry in the Category lists (card and menu) turns an Activity into an Annotation (Responsibles, Teams and Category dropped, undoable). The annotation context menu: Modifier, Alignment (three direct entries), « Transformer en activité » (text becomes the name), Cut, Copy, Paste, whole-Day extend, Delete.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Store tests: `T` in each selection state, drag direction incl. live switch and no-travel press, grow-on-close rounding, empty deletion, both conversions, one undo entry per card
- [ ] The card and menus work in a browser (`npm run dev`)
- [ ] Typecheck, tests and build pass

**Done in this ticket, and what moved on:** `T`, the right-to-left drag, « Nouvelle annotation ici », the card, both conversions and the alias in the card's Category list and in the Category submenu. The annotation's context menu carries Edit…, Alignment, « Turn into an activity » and the two « new here » entries; its Cut, Copy, Paste, whole-Day extend and Delete moved to ticket 03, whose verbs they need. Chaining (`Ctrl+Enter`) stays in ticket 04, as written.
