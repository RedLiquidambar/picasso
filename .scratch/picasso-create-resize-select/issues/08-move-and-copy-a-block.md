# 08: Moving and copying a block

**Status:** ready-for-agent

**Blocked by:** 01, 06

**What to build:** a leader with three activities selected drags one of them
and all three move, keeping their shape. Ctrl held, the drag copies instead
— and the floating clone is what gets created while the originals stay put
at full strength, because the first build at the prototype moved the
original and left the copy behind, and it read exactly backwards (notes 20,
75). `D`+arrow moves the block too.

The block **clamps as a whole**: if any member would pass the grid's last
hour, the whole block stops. Clamping members independently would silently
deform it (notes 24). That arithmetic goes beside the existing landing work
as a rigid group landing, serving the pointer and `D`+arrow alike (notes 91).

What a press means, against an existing selection (notes 94, and 57's
convention read for a left press):

- **inside** the selection → the block moves, the selection untouched;
- **outside** it → collapse to the pressed activity, then move that;
- **Ctrl on an unselected activity** → add it, then drag the enlarged block.

A press on an **edge handle** is not this: it collapses to its own activity
and resizes, because a handle is unambiguous about which activity it is
about. Ticket 03 already built that.

**One case notes 94 does not cover, found while merging ticket 06:** a
Ctrl-press that *removes* an activity from the selection. The adapter toggles
the selection and then begins a move of the pressed activity regardless, so
Ctrl-clicking a selected activity and then moving the hand drags the very
activity just deselected. Notes 94 settles the adding case and says nothing
about this one. Decide it here: the straightforward reading is that a Ctrl-press
which removes begins no gesture at all — the hand said "not this one", and
dragging it next would be the opposite.

A copy carries label, Category, Responsible and Team and gets a **fresh
id**, so it is a new activity and not an alias, and the copies land
selected (notes 20, 90). The modifier is read **live**, so the leader can
change their mind mid-drag; Ctrl means nothing at all during a resize or an
extend, so the modifier has one meaning and not three.

One undo entry for the whole thing, however many activities moved or were
created (notes 6).

- [ ] Dragging a member of a multi-selection moves every member rigidly
- [ ] `D`+arrow moves the block, and a test asserts it produces the same
      document as the equivalent drag
- [ ] The whole block stops when any member reaches the grid's end or the
      board's first or last column
- [ ] A press outside the selection collapses to that activity; inside keeps
      the selection; Ctrl-press adds and then drags
- [ ] A Ctrl-press that REMOVES an activity from the selection begins no
      gesture, so the hand cannot drag what it just deselected
- [ ] Ctrl-drag copies, of one activity and of a block; the clone is what is
      created and the originals do not move
- [ ] Copies carry label, Category, Responsible and Team, get fresh ids, and
      land selected
- [ ] The modifier flipped mid-drag changes what the drop does
- [ ] Ctrl is ignored during a resize and during a whole-day extend
- [ ] One undo entry per group move and per group copy; undo restores the
      selection that was live before it
- [ ] A group drop that changes nothing pushes no entry
- [ ] A block containing a common activity moves correctly, Day-wise where
      the band is concerned (notes 72)
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Moving and Ctrl-copying a block of three across Tracks and into
      another Day, and a block clamping at the grid's end, were tried in a
      browser
