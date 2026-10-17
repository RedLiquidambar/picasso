# 03: Resize on the top and bottom edges

**Status:** ready-for-agent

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

- [ ] Four handle elements per box in edit mode, overflowing by 3px, at the
      thicknesses above, invisible, carrying `ns-resize` / `ew-resize`
- [ ] The box no longer clips its own content; an inner element does
- [ ] A press on a handle selects the activity and begins the resize in one
      motion, whether or not it was selected
- [ ] A press on a handle that never crosses the 8-pixel threshold is a
      plain click: it selects and nothing else (notes 93)
- [ ] Each edge resizes from the pointer and from `E`, and a test asserts
      the two produce the same document
- [ ] One slot is the floor from both directions; the grid's hours clamp
      with the fixed edge untouched; no flip when one edge passes the other
- [ ] A common activity resizes like any other
- [ ] `E` does nothing while more than one activity is selected (notes 11,
      104)
- [ ] A handle press on a member of a multi-selection collapses the
      selection to that activity and resizes it (notes 94)
- [ ] Escape and a lost pointer abandon the resize; the selection the press
      made stands (notes 93)
- [ ] The mode invariant still holds: `show` and `edit` produce identical
      columns, gridlines, header rows and boxes — the handles are painter
      work and change no geometry (notes 35)
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Resizing a one-slot activity, a long one and a common activity, from
      both edges, was tried in a browser — including the case that failed at
      the prototype: aiming at the bottom edge and missing it slightly
      downward
