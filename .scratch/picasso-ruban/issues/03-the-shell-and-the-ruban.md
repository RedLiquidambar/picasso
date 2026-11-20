# 03: The shell — two rows, and `chrome/`

**Status:** done (layout checked in Firefox headless; interactions to try by hand)

**Blocked by:** 02

**What to build:** the surface, and the module extraction that is overdue.
With ticket 08 this is where the slice's cost is.

**`chrome/` is extracted** (notes 39, written when there was one control and
eight arrived). The ruban, the first row, the message area, the dialogs and
the panels' chrome leave `main.ts`; `main.ts` keeps the board's DOM adapter and
the gesture, which is what it was always meant to be. The ruban's DOM is a
renderer of ticket 02's table and knows nothing of the document.

**Row one**: the planning's title, typed in place with `cell.ts`'s session
rules (notes 290) — it is the filename and the `<title>` too; the « Lecture ⇄
Édition » slider, both words legible (notes 282, wired in ticket 05); the saved
state in two words with a dot; **Annuler / Rétablir** as buttons, disabled when
the stack is empty, naming the step in the tooltip (notes 291); Enregistrer;
a dead Imprimer.

**Row two**: the ruban. Each group — its name centred above **two rows of small
labelled buttons** and **one big labelled button** (notes 272, 274). A click on
a title folds or unfolds that group either way (notes 275); a folded group
shows its centred title alone. ~64px is the budget and « thin » was a
direction, not a measure: what it may not do is waste the space.

**Icons**: one module of inline SVG path data, ~20 glyphs at 16px, monochrome
on `currentColor`, no dependency (notes 277). A label is skipped only where the
icon is unambiguous — save, undo, redo.

**The bottom strip** gains the gesture readout beside the zoom (notes 292); the
theme button leaves the shell for Affichage (notes 293).

**Browser pass**: the accordion at 1920, 1366 and 900; a title typed and
abandoned; undo/redo greying; both themes.

## Done when

- [ ] `chrome/` exists and `main.ts` holds only the board's DOM adapter and the gesture
- [ ] row one carries: title typed in place (session rules, Escape abandons), the Lecture ⇄ Édition slider, the saved state in two words, Annuler / Rétablir disabled when empty and naming the step, Enregistrer, a dead Imprimer
- [ ] each ruban group shows its name centred above **two rows of small labelled buttons** and **one big labelled button**
- [ ] a click on a title folds *and* unfolds; a folded group shows its centred title alone; no button ever changes group or order
- [ ] icons come from one inline-SVG module, monochrome on `currentColor`, correct in both themes
- [ ] the gesture readout sits in the bottom strip; the theme button has left the shell
- [ ] **browser pass**: 1920, 1366 and 900 px; a title typed and abandoned; undo/redo greying; both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
