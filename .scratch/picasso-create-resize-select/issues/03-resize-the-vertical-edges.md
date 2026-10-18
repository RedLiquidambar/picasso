# 03: Resize on the top and bottom edges

**Status:** done

**Blocked by:** 01

**What to build:** a leader puts the pointer on an activity's bottom edge,
the cursor becomes a resize cursor, and a drag changes when the activity
ends. The top edge changes when it starts. The press that aims at the edge
also *selects* the activity, and the resize begins straight away if the
hand keeps holding — one motion, not a click and then a drag (notes 87).
From the keyboard, `E`+↓ and `E`+↑ move the end and `E`+Shift+↑/↓ move
the start (notes 46).

An activity never shrinks to nothing: the moving edge stops one slot short
of the fixed one. It never turns inside out either — dragging one edge past
the other clamps rather than swapping them, because a flip would make
`E`+↑ mean "shorten" until it suddenly meant "lengthen upward" (notes 23,
95). The grid's hours are a wall here as everywhere, and the clamp is
visible rather than merely duration-preserving: the end stops at the last
hour and the start stays put.

Two things this ticket must get right because the foundation's prototype got
them wrong first (notes 78). The handles are **elements that overflow their
box by three pixels**, not regions computed from its rectangle: aiming at a
visible edge misses it by a pixel or two *outward*, and arithmetic handles
turned the gesture into a deselection. Their thickness is
`3px + min(12px, 30%)` vertically and `3px + min(14px, 25%)` horizontally,
so a one-slot activity still has a body left to grab by. The consequence is
that the box can no longer clip its own content — the handles would be
clipped with it — so its text is clipped by an inner element instead.

The handles are **never visible** in any state. They exist for the hit test
and for the cursor, which is the real announcement and is already free; a
permanent mark on the selected box would compete with the ring and the glow
(notes 15, 101). The side handles are built here too, with their
`ew-resize` cursor, but they do nothing until ticket 04.

The clamping goes beside the existing landing arithmetic, as a fixed-edge
landing: one edge moves, the other does not, one slot is the floor and the
grid's hours are the wall. It serves both the pointer and `E`, which is
what keeps them from disagreeing (notes 91).

- [x] Four handle elements per box in edit mode, overflowing by 3px, at the
      thicknesses above, invisible, carrying `ns-resize` / `ew-resize`
- [x] The box no longer clips its own content; an inner element does
- [x] A press on a handle selects the activity and begins the resize in one
      motion, whether or not it was selected
- [x] A press on a handle that never crosses the 8-pixel threshold is a
      plain click: it selects and nothing else (notes 93)
- [x] Each edge resizes from the pointer and from `E`, and a test asserts
      the two produce the same document
- [x] One slot is the floor from both directions; the grid's hours clamp
      with the fixed edge untouched; no flip when one edge passes the other
- [x] A common activity resizes like any other
- [x] `E` does nothing while more than one activity is selected (notes 11,
      104)
- [x] A handle press on a member of a multi-selection collapses the
      selection to that activity and resizes it (notes 94)
- [x] Escape and a lost pointer abandon the resize; the selection the press
      made stands (notes 93)
- [x] The mode invariant still holds: `show` and `edit` produce identical
      columns, gridlines, header rows and boxes — the handles are painter
      work and change no geometry (notes 35)
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Resizing a one-slot activity, a long one and a common activity, from
      both edges, was tried in a browser — including the case that failed at
      the prototype: aiming at the bottom edge and missing it slightly
      downward

## Comments

**2026-10-17 — implemented, one box left: the browser pass.** Branch
`editor/resize`. `npm run typecheck` (four projects), `npm test` (318 pass,
300 before) and `npm run build` are green. The new suite is
`tests/resize.test.ts` (18 tests), and the only change to an existing one is
in `tests/drag.test.ts`, where the two resize kinds left the list of kinds
the gesture machine refuses — which is this slice's own way of recording
that a ticket turned a kind on.

What the ticket did not settle and had to be decided:

- **The side handles win the corners.** They are painted last, so a press in
  a corner is an `ew-resize` rather than an `ns-resize`. Measured both ways
  on paper: with the sides last a one-slot activity keeps a side handle its
  whole height, where the other order left it 7px of 18; the cost is 14px at
  each end of a top or bottom handle that is a column wide. The prototype's
  failure was mid-edge, not in a corner, so the corner is where the cheaper
  loss belongs. Until ticket 04 answers for `'span'`, a corner press
  therefore selects and starts no gesture.
- **The resize goes through `resizeActivity`**, the mutation the model
  already had beside `moveActivity`, rather than through `moveActivity` with
  a start and an end. It is the model's own name for this change and it
  validates the span it produces.
- **`landEdge` returns a whole `Landing`**, Day and Track included (both
  taken unchanged from the activity), rather than a start and an end. That is
  what lets the preview, the outline and `samePlace` be the same code for a
  resize as for a move.
- **`resizeSelection(edge, direction)`** takes `'up' | 'down'` and not a
  `WalkDirection`: `E`+←/→ is ticket 04's gesture and not a narrower case of
  this one. While `E` is held, ←/→ still walk the selection exactly as they
  did before this ticket — ticket 04 is where they stop doing that.
- **A resize keeps the cursor where it was** and moves the head onto the
  activity resized. A resize is about one activity's hours and says nothing
  about which column the keyboard is in.
- **`.board-box-sizing`** is the class the adapter puts on the box while an
  edge is in hand, so the cursor stays `ns-resize`: `board-box-dragging` says
  `grabbing`, and the box is not being carried anywhere.
- **The box's text is clipped at its CONTENT box now**, not its padding box,
  since the clip moved to an inner element. Three pixels vertically, which
  only a two-line name in a short box could notice.

**Still outstanding — the browser pass.** No browser in the session that
wrote this, and this is the ticket where that matters most: the handle sizes
were tuned by hand and the prototype's failure was purely tactile. What needs
trying, with `npm run dev`:

- the bottom edge of a long activity, aimed at and **missed slightly
  downward** — the prototype's exact failure, which must now resize rather
  than deselect;
- the top edge of the same, and both edges of a one-slot activity (18px
  tall): there must still be a body in the middle that drags the box instead;
- both edges of a common activity — including whether the band's own top edge
  is reachable where a timeline box sits on it, which the stacking order may
  well cover;
- a press on an edge that does not travel: it selects, and the box does not
  move;
- Escape and alt-tab mid-resize, and a resize that runs into the grid's last
  hour with the board autoscrolling;
- hovering all four edges for the `ns-resize` / `ew-resize` cursors, and
  checking that nothing visible appears on the box in any state — selected
  included;
- `E`+↓/↑ and `E`+Shift+↑/↓, held, with the key repeating;
- that a short box's name still reads as it did before the text moved into an
  inner element.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
