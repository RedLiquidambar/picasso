# 05: The gestures under unequal columns

**Status:** done (2026-10-30)

**Blocked by:** 04

**What to build:** dragging that behaves when the column you are leaving and
the column you are entering are not the same width. Three rule changes, held
back from ticket 01 on purpose so that this is the one branch where the feel
is *meant* to change and the browser pass knows to look.

**A move's destination is the column the SUBJECT BOX's centre is over** (notes
225): when more than half the box is drawn over another column, that column is
the destination. Today it is the travel rounded to columns, which has no
referent once widths differ — you would cross two columns for one column of
travel between a 5-character Track and a 14-character one.

This **generalises something that already exists** rather than inventing
anything: a common activity already steps from Day to Day by comparing Day
*centres*. After this, timeline boxes and bands agree. It is also a real change
of feel on a board that has not changed shape at all — the crossing now
happens when the centre passes an edge, where today it happens at half the
travel — so it needs its own line in the browser pass rather than being found
later as a regression.

**For a block, the subject's centre decides and the block keeps its shape**
(notes 229). A move carries one column delta for every member; reading each
member's own centre would deform the block, which the second slice calls the
worst edit it could make. The gesture already has a subject, and this is what
it is for. Not the leftmost member, and not the block's bounding centre — the
latter would let a selection's own membership change where it lands, which
surprises a leader through the activity off to the right they had forgotten.

**The clone keeps its size, the outline takes the destination's** (notes 230).
The two halves of the preview answer two questions — what is in your hand, and
the slot it will drop into — and the second answer now includes « it will be
narrower there ». A wide clone over a narrow outline reads exactly right.

**The whole-day flip threshold becomes absolute pixels** (notes 226). It is a
fraction of a column today, while the click/drag threshold a few lines above
it is absolute and says why: a threshold is a property of the hand, not of the
grid, because zoom makes grid units meaningless. Variable widths finish the
argument. One hand-tuning pass picks the number; 0.3 of today's column width
is where to start, being what was confirmed by hand. Julien's note sizes the
risk: for the hand it makes little difference whether the flip is at 0.3 or
0.5, since you keep moving until you get what you want.

- [x] A move's destination column is the one the subject's centre is over, at
      a boundary between a wide and a narrow Track, in both directions
- [x] A block is aimed by its subject, keeps its shape, and still clamps as a
      whole at the board's edges
- [x] The outline is drawn at the destination column's width; the clone keeps
      its original dimensions throughout
- [x] A common activity still steps Day to Day by Day centres, and now agrees
      with a timeline box at the same pointer position
- [x] The whole-day flip reads an absolute pixel travel, identical on a narrow
      and a wide Track, and the demotion still lands on the column under the
      pointer
- [x] The create-spanning-a-Day test still answers correctly on a Day whose
      columns differ in width, and still never on a Day showing one column
- [x] The lasso catches exactly the boxes it visibly touches across unequal
      columns
- [x] **Browser pass:** drag from a 14-character Track to a 5-character one
      and back; a block of three across the same boundary; a copy; the
      whole-day extend on the narrowest and the widest Track; and — called out
      specially — **a move on a uniform board, to feel the new crossing
      point**; at two zooms
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
