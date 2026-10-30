# 06: The width drag

**Status:** done (2026-10-30)

**Blocked by:** 05

**What to build:** resizing a column the way a leader resizes one in a
spreadsheet. Grab the edge of a Track's header cell, a guide line follows the
pointer with the width beside it, let go and the board reflows. The time
axis's own edge works the same way.

**A new kind of the board's gesture machine, not a handler of its own** (notes
237). It inherits the four properties it needs and must not reimplement any of
them: the eight-pixel threshold that tells a click from a drag, Escape
abandons, a release is one undo entry, and — the principle running through
every slice since the second — **a press commits nothing the hand has not
confirmed by travelling**. The fit is better than it first looks: the header
band and the body share one column template, so the same measurement locates a
header cell's edge and a grid column's.

**A guide line, and the reflow on release** (notes 232). This is forced as much
as chosen: nothing can repaint during a gesture, because the dragged element
holds the pointer capture and replacing it kills the drag at the next move —
and a live reflow would be repainting the very band that holds the handle being
dragged. The guide line also gives an honest place to put the number, which is
what lets a drag be precise enough not to need the menu afterwards.

A width needs a floor for correctness, not for taste: a zero-width column
makes « which column is at this x » ambiguous.

The axis's edge is the same gesture against the view's own width rather than a
Track's. It has no menu entry by decision (notes 235, 239) —
the drag is its only route, so the drag has to be good.

- [x] A press on a header edge that does not travel eight pixels changes
      nothing at all
- [x] A drag shows a guide line following the pointer with the width beside
      it, and does not reflow the board until release
- [x] Escape abandons: no width written, nothing to undo
- [x] A release writes one undo entry, and undo restores the previous width
- [x] The floor is enforced, and a drag past it stops at the floor rather than
      refusing or inverting
- [x] The time axis's edge resizes the axis the same way
- [x] The resize cursor appears on a Track header's edge and on the axis's,
      and nowhere else
- [x] The gesture cannot start in show mode
- [x] **Browser pass:** resize a Track, the axis, and a Track at the board's
      right edge; resize while the board is scrolled horizontally; abandon
      with Escape mid-drag; lose the pointer to the system mid-drag; at two
      zooms; both themes
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
