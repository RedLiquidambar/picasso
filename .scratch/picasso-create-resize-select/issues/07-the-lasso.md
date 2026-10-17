# 07: The lasso

**Status:** ready-for-agent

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

- [ ] Shift-drag draws a rectangle and selects what it touches
- [ ] The selection is added to, not replaced
- [ ] Common activities the rectangle crosses are selected
- [ ] Touching counts: a box the rectangle only clips at one corner is in
- [ ] The head is the activity nearest the release point; the cursor is the
      column released in
- [ ] A lasso pushes no undo entry
- [ ] The board autoscrolls at its edges during a lasso, and the rectangle
      keeps growing while the hand is still (notes 71)
- [ ] A lasso that touches nothing leaves the selection as it was
- [ ] A shift-drag below the 8-pixel threshold does nothing
- [ ] The rectangle-to-ids step is tested through the gesture, not directly
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Lassoing across Tracks, across Days, over a band, and off the board's
      edge so it autoscrolls, were tried in a browser
