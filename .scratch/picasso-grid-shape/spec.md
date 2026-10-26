Status: ready-for-agent

# The grid's shape and the time axis: a board you can fit to your camp

Design log: [notes.md](notes.md) — decisions 222 to 245 from the grilling
session of 2026-10-25/26. Numbers point at one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245 this tree's.

**Read decisions 228 and 223 first.** They reverse DECISIONS.md 2026-10-07 —
the entry that split the snap step from the line density, and the one that
put the display settings in `localStorage`. Both reversals are deliberate and
both make the slice smaller, not bigger.

The second of three slices from the scoping session of 2026-10-24. It follows
*what an activity says*, because that slice changed what a box contains and
this one exists to tune the board around it. *The header* is third, and
inherits the header hit-testing this slice starts.

No prototype. The one question that would have needed a hand — where the
whole-day flip threshold sits in pixels — is a single number tuned in a
browser pass, and Julien has already said the exact value barely matters to
the hand (notes 226).

## Problem Statement

The board has one shape and every camp has to live in it.

- **Every column is 7rem wide, always.** A camp whose patrols are called
  *Écureuils*, *Loutres* and *Hiboux* reads fine; one with *Patrouille des
  Castors du Vieux-Pont* does not, and there is nothing to do about it.
  Slice 1 makes this sharper by putting two Responsibles and two Teams in a
  box that was already narrow for one of each — and that slice deliberately
  does not abbreviate or count, because *this* is the escape hatch it was
  pointing at.
- **Every row is 18 pixels tall and covers fifteen minutes, always.** A
  twelve-day camp from 07:00 to 23:00 is some eleven thousand pixels wide and
  twelve hundred tall, and the only way to see more of it at once is the
  browser's own zoom, which no one will think to reach for and which is not a
  property of the document.
- **Nothing a leader can set changes any of it.** `grid.slotMinutes` exists,
  is validated, decides both the gridlines and the snap — and is reachable
  only by editing the JSON by hand. A camp that wants to place activities on
  the hour cannot say so.
- **And there is no right-click on the hours or on a Track's name**, so even
  once these settings exist there is nowhere obvious to put them. The time
  axis and the header band have no hit-testing at all.

Underneath, one number stands in the way of all of it: the gesture metrics
carry a single `colWidth`, **inferred as an average** (`rect.width / count`),
which is correct only while every column is identical. Seven places multiply
or divide by it.

## Solution

A board whose shape the document owns, and a zoom that belongs to the reader.

- **A Track carries a width** in character widths, the same on every Day —
  set by dragging the edge of its header cell, with a guide line and the
  number beside it, or typed into its context menu. The time axis is resized
  the same way.
- **The rows carry a span and a height.** The span *is* the snap step (notes
  228): one row per hour means placing by the hour, and existing activity
  times are never rewritten — a 15:45 activity keeps 15:45 and draws at half
  a row. The height is in points, as in a spreadsheet. Both come from a
  right-click on the time axis.
- **A zoom at the bottom right**, 20% to 300% in steps of 10%, remembered for
  this machine and never written into the file.
- **Underneath, the geometry stops guessing.** The metrics carry the columns'
  real edges, measured off the rendered board rather than computed, in both
  axes — so zoom needs no arithmetic anywhere in JavaScript, and a reflow
  cannot disagree with what is on screen.

Two rules make the gestures behave once columns differ in width: a move's
destination is the column **the subject box's centre is over** (notes 225,
which generalises what `dayAcross` already does for a common activity), and
the travelling clone keeps its own size while the snapped outline takes the
**destination's** width (notes 230).

## User Stories

1. As a camp leader, I want to widen the Loutres column, so that
   « Patrouille des Castors du Vieux-Pont » fits where it is drawn.
2. As a camp leader, I want a column's width to be the same on every Day, so
   that the board reads as columns rather than as a patchwork.
3. As a camp leader, I want to drag a Track's header edge to resize it, so
   that it works the way the spreadsheet I came from works.
4. As a camp leader, I want the width shown beside the guide line while I
   drag, so that I can set it to a number rather than by eye.
5. As a camp leader, I want to type an exact width in the Track's menu, so
   that two Tracks can be made identical without fiddling.
6. As a camp leader, I want a new Track to get the default width, so that
   adding one never silently copies a width I set for a different patrol.
7. As a camp leader, I want to narrow the time axis, so that the hours stop
   taking room from the camp when I have set « one row per hour ».
8. As a camp leader, I want the width I set to be in the file, so that the
   co-leader I send it to sees the board I designed.
9. As a camp leader, I want the width I set to be the width that prints, so
   that what I see is what comes out of the printer.
10. As a camp leader, I want to choose one row per hour, half-hour or quarter
    hour, so that a twelve-day camp can be made to fit on a page.
11. As a camp leader, I want that same choice to decide where activities snap,
    so that I do not have to hold two numbers in my head for one visible grid.
12. As a camp leader, I want my existing activities left exactly where they
    are when I change it, so that re-reading the board is never
    re-entering it.
13. As a camp leader, I want an activity at 15:45 on a half-hour grid to be
    drawn at half a row, so that the board still tells the truth about it.
14. As a camp leader, I want the next move of that activity to snap to the new
    step, so that the grid I chose is the grid I work on.
15. As a camp leader, I want to set the height of a row in points, so that I
    can make a dense board readable without changing anything else.
16. As a camp leader, I want « one row per hour » to make the whole board
    shorter rather than stretching the rows, so that it does what a
    spreadsheet does.
17. As a camp leader, I want both settings on a right-click on the hours, so
    that I find them where the thing they describe is.
18. As a reader, I want a zoom at the bottom right, so that I can see more of
    the camp without hunting through a menu.
19. As a reader, I want the zoom in steps of 10%, so that I can come back to
    exactly 100%.
20. As a reader, I want my zoom remembered for every planning I open, so that
    my screen's setting is set once.
21. As a reader, I want my zoom never written into the file, so that it cannot
    reach a co-leader who did not ask for it.
22. As a reader, I want the text to scale with the grid when I zoom, so that
    a zoomed-out board is a smaller board and not a broken one.
23. As a reader, I want the top-left of what I am looking at to stay put when
    I zoom, so that zooming out at Thursday afternoon does not land me in
    Tuesday.
24. As a reader, I want the same for a change of row height or step, so that
    no setting throws away my place.
25. As a leader printing a picasso, I want the zoom strip absent from the
    page, so that chrome never prints.
26. As a leader saving a picasso, I want the zoom strip never captured into
    the file, so that the document holds only the document.
27. As a camp leader dragging an activity between Tracks of different widths,
    I want the destination to be the column most of the box is over, so that
    where it lands is where it looks like it will land.
28. As a camp leader, I want the box in my hand to keep its own size while it
    travels, so that it does not change shape under the pointer.
29. As a camp leader, I want the snapped outline to show the destination
    column's width, so that « it will be narrower there » is visible before I
    let go.
30. As a camp leader dragging several activities at once, I want the block to
    keep its shape and to be aimed by the box I actually grabbed, so that a
    selection I had forgotten the edges of cannot change where it lands.
31. As a camp leader, I want the whole-day flip to need the same hand movement
    on a narrow Track as on a wide one, so that the gesture feels like one
    gesture.
32. As a camp leader, I want the lasso to catch exactly the boxes it visibly
    touches on a board of unequal columns, so that selecting does not become
    guesswork.
33. As a camp leader, I want the arrows to keep walking Tracks and Days as
    they do now, so that the keyboard is unaffected by a change of widths.
34. As a camp leader, I want autoscroll to still stop at the board's edges
    when columns differ in width, so that dragging to the last Day behaves.
35. As a camp leader, I want a width change to be one undo, so that
    experimenting with the layout is free.
36. As a camp leader, I want a step or height change to be one undo, for the
    same reason.
37. As a camp leader, I want Escape during a width drag to abandon it, so that
    a drag started by accident costs nothing.
38. As a camp leader, I want a press on a header edge that does not travel to
    change nothing, so that the slice's rule — the hand decides, not the press
    — holds here too.
39. As a leader opening a planning that sets none of this, I want today's
    board exactly, so that nothing already on disk changes appearance.
40. As a leader hand-editing a file, I want an absurd width or height reported
    rather than drawn, so that a typo does not produce an unusable board.

## Implementation Decisions

**The document gains three sizes, and nothing else.**

```ts
interface Track {
  // …
  /** Its width in character widths of the board's font; absent = the
   *  default. The same on every Day, since Tracks live at planning level
   *  (notes 222, 234). */
  width?: number
}

interface View {
  // …
  /** The time axis's width, same unit (notes 235). */
  axisWidth?: number
  /** One row's height, font-relative; shown to a leader in points
   *  (notes 242). */
  rowHeight?: number
}
```

`grid.slotMinutes` already exists and gains a second meaning rather than a
sibling: it is the row span **and** the snap step (notes 228). Everything
optional, resolved on read through the view's existing default mechanism, and
never stamped into a new planning — so a file that sets none of it looks
exactly as it does today.

**The metrics stop guessing.** `BoardMetrics` carries the columns' real
edges in place of one `colWidth`, and the vertical scale beside them, both
**measured** off the rendered board once per gesture as the metrics already
are (notes 236, 70). The inverse geometry grows the few helpers that implies
— which column is at an x, where a column's edge and centre are, how wide it
is — and every existing divide-by-`colWidth` becomes a call to one of them.
`measure` never reconstructs a width from `Track.width × ch × zoom`: *measure,
do not compute*, or JavaScript and the layout engine will disagree over
rounding, a loading font, or a browser zoom on top.

**Seven call sites change, and one does not.** The inverse geometry's hit
test, the lasso's bounds and its nearest-box; the gesture's move delta, its
Day-crossing, its whole-day flip and its create-spanning-a-Day test. The one
that does not is **the landing** — `landGroup` takes a delta of column
*indices* and `landOnTrack` takes an index, both unit-free with respect to
width (notes 244). That is the foundation's separation earning its keep, and
it should stay that way.

**The painter emits rows, not pixels** (notes 240). A box carries unitless
row counts — minutes ÷ `slotMinutes`, fractional where an activity is off the
grid — and the stylesheet multiplies by one custom property. Multiplication of
a length by a number only; no `@property`, no `calc()` division by a
variable. The painter therefore contains no pixels and no zoom, zoom reflows
without a repaint, and print overrides one property instead of threading a
second scale through a second painter.

**Zoom is one font-size multiplier on the board root** (notes 241). Widths in
`ch` and the row height in `em` are font-relative and follow with no factor of
their own.

This is more load-bearing than it looks, and it is why no other zoom
mechanism is acceptable. Slice 1 superseded its own decisions 204 and 213
after two prototypes: a box's Responsibles and Teams are now always side by
side in halves, each wrapping and then clamping through a **ladder of some
twenty `em` container rungs** keyed to a 1.15em line. A zoom applied anywhere
but the font size would break every rung at once. It also means a
**row-height change moves a box through that ladder** — a taller row shows
more lines of names — which is correct and wanted, and which the browser pass
has to confirm still lands on whole lines. 20% to 300% in steps of 10%, with a floor for correctness only. Stored under one global key
in the reader's storage, following the convention edit mode already uses, and
driven through the same passed-in storage interface so it is testable with a
plain map rather than a browser.

**The gestures.** A move's destination column is the one the **subject box's
centre** is over, which makes timeline boxes agree with the Day-centre rule
bands already follow; a block is aimed by its subject and clamps as a whole,
unchanged. The travelling clone keeps its original dimensions; the snapped
outline takes the destination's width. The whole-day flip threshold becomes
**absolute pixels**, joining the 8px click/drag threshold and its stated
reason — a threshold is a property of the hand, not of the grid.

**The width drag is a new gesture kind**, not a handler of its own (notes
237), so it inherits the threshold, Escape-cancels, one undo entry, and *a
press commits nothing the hand has not confirmed by travelling*. Its preview
is a guide-line position and its commit is a width; it reflows on release,
because finding 68 forbids repainting the band that holds the handle being
dragged. The time axis's own edge is the same gesture.

**The menu's target gains kinds** (notes 245): it already distinguishes an
activity's box from an empty slot, and now also answers for the time axis and
for a Track's header cell. The component takes items and an anchor and knows
nothing of the grid, which is exactly what it was built for.

**The zoom strip lives outside the board frame**, right-aligned under the
board's horizontal scrollbar, hidden in print and marked transient so saving
cannot capture it. **A reflow anchors on the top-left** of the view — the
leftmost visible column and the topmost visible minute — after any change of
zoom, height or step.

## Testing Decisions

A good test here asserts on the arithmetic's **answers**: which column a point
falls in, which activities a rectangle touches, where a landing puts an
activity, what a menu offers, what the document holds afterwards. Never on
markup — the DOM adapter has no seam by design, and the one thing that *is*
visual (the guide line, the reflow, the strip) is checked by hand.

The seams are the ones the board and the gestures already use. Nothing new in
the runner, no new module.

- **The inverse geometry** — a point to a column across unequal widths, at the
  first and last column and past both edges; a box's bounds; what a rectangle
  touches; the nearest box. Prior art: the board's rect and edge tests, and
  the lasso's.
- **The gesture machine** — the centre rule at a boundary between a wide and a
  narrow Track, a block aimed by its subject, the absolute flip threshold, the
  create-spanning-a-Day test, and the new width gesture (below the threshold
  it commits nothing, Escape abandons, a release commits one entry). Prior
  art: the drag, span, group and resize tests.
- **The landing** — a regression seam rather than a changed one: the existing
  tests must pass untouched, which is the evidence for notes 244.
- **The board's layout** — a column carrying its width, the gridlines at each
  step, and the strict `show ≡ print` comparison still identical. Prior art:
  the board tests and the mode test, which was written before the first
  affordance existed precisely to hold this.
- **The model** — the three new optional sizes, their defaults on read, their
  setters, and validation reporting an absurd or non-numeric one at its own
  path. Prior art: the view and model tests.
- **The menu as data** — the time axis's two items and the Track's width item,
  and the new target kinds. Prior art: the menu test.
- **The store** — the width gesture's half, the setters' undo entries, and a
  validating document after each. Prior art: the menu-store and editing tests.
- **The reader's zoom** — the step, the bounds and the persistence, driven
  through the passed-in storage interface with a plain map. Prior art: the
  mode test, which does exactly this for edit mode.
- **Autoscroll** — the board's maximum scroll with unequal columns. Prior art:
  the autoscroll test.
- **The pinning test** (notes 240) — a box's rows × the measured row height
  equals the inverse geometry's pixels, for an on-grid and an off-grid
  activity. This is the one genuinely new assertion, and it exists because the
  vertical now has two units.

**The browser pass** is larger than the last two slices' and should be
budgeted as such: every gesture — move, resize, whole-day extend, create,
lasso, autoscroll, and the keyboard's `D`/`E`/`C`+arrow — tried at two
different column widths and two zooms, plus the guide line, the reflow, the
strip, the scroll anchor, and both themes. At each zoom step and each row
height, slice 1's rung ladder must still clamp the names on whole lines
rather than on half of one. The sample camp in `dev/` gains two
Tracks of deliberately different widths and a non-default row height.

Before any ticket is done: four typecheck projects, the tests, the build, and
the browser. Reading the code is not trying it.

## Out of Scope

- **Reordering Tracks or Days.** Neither mutation exists, and dragging a
  column to move it is a different gesture from dragging its edge.
- **Hiding and showing Tracks, adding and removing them, and the header
  fields.** The third slice, which inherits the header hit-testing this one
  starts for the Track edges.
- **The header fields wrapping and gaining height to show their title.**
  Named by Julien on 2026-10-26 and deliberately left to the header slice.
- **« Fit to page », auto-fitting a column to its content, and double-click
  to fit.** None has a definition until the painter can measure text.
- **The ruban.** It will hold the planning's configuration and may mirror the
  time axis's two settings; nothing here waits on it, and the zoom strip is
  placed where the ruban will not want the room.
- **Phone mode**, explicitly — it gets its own entry point beside the board's
  layout and is not a consideration of the zoom's range.
- **Print and PDF.** This slice makes them cheaper (one property carries the
  scale, and the sizes travel in the file) and does not build them.

## Further Notes

The two reversals are the thing most likely to be mistaken for a mistake by
whoever reads DECISIONS.md next, so the ticket that records them should say
plainly that 2026-10-07's two entries are superseded and why — a split made
before zoom existed, protecting a case that turned out not to be wanted.

Decision 236's rule — *measure, do not compute* — is the one that keeps this
slice's risk contained. Every temptation to reconstruct a pixel from the
document's `ch` and the zoom is a place where JavaScript and the layout engine
can disagree, and the symptom would be a drag that lands one column off only
at certain zooms, which is the worst kind of bug to find by hand.

Slice 1's log records that its decisions 204 and 213 were superseded during
the build, so a reader arriving here in search of the stacked-or-shared
switch that slice first specified will not find it: the blocks are always
side by side. What held is 212 — no count, no measurement — and the `em`
unit, which is the half this slice depends on.

Decision 225 changes the feel of a move on a board that has not changed shape
at all: the crossing happens when the box's centre passes a column edge, where
today it happens at half the travel. It wants its own line in the browser pass
rather than being noticed later as a regression.
