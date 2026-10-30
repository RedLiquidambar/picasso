# 02: The rows, and the zoom

**Status:** done (2026-10-30)

**Blocked by:** 01

**What to build:** a board a leader can zoom. A discreet control at the bottom
right takes it from 20% to 300% in steps of 10%, it is remembered for this
machine and never written into the file, and everything on the board scales
together — the grid, the header band, the text and the handles.

**The painter stops emitting pixels** (notes 240). A box carries unitless row
counts — its minutes divided by the step, fractional where an activity sits
off the grid, so 15:45 on a half-hour grid is row 17.5 — and the stylesheet
multiplies by one `--row-height`. Multiplication of a length by a number only:
no `@property`, no `calc()` division by a variable. The painter therefore
contains **no pixels and no zoom at all**, which is what makes the next part
possible.

**Zoom is one font-size multiplier on the board root** (notes 241). Nothing
else. A width in character widths and a row height in `em` are font-relative
and follow with no factor of their own, so app zoom and a browser's ctrl+wheel
become the same thing as far as the geometry is concerned — and ticket 01's
measured metrics see the zoomed result without knowing zoom exists.

This is load-bearing for something already shipped: slice 1's box layout
clamps its Responsibles and Teams through a **ladder of some twenty `em`
container rungs** keyed to a 1.15em line. A zoom applied anywhere but the font
size breaks every rung at once. The browser pass has to confirm the names
still clamp on whole lines at each step.

Because zoom is one custom property, **changing it needs no repaint** — it
reflows through CSS, where today every box would be rebuilt.

**The strip** lives outside the board frame, right-aligned, immediately below
the board's horizontal scrollbar — a native scrollbar cannot hold controls, so
this is how « the same bar as the horizontal scroll » is achieved, and it is
where a spreadsheet's status bar puts it. It must never print and never be
captured into the saved file. It must not go in the board frame's own grid,
which holds the legend and responsibles blocks — content the document placed,
and the one thing a mode must never disturb.

**A reflow anchors on the top-left** (notes 243): the leftmost visible column
and the topmost visible minute stay where they are, so zooming out at Thursday
afternoon does not land the reader in Tuesday.

A default `--row-height` standing in for the document's is enough here; the
document owns it from ticket 03.

- [x] The painter emits row counts and no pixels; the stylesheet owns the
      multiplication
- [x] An off-grid activity draws at a fractional row
- [x] Zoom runs 20% to 300% in steps of 10%, with a floor for correctness only
      (a zoom reaching zero must not divide by zero in the metrics)
- [x] Zoom is one font-size multiplier: the grid, the band, the text and the
      handles scale together
- [x] Zooming does not repaint the board
- [x] The zoom is remembered under one global key in the reader's storage,
      driven through the passed-in storage interface so a test supplies a
      plain map; an absent, hand-written or nonsensical value reads as 100%
- [x] The strip is absent from print and absent from the saved file
- [x] A zoom change keeps the leftmost column and the topmost minute in place
- [x] **Browser pass:** drag, resize, create and lasso at 60% and at 250%;
      slice 1's name-clamping ladder lands on whole lines at every step; the
      strip sits under the horizontal scrollbar at the right; both themes;
      print shows no strip
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
