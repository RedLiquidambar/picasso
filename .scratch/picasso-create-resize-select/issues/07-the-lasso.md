# 07: The lasso

**Status:** done

**Blocked by:** 01, 06

**What to build:** a leader shift-drags across the board and everything the
rectangle touches joins the selection. Plain drag on empty grid is already
taken by create (notes 29), so the lasso is shift's (notes 12).

Three rules, all settled (notes 92):

- It takes what it **touches**, not only what it encloses. Enclosure fails
  on exactly the activities a lasso is for — the long ones you cannot get a
  rectangle around on a scrolled board.
- It is **additive**. It is shift, and "lasso these three, then shift-lasso
  those two" is otherwise impossible.
- It takes **common activities** it crosses. The exclusion in a shift-click
  range is about a range being a coherent vertical block; a lasso is
  spatial, and a band it crosses is spatially there.

It sets the head to the activity nearest the release point and the cursor to
the column it was released in, so a bare arrow afterwards collapses to
something the leader was looking at (notes 106, 109).

A lasso commits **no undo entry**: a selection is reader-local and never
document data (notes 10). The board autoscrolls at its edges during one, as
it does during a drag — without it a selection cannot be wider than the
screen (notes 25).

The geometry goes beside the existing inverse geometry: a rectangle in the
board's content space to the list of activity ids whose boxes it intersects.
It compares against the same box rectangle the painter draws from, so the
lasso and what is on screen agree by construction — and it is a node test
rather than a browser one (notes 92).

- [x] Shift-drag draws a rectangle and selects what it touches
- [x] The selection is added to, not replaced
- [x] Common activities the rectangle crosses are selected
- [x] Touching counts: a box the rectangle only clips at one corner is in
- [x] The head is the activity nearest the release point; the cursor is the
      column released in
- [x] A lasso pushes no undo entry
- [x] The board autoscrolls at its edges during a lasso, and the rectangle
      keeps growing while the hand is still (notes 71)
- [x] A lasso that touches nothing leaves the selection as it was
- [x] A shift-drag below the 8-pixel threshold does nothing
- [x] The rectangle-to-ids step is tested through the gesture, not directly
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Lassoing across Tracks, across Days, over a band, and off the board's
      edge so it autoscrolls, were tried in a browser

## Comments

**2026-10-18 — implemented, browser pass outstanding.** Built on
`editor/create-resize-select` after ticket 04. `npm run typecheck`, `npm
test` and `npm run build` are green. `tests/lasso.test.ts` is the new suite.
The one existing test changed is `drag.test.ts`'s "a gesture of a kind
nothing answers for yet is refused at the grab": the lasso was the last kind
in it, so with nothing left to refuse the test is gone, not edited.

Where the build is: `hitRect` and `nearestBox` in `board/hit.ts` (the
inverse geometry, beside `hitBoard`); `lassoPreview` in `drag.ts`, one
entry in `ANSWERS`; `lassoed` in `store.ts`; in `main.ts` a Shift-press on
empty grid begins a `'lasso'` subject instead of a create, and `showSweeping`
paints it.

Things the ticket left open, decided here:

- **Touching includes sharing an edge.** `hitRect` compares with `<=`, so a
  box whose edge lies exactly on the rectangle's is in. No hand can aim at
  an exact pixel, so this costs nothing, and it keeps "touches" meaning one
  thing.
- **The box rectangle is `boxRect`'s, without the stylesheet's gutter.** The
  painter trims a few pixels off every side of it; the lasso does not.
  Reading the gutter would put CSS arithmetic into pure geometry, and a
  lasso that grabs a box by its gutter is not a lasso that misbehaves.
- **The head is the nearest of what the lasso TOUCHED, not of the whole
  selection**, by distance to the box's rectangle (zero inside it). A head
  must be selected, and the activity the leader just swept toward is the one
  they were looking at.
- **The anchor is kept when it is still selected, and is the head otherwise**
  — so Shift+↓ after a first lasso grows a range from somewhere real.
- **Shift alone sweeps; Ctrl with Shift does not.** Ctrl+Shift on empty grid
  stays the create drag it was, because a key saying two things says neither
  and Ctrl wins (notes 129). A Shift-press on a BOX is still the range click.
- **A lasso that touches nothing changes nothing, the cursor included.** The
  press itself already moved the cursor (a modified click on empty grid is a
  miss that keeps the selection, notes 128); the release does not move it
  again.
- **The rings are live, the selection is not.** While sweeping, the adapter
  toggles the selection class on boxes already on screen
  (`markSelection`), so the leader sees what they are about to take; the
  store selects only on release. No repaint, so the pointer capture survives
  (notes 68). `letGo` restores the rings to the store's, which is what makes
  Escape leave nothing behind.
- **Hidden-Track activities cannot be lassoed**, being boxes the layout does
  not draw.

Still to try by hand in a browser: Tracks, Days, a band, and off the edge so
it autoscrolls; and that the live rings and the tint read well in the dark
theme.

**2026-10-18 — amended by Julien after trying it: Shift sweeps a lasso
wherever the press lands.** The first build took a Shift-press on an
activity for a range click and reserved the lasso for empty grid. Now a
Shift-press anywhere begins a lasso, and on a box the range click is HELD:
made on release if the hand never crossed the 8-pixel threshold, dropped if
it did. The press changes nothing meanwhile, so a lasso begun on an activity
adds to the selection exactly as one begun on the grid does. Ctrl with Shift
is still Ctrl. A Shift-press on an edge handle is a lasso too: a hand that
goes on to travel was never asking for a resize. Supersedes "A Shift-press on
a BOX is still the range click" above. (`main.ts`: `sweeping`, `deferred`.)

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
