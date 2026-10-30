# 01: Measured metrics — the columns' real edges, in both axes

**Status:** done (2026-10-30)

**Blocked by:** None (can start immediately)

**What to build:** nothing a leader can see, and that is the point. This
ticket's success criterion is that **nothing changes** — every existing
gesture behaves exactly as it does today, every existing test passes
untouched, and the board looks identical — while the arithmetic underneath
stops assuming that all columns are the same width.

Today the gesture metrics carry one `colWidth`, **inferred as an average**
(the columns' total width divided by their count), which is correct only
while every column is identical. Seven places multiply or divide by it: the
inverse geometry's hit test, the lasso's bounds and its nearest-box, and the
gesture's move delta, its Day-crossing, its whole-day flip and its
create-spanning-a-Day test.

They move onto the columns' **real edges**, and the edges are **measured off
the rendered board**, not computed (notes 236). *Measure, do not compute* is
the rule: reconstructing a width from the document's values and the zoom means
JavaScript re-deriving what the layout engine has just decided, and the two
will disagree over rounding, a font still loading, or a browser zoom on top.
The symptom of getting this wrong is a drag that lands one column off only at
certain zooms — the worst kind of bug to find by hand. Measured once per
gesture, as the metrics already are (notes 70), and scroll-independent as they
already are.

The vertical is measured the same way, for symmetry and for what ticket 02
needs: the body's rendered height divided by its span in minutes **is** the
resolved scale.

**The rules do not change here.** A move still rounds its travel to columns, the
whole-day flip still reads a fraction of a column. Changing them is ticket 05,
separately, because this ticket's whole value is the clean signal of "the feel
is unchanged" and a behaviour change in the same branch destroys it.

**The landing must need no change at all** (notes 244) — `landGroup` takes a
delta of column *indices* and `landOnTrack` takes an index, both unit-free with
respect to width. Its tests passing untouched is the evidence. If this ticket
finds itself editing the landing, something has gone wrong upstream of it.

- [x] The metrics carry the columns' edges and the vertical scale, both read
      off the rendered board, once, at the grab
- [x] A point resolves to the right column: at the first and the last, past
      both edges (the board's edge is still a wall), and on a board with no
      column at all
- [x] A box's bounds, what a rectangle touches, and the nearest box to a point
      all answer as they do today
- [x] The move delta, the Day-crossing by Day centres, the flip and the
      create-spanning-a-Day test all answer as they do today
- [x] **The landing is untouched** and its tests pass unmodified
- [x] Autoscroll's maximum scroll is still the board's own edge
- [x] The pinning test (notes 240): a box's rows × the measured row height
      equals the inverse geometry's pixels, for an on-grid and an off-grid
      activity
- [x] Every existing gesture, lasso, selection, resize, create, group and
      autoscroll test passes **unmodified**; any test that had to change is
      reported in the ticket's comments with why
- [x] **Browser pass:** move, resize, whole-day extend, create, lasso,
      autoscroll and `D`/`E`/`C`+arrow all feel exactly as before
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
