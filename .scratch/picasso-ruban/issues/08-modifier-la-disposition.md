# 08: « Modifier la disposition » — the drag mode

**Status:** done (browser pass pending: Julien)

**Blocked by:** 07

**What to build:** the slice's most expensive item, and its most direct one.
Julien chose it over a dialog of place-selectors with the cost difference —
about three times — in front of him: placement is spatial, and a radio matrix
asks a leader to translate « la légende en bas à droite » into a form (notes
305).

A button in Affichage arms a **mode**, not a dialog. In it:

- the blocs **shrink** and each gains a **✕** — the Android metaphor Julien
  named, and the visible signal that this is the mode where they move;
- a bloc is dragged into a panel with **the same snapping and the same phantom
  as an activity drag**, so one gesture is one gesture;
- a drop decides both the panel and the **index within it** (`order`, ticket
  01);
- a **grip** on a panel's inner edge resizes it, document-owned (notes 304);
- Escape or the button leaves. There is **no Cancel**.

**The landing is a pure seam** (the spec's third): a point and the panels'
measured rectangles in, a panel and an index out — the same shape as
`board/landing.ts`, and for the same reason. Where a drop goes is not the DOM's
business.

**One undo entry per drop, toggle or resize** (notes 306). This is where it
differs from the Tracks dialog, which is modal with OK/Annuler and keeps a
visit as one entry: a disposition session lasts minutes and mixes three kinds
of change, so one entry for the visit would make an accidental resize at the
end cost the whole arrangement.

**The board is never draggable** (notes 307).

**Tests** (the landing only): a point in each panel; a point between two blocs;
a point over the board (no landing); a fourth bloc into a full panel (refused).
Prior art: `board-rect.test.ts`, the landing tests.

**Browser pass**: at 100% and at 300% zoom; a drag from a left panel to the
bottom; a resize to the minimum; undo stepping back through a rearrangement one
drop at a time; both themes.

## Done when

- [x] the button arms a **mode**; Escape or the button leaves it; there is no Cancel
- [x] in the mode the blocs shrink and each shows a ✕
- [x] a drag uses the activity gesture's own snapping and phantom
- [x] a drop decides the panel **and** the index within it
- [x] a grip resizes a panel, and the size travels in the document
- [x] one undo entry per drop, toggle and resize — undo steps back through a rearrangement one act at a time
- [x] the landing is pure and answers: a point in each panel, a point between two blocs, a point over the board (none), a fourth bloc into a full panel (refused)
- [x] the board is never draggable
- [ ] **browser pass**: at 100% and 300% zoom; a drag from a left panel to the bottom; a resize to the minimum; both themes
- [x] four typecheck projects, `npm test`, `npm run build` green
