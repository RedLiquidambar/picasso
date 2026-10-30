# 04: The menus that set them

**Status:** done (2026-10-30)

**Blocked by:** 03

**What to build:** the way a leader reaches any of it. A right-click on the
hours offers the rows' span and their height; a right-click on a Track's name
offers its width as a number.

**The time axis's two items** (notes 239). *The rows' span in minutes* —
which **is** the snap step (notes 228) — and *their height in points*.

The span is the slice's deepest reversal and the ticket should carry it
knowingly: DECISIONS.md 2026-10-07 split the snap step from the line density
on purpose, and that is undone. One row per hour means placing by the hour, as
in a spreadsheet, where content cannot sit outside the grid. **What must not
happen is any rewriting of activity times**: an activity snapped to 15:45
keeps 15:45 when the display moves to half-hours and is drawn at half a row;
only its next move or resize snaps to the new step, landing on 16:00 because
the keyboard's step already walks an off-grid time *onto* the grid. Almost
nothing is needed for this beyond reaching the field — the gridlines, the
snapping and the stepping all already read it.

The height is **shown in points** and stored font-relative (notes 242),
converted at the single point of entry using the board's base font size. So
the number a leader sees is the row's printed size at 100%, which is what a
point is for, and it does not change when they zoom. A percentage was
considered and refused.

Changing the span makes the whole board **shorter or taller** rather than
stretching the rows (notes 231) — fewer rows, shorter sheet, which is what
makes « one row per hour » a way to fit a twelve-day camp on a page. And the
row height moves a box through slice 1's clamping ladder, so a taller row
shows more lines of names: correct, wanted, and worth looking at.

**The Track's menu** gains its width as a number, in characters. This is what
makes two Tracks settable to exactly the same width, which no drag can do, and
it is what makes the feature verifiable before ticket 06's gesture exists.

**The menu's target gains kinds** (notes 245). It already tells an activity's
box from an empty slot; it now also answers for the time axis and for a
Track's header cell. The component that paints it needs no change — it takes
items and an anchor and knows nothing of the grid, which is what it was built
for.

Both reflows anchor on the top-left, as ticket 02 established.

- [x] A right-click on the time axis offers the span and the height, worded so
      the two cannot be confused with each other
- [x] A right-click on a Track's header cell offers its width as a number
- [x] The menu's target answers for the axis and for a Track header; a
      right-click on the grid is unchanged
- [x] Changing the span changes no activity's start or end, anywhere in the
      document
- [x] An activity off the new grid keeps its time and draws at a fractional
      row; its next move and resize snap to the new step
- [x] The height round-trips through points without drift, and the number
      shown does not change with the zoom
- [x] Each change is one undo entry, and the document validates after each
- [x] A reflow from either keeps the leftmost column and the topmost minute
- [x] **Browser pass:** one row per hour makes the board four times shorter;
      the clamping ladder still lands on whole lines at the new height; the
      two items read unambiguously in French; both themes
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
