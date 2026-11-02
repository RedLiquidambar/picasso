# The grid's shape and the time axis — the design log

Status: **built and recorded** (2026-10-30). Designed 2026-10-26. The grilling session ran over
four rounds on 2026-10-25/26; every decision below was put to Julien and
answered. Numbers continue the project's one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, and 222–245 are this tree's.

The second of the three slices from the scoping session of 2026-10-24. It
follows *what an activity says* because that slice changed what a box
contains, and this one exists to let a leader tune the board around that
content. The third is *the header*.

**Shipped against this log.** All of 222–245 as written, except — see
`docs/DECISIONS.md` 2026-10-30, « Écarts »: the row span is a **submenu of five
values** (10/15/20/30/60) and not a free number; typed numbers in a menu are
**written when it closes** (Escape cancels); the menu and the width drag apply
to the **whole header** (the click's x picks the Track), with one grip per
column over its whole height; a column drag **never autoscrolls vertically**;
the **default width stays the stylesheet's** rather than being written in `ch`
(234), the menu showing the measured one; a box in a lane is aimed by its
lane's centre, and a block led by a band counts columns by rounded travel; the
zoom strip has a slider. Ticket 05's flip threshold is 34px.
**Deferred**: the header slice (fields, Tracks, Days), the ruban mirroring the
axis settings and the zoom strip, print/PDF's one-property scale. The DOM
adapter has no test seam; every ticket's browser pass was done by Julien
(2026-10-27 to 2026-10-30).

**Two written decisions are reversed here, 228 the more deeply.** Read 228
and 223 before anything else, and before re-reading DECISIONS.md 2026-10-07.

## The two reversals

228. **The snap step IS the row span. One parameter, not two.** DECISIONS.md
    2026-10-07 — « Le pas d'aimantation est celui du planning ; la densité des
    lignes est un autre réglage » — split them deliberately, so that one could
    place at the quarter-hour while drawing only half-hours. That is reversed:
    `grid.slotMinutes` is the row span **and** the snap step, as in a
    spreadsheet, where content cannot sit outside the grid.

    Julien's reasoning, which is the better model: one row per hour means you
    place by the hour, and two numbers for one visible thing is two numbers to
    keep in your head. What the old decision was protecting — a board whose
    lines are coarser than its placements — turns out not to be wanted.

    **What does not change, and is the point of the reversal being safe:**
    existing activity times are never rewritten. An activity snapped to 15:45
    keeps 15:45 when the display moves to half-hours, and is *drawn* at half a
    row, because the painter positions by minutes and always has. Only the
    next move or resize of it snaps to the new step — and `stepFrom` already
    steps an off-grid time *onto* the grid, so that move lands on 16:00. The
    code needed for this part of the slice is therefore **none**:
    `gridlines()` already draws one line per `slotMinutes`, and `snapToStep`
    and `stepFrom` already read it. The feature is making it reachable.

223. **Column width, row height and the step are DOCUMENT data, not reader
    comfort.** The same 2026-10-07 entry put line density and slot height in
    `localStorage` (« deux chefs qui lisent le même fichier à deux zooms
    doivent imprimer le même picasso »), and `view.ts`'s header says reader
    comfort « is NOT here and never will be ».

    Reversed, and the old reason is better served by the reversal: that
    decision was made before zoom existed as a separate control, and it was
    protecting print fidelity against one knob doing two jobs. Split into
    *document size* and *reader zoom*, print fidelity is protected by the
    sizes travelling in the file. Nothing is reader-local now except the zoom
    itself, which is 233.

## What a column is

222. **A Track's width is stored in character widths (`ch`).** Excel's own
    unit, and the one that makes « this width fits *Patrouille des Écureuils* »
    a statement that stays true when the font changes. Stored as a plain
    number with `ch` implied, as `slotMinutes` implies minutes. Rejected:
    millimetres (decouples a width from the text it exists to hold — six names
    at 10pt is four at 14pt and nothing warns you), rem, and a unitless
    multiplier of each surface's base (surface-neutral, but then the document
    cannot say what it actually wants).

235. **The time axis's width is `view.axisWidth`, also in `ch`.** It is not a
    Track, so it cannot hang off one; and `view` is layout intent the document
    owns, where `grid` is what the planning can *express* — a label column is
    not that. It holds no camp data, which argues for reader-local, but it
    decides where every column starts and therefore what fits on a printed
    page, so it travels.

234. **A new Track gets the default width, never its neighbour's.**
    Inheriting is the kind of convenience indistinguishable from a bug the
    first time it surprises someone. The default is today's `--board-col-width`
    expressed in `ch`.

224. **A width is set by dragging the Track's header edge, and by a number in
    the Track's context menu.** The drag is the spreadsheet idiom and is what
    makes it feel right; the number is what makes it *precise*, and it is also
    what makes the feature verifiable at the store seam before any new gesture
    exists. Rejected: drag only — a width reachable only by dragging cannot be
    set exactly, and « double-click to fit » has no definition until the
    painter can measure text.

232. **The drag shows a guide line and reflows on release**, with the width
    beside the line. Forced as much as chosen: finding 68 says nothing can
    repaint during a gesture, because the dragged element holds the pointer
    capture and replacing it kills the drag at the next move — and a live
    reflow would be repainting the header band that contains the very handle
    being dragged. The guide line also gives an honest place for the number.

237. **The edge drag is a kind of the board's gesture machine, not a handler
    of its own.** It inherits the four properties it needs — the 8px
    click/drag threshold, Escape cancels, one undo entry, and *a press commits
    nothing the hand has not confirmed by travelling*. The fit is better than
    it first looks: the header band and the body share one column template, so
    the same measurement locates a header cell's edge and a grid column's. A
    second gesture mechanism in the shell is how the slice's principle stops
    being true.

## What the gestures do when columns differ

225. **A move's destination column is the one the SUBJECT BOX's centre is
    over** — when more than half the box is drawn over another column, that
    column is the destination. Today it is `Math.round(delta.dx / colWidth)`,
    travel rounded to columns, which has no referent once widths differ: you
    would move two columns for one column of travel between a 5ch Track and a
    14ch one.

    This generalises something that already exists rather than inventing
    something: `dayAcross` already moves a common activity by comparing **Day
    centres**. So timeline boxes and bands now agree, which is a better reason
    for the rule than the one first proposed (the grab point). It is a real
    change of feel on a uniform board too — the crossing happens at the edge
    rather than at half travel — so it needs a browser pass, not a quiet
    substitution.

229. **For a block, the subject's centre decides, and the block keeps its
    shape.** A move carries one column delta for every member, and reading
    each member's own centre would deform the block, which the second slice
    calls the worst edit it could make. The gesture already has a SUBJECT
    (notes 85, 86) and this is what it is for. Rejected: the leftmost member
    (independent of the hand, but then the hand is not aiming anything), and
    the block's bounding centre (a selection's own membership would change
    where it lands, which surprises you via the thing off to the right you had
    forgotten about).

230. **The travelling clone keeps its original dimensions; the snapped
    outline takes the DESTINATION column's width.** The two halves of the
    preview answer two different questions — what is in your hand, and the
    slot it will drop into — and under variable widths the second answer now
    includes « it will be narrower ». A wide clone over a narrow outline reads
    exactly right. Writing it down is what stops someone later simplifying one
    into the other.

226. **The whole-day flip threshold becomes absolute pixels.**
    `SPAN_FLIP_COLUMNS = 0.3` was confirmed by hand against 0.5 and 0.8, but
    `DRAG_THRESHOLD_PX = 8` sits a few lines above it carrying the opposite
    principle, stated outright: a threshold is a property of the hand, not of
    the grid, because zoom makes grid units meaningless. Variable widths
    finish the argument — 0.3 of a 5ch Track is a different hand movement
    from 0.3 of a 14ch one. One hand-tuning pass picks the number; 0.3 × 7rem
    ≈ 34px is where to start, being what was confirmed.

    Julien's note, worth keeping because it sizes the risk: for the user it
    makes little difference whether the flip is at 0.3 or 0.5 — you keep
    moving the pointer until you get what you want.

244. **`landing.ts` needs no change at all** — a finding, not a decision.
    `landGroup` takes `columns` as a delta of column *indices* and
    `landOnTrack` takes an index; both are unit-free with respect to width.
    All the width arithmetic is in `hit.ts` (the inverse geometry) and
    `drag.ts` (the gesture), which is what the foundation's separation of
    « snapping lives once, in landing » was for.

## The vertical, and the zoom

231. **Row height × step: the grid gets SHORTER.** `pxPerMinute = rowHeight /
    slotMinutes`, so moving from one row per quarter-hour to one per hour
    makes the board four times shorter, each row still its set height but
    covering four times the time. That is what a spreadsheet does — fewer
    rows, shorter sheet — and it is what makes « one row per hour » a useful
    way to fit a twelve-day camp on a page. Rejected: keeping the board's
    total height and stretching the rows, which would make the row height a
    consequence rather than a setting.

240. **The painter emits ROWS, not pixels.** A box carries
    `--offset-rows` and `--height-rows` — unitless, fractional
    (minutes ÷ `slotMinutes`; 15:45 on a half-hour grid is row 17.5) — and the
    stylesheet multiplies by `--row-height`. Pure multiplication of a length
    by a number, needing no `@property` and no `calc()` division by a
    variable. **The painter therefore contains no pixels and no zoom.**

    Three things fall out of it, which is why it is right rather than merely
    clever: **zoom needs no repaint** (one custom property reflows through
    CSS, where today every box would be rebuilt); **print gets its scale by
    overriding one property** in `@media print` instead of threading a second
    `pxPerMinute` through a second painter; and it is what `layout.ts`'s own
    header already promises — « every geometric question in MINUTES and COLUMN
    INDICES, never in pixels, and each surface multiplies by its own scale ».
    Until now the painter was the surface, multiplying in JavaScript.

    **The cost, named so it is not discovered:** the vertical geometry now
    exists in two units — rows for the painter, pixels for the pointer and the
    lasso, since `boxRect` must keep answering in pixels. That is not two
    copies of the geometry (the minutes are still single-source) but it is two
    unit conversions from it, and this repo's rule is that two things which
    must agree need something holding them together. Hence the pinning test:
    rows × the measured row height equals `boxRect`'s pixels, for an on-grid
    and an off-grid activity.

236. **Zoom is a CSS multiplier, and the metrics are MEASURED in both axes.**
    `measure()` already reads `getBoundingClientRect()`; it now also reads the
    used column widths (from the resolved grid template, or the columns' own
    offsets) and the vertical scale (the body's rendered height ÷
    `spanMinutes`). So `BoardMetrics` is entirely measured and **JavaScript
    never knows the zoom factor**.

    *Measure, do not compute* is the rule to carry: reconstructing the edges
    from `Track.width × ch-in-px × zoom` means JS re-deriving what the layout
    engine has just decided, and the two will disagree over rounding, a
    loading font, or a browser zoom on top. Once per gesture, as the metrics
    already are (notes 70).

241. **Zoom is exactly ONE font-size multiplier on the board root.** Widths
    in `ch` and the row height in `em` are font-relative, so they follow with
    no factor of their own — including slice 1's `em`-based container query,
    which keeps working untouched. App zoom and browser zoom then behave
    identically, which leaves one thing to reason about instead of two.
    Consequence accepted: the text always scales with the grid, as it does in
    Excel and in a browser. Rejected: a separate `--zoom` applied to the font,
    the template and the rows independently — an independence nobody asked
    for, and three places to forget the factor.

227. **20% to 300%, in steps of 10%, with no cleverness.** No stops list, no
    edit-mode clamp. Julien's call, and his reason: if someone zooms out until
    editing is awkward, that is their business, and nobody will. A floor
    exists for correctness only — zoom reaching zero divides by zero in the
    metrics — not as a feature. Phone mode is explicitly not a consideration
    here; it gets its own entry point (notes 36).

242. **The row height is stored font-relative and shown in POINTS.** « Hauteur
    de ligne : 18 pt », converted at the single point of entry using the
    board's base font size. A percentage was recommended and refused. Points
    are interpreted at the base font size, so the number shown is the row's
    printed size at 100% — which is exactly what a point is for, and why the
    number does not change when you zoom.

    A Track's width needs no conversion: stored in `ch`, shown as characters.

233. **One global `picasso-zoom`, not one per document**, in the reader's
    storage under the convention `mode.ts` already uses. Zoom tracks your
    screen, not a particular camp: if 110% suits your laptop it suits every
    planning you open — where edit mode is per-document because it is about
    trust in one specific file.

238. **The zoom strip lives OUTSIDE the board frame**, right-aligned, below
    the board's horizontal scrollbar — the position a spreadsheet's status bar
    puts it in. A native scrollbar cannot contain controls, so « in the same
    bar as the horizontal scroll » is achieved by a thin strip immediately
    under it, which reads as one bar. It must never print and must never be
    saved into the file. Rejected: a row inside the board frame's grid, which
    would put chrome among the legend and responsibles blocks — content the
    document placed, and the one thing a mode must never touch (notes 37).

243. **A reflow anchors on the TOP-LEFT of the view.** Changing the zoom, the
    row height or the step changes every pixel offset, so the scroll position
    stops pointing at the same part of the camp — zoom out at Thursday
    afternoon and you land in Tuesday. The leftmost visible column and the
    topmost visible minute stay where they are, which is the spreadsheet
    behaviour and is defined whether or not anything is selected. Rejected:
    the viewport's centre (better for a zoom, worse for a row-height change,
    which would drift the corner you were reading) and the selection (fails
    when nothing is selected, which is most of show mode).

## The menu

239. **The time-axis context menu survives, with two items**: the rows' span
    in minutes (which is the snap step, 228) and their height in points. The
    slice's other answers hollowed it out — the axis width became a drag
    (235, 224) and column widths went to the Track's own menu — and a ruban
    is coming that will hold the planning's configuration. Kept anyway: it is
    a few lines on a component that already exists and already serves the
    grid, it keeps this slice self-contained and verifiable without waiting
    for the ruban, and a right-click on the hours is where a leader would look
    for « how long is a row ». The ruban may mirror the two later; nothing
    here depends on it.

245. **The menu's target gains kinds.** `MenuTarget` today distinguishes an
    activity's box from a slot of empty grid. It now also answers for the time
    axis and for a Track's header cell. The component needs no change — it
    takes items and an anchor and knows nothing of the grid, which is what
    notes 54 required and what this slice cashes in.

## Decided now, built later

| Later slice | Carries |
|---|---|
| The header | the header's hit-testing, which this slice starts for the Track edges. (An earlier version of this line recorded « the header fields wrapping and gaining height to show their title » as a decision of 2026-10-26. That was a misreading: Julien confirmed on 2026-11-01 that the remark was not about the header, which stays nowrap with short values. See the header slice's notes 248.) |
| The ruban | mirroring 239's two settings; re-homing the zoom strip (238) |
| Print / PDF | 240's one-property scale, 223's travelling sizes |
| Phone mode | nothing — explicitly not a consideration of 227 |
