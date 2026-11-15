# 01: The Teams editor — and the machinery all three share

**What to build:** the camp's list of participant Teams, editable at last — and,
because a Team is *only* a name, the whole shared machinery of the slice proved
on the simplest possible row.

A leader opens « Teams… » from the ruban's Activité group and gets a modal list
of the camp's Teams. Each row shows its name and how many activities it appears
on. A row is renamed in place; a new one is added and an **exact duplicate name
is refused** with the shake and alarm ring (notes 209, 351). A row is deleted
after being told its activity count (notes 328). The list keeps the
**document's order**, which is what prints: it is reordered by dragging, by
« Monter » / « Descendre », and by a one-shot « Trier par ordre alphabétique »
that reorders the document itself (notes 349).

And **two Teams are merged by dragging one onto the other**: grabbing B onto A
keeps A, re-points every activity and header cell, fills any empty field of A
from B, deletes B (notes 340) — with **no confirmation** (notes 341, an accepted
risk) and a **transient message** afterwards saying what happened (notes 342).

**Build the drag's arithmetic complete, here.** It is this slice's one new pure
seam, and the later tickets only enable the cases they need: the grabbed row,
the pointer, the rows' rectangles and how long the pointer has rested in — one
of *reorder before n*, *merge into r*, *add as member of r*, *refused* or
*nothing* out. Between two rows is a reorder, shown by a line. Centred on a row
for **0.5 s** is a merge, shown by the line vanishing and the target taking the
**selection ring**. A release before the dwell reorders to the nearest gap
(notes 338, 339). The threshold and the « fast drag is a reorder » rule live in
the function, never in a timer in the DOM.

The model gains `mergeTeam` and a usage count — direct references only, one
function the bloc and the warnings both read (notes 330).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] « Teams… » is live in the ruban's Activité group and opens a modal list
- [ ] a row shows its name and « 1 activité » / « 14 activités » / « 0 activité »
- [ ] rename in place; an exact duplicate name is refused with the shake and ring
- [ ] delete names the activity count first; the model's cascade does the rest
- [ ] reorder by drag, by « Monter » / « Descendre », and a one-shot alphabetical sort that **reorders the document**
- [ ] a drag resting 0.5 s centred on a row merges into it: A survives, A's empty fields are filled from B, every reference re-points, B goes
- [ ] a merge shows no confirmation and **is announced by a transient message**
- [ ] a release before the dwell reorders to the nearest gap
- [ ] the drag's arithmetic is **pure and complete** — all five outcomes, tested, no timer in the DOM
- [ ] the visit is **one undo entry**; Cancel undoes it; undo and redo are inert while open; the board repaints once at closure
- [ ] browser pass: a merge, a reorder at speed, the ring appearing, a refused drop's shake, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
