# 07: The blocs, and the panels they sit in

**Status:** done (layout checked in Firefox headless; interactions to try by hand)

**Blocked by:** 01, 03

**What to build:** everything about the blocs except moving them, which is
ticket 08.

**The vocabulary this ticket writes down**: a **panel** is an area around the
board (haut, bas, gauche, droite); a **bloc** is what sits in it (Légende,
Responsables, À propos, Notes). The grilling had them backwards for three
rounds; `CONTEXT.md` gains both entries in ticket 12.

- **The checklist** — one button in Affichage dropping the four blocs with a
  tick each, staying open between ticks (`keepOpen` exists). Toggling is
  **document data**: undoable, marking the file dirty, travelling to a
  co-leader (notes 301). A hidden bloc keeps its `place`, so showing it puts it
  back where it was.
- **`show` is the screen's and `printOn` is the paper's, and they are
  independent** (notes 301): masking a bloc while working must leave it on the
  printout.
- **The panels**: a minimum size, wrapping, and a scrollbar when what they hold
  still does not fit (notes 297). A panel with no bloc is not drawn at all, and
  the board takes the room back (notes 298).
- **`place` keeps implying the orientation** (notes 296) — this was proposed
  for reversal and survived. A top or bottom panel lays its blocs in a row and
  their entries as a strip; a left or right panel, a column and a list. No
  `flow` field, no format change, and the `board-block-list` /
  `board-block-strip` distinction stays.
- **Légende and Responsables gain a small button beside their title** which
  opens their dedicated editor — **dead here**, lit by the next slice at the
  same moment as the card's three inert `↗` (notes 309). In-place renaming
  there was refused: it would be a second half-editor answering « what happens
  to the 14 activities using it? » twice.

**Browser pass**: each bloc in each panel; two blocs in one panel; a panel at
its minimum; the legend appearing by itself at the first Category used; a bloc
masked on screen still present when the print surface exists (checked by the
layout's data until then).

## Done when

- [ ] the checklist in Affichage stays open between ticks, makes one undo entry per toggle, and marks the file dirty
- [ ] a hidden bloc keeps its `place` and returns there when shown
- [ ] `show` and `printOn` are independent: a bloc masked on screen is still present in the paper projection
- [ ] a panel holds its minimum, then wraps, then scrolls
- [ ] a panel with no bloc is not drawn at all and the board takes the room back
- [ ] `place` still implies the orientation, and the list / strip distinction is intact
- [ ] Légende and Responsables each carry a **disabled** edit button with a reason in its tooltip
- [ ] **browser pass**: each bloc in each panel; two blocs in one panel; a panel at its minimum; the Légende appearing by itself at the first Category used; both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
