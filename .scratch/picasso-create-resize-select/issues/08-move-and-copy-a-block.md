# 08: Moving and copying a block

**Status:** done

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

- [x] Dragging a member of a multi-selection moves every member rigidly
- [x] `D`+arrow moves the block, and a test asserts it produces the same
      document as the equivalent drag
- [x] The whole block stops when any member reaches the grid's end or the
      board's first or last column
- [x] A press outside the selection collapses to that activity; inside keeps
      the selection; Ctrl-press adds and then drags
- [x] A Ctrl-press that REMOVES an activity from the selection begins no
      gesture, so the hand cannot drag what it just deselected
- [x] Ctrl-drag copies, of one activity and of a block; the clone is what is
      created and the originals do not move
- [x] Copies carry label, Category, Responsible and Team, get fresh ids, and
      land selected
- [x] The modifier flipped mid-drag changes what the drop does
- [x] Ctrl is ignored during a resize and during a whole-day extend
- [x] One undo entry per group move and per group copy; undo restores the
      selection that was live before it
- [x] A group drop that changes nothing pushes no entry
- [x] A block containing a common activity moves correctly, Day-wise where
      the band is concerned (notes 72)
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Moving and Ctrl-copying a block of three across Tracks and into
      another Day, and a block clamping at the grid's end, were tried in a
      browser

## Comments

**2026-10-18 — implemented, browser pass outstanding.** Built on
`editor/create-resize-select` after ticket 07. `npm run typecheck`, `npm
test` (425) and `npm run build` are green. `tests/group.test.ts` is the new
suite; `copyActivity` has its case in `model.test.ts`. Two existing tests in
`multi-selection.test.ts` stated the pre-08 behaviour in their own comments
("a group move is ticket 08") — `D`+arrow collapsed to the head — and were
rewritten to the new contract: the block moves and stays selected, undo
gives the selection back.

Where the build is:

- `landGroup` in `board/landing.ts` is the rigid group landing, and
  **replaces** `landActivity` (and `clampStart`) rather than sitting beside
  it: one arithmetic for one activity and for many, so the pointer and
  `D`+arrow cannot disagree and a single move is just a block of one.
- `movePreview` in `drag.ts` asks it; `moveSelection` in `store.ts` asks it
  too. `copyActivity` in the model makes a copy under a fresh id.
- `main.ts`: the press rules, a clone and an outline per member, and Ctrl
  read live (`keyed`) and once more at the drop.

Things the ticket left open, decided here:

- **A Ctrl-press that removes an activity begins no gesture** — the ticket's
  own reading. The check is in the adapter (`picking.add && !selected`), the
  store only does the toggle.
- **A press inside a block does not collapse it; a click that never
  travels does.** `clickBoard` takes `keep`, which leaves the selection
  whole and remembers who was pressed; `commitGesture` collapses to that one
  when the hand never crossed the threshold. Without the second half, a plain
  click on a member of a multi-selection — which ticket 06 made collapse —
  would stop collapsing.
- **The block moves by what the GRABBED activity snaps to.** The time delta
  is the lead's (`snapToStep` of its start plus the travel), applied to every
  member, so an off-grid member keeps its stray minutes and the block keeps
  its shape. For one activity this is exactly the old arithmetic.
- **A block with a band in it steps Track activities by columns and the band
  by Days**, each by its own rule (notes 72). They can part company: a block
  moved one column leaves its band where it was. Only the Track members
  clamp the columns, only the time clamps for everyone.
- **A Day-crossing block keeps its column shape**, not its Track shape: the
  members take the columns their offsets land on, whichever Day and Track
  those are, and a hidden Track is skipped because it is not a column.
- **`D`+arrow carries the whole selection, led by the head** (stepping from
  the head's own start), and leaves the block selected with head and anchor
  as they were. It used to collapse to the head.
- **Ctrl held AT THE PRESS counts.** A Ctrl-press on an unselected activity
  adds it, and a drag from there copies the enlarged block, as in a file
  manager. The alternative — Ctrl spent by the press and re-armed by a
  release — would make a cold-start copy impossible, since Ctrl on a selected
  activity removes it. If it surprises: `hold()` is where `mods.copy` starts.
- **A copy dropped exactly on its original makes nothing**, and if that is
  every member it is no edit. Stacking an identical activity on itself is
  never what a hand that went out and came back meant.
- **Copies land selected, head on the copy of the head**, anchor with it,
  cursor on its column. The originals end up unselected.
- **The Ctrl at the drop is the one that counts.** `pointerup` re-states the
  last point with the event's own `ctrlKey`, and a Ctrl press or release with
  the hand still re-runs the preview; the originals fade only while moving.
- **The readout says "Copy" and how many** when it is a copy or a block, in
  words, because a faint original and a clone are easy to misread at a
  glance. French strings added.

Still to try by hand in a browser: moving and Ctrl-copying a block of three
across Tracks and into another Day; a block clamping at the grid's end; the
Ctrl press and release mid-drag; one that mixes a band; and that a click on
a member of a block collapses on release, not on press.

**2026-10-18 — amended by Julien after trying it: the hand decides, not the
press.** The first build toggled a Ctrl-press at once and began no gesture
when it removed an activity, which made copying a SELECTED activity
impossible. Reversed:

- **A Ctrl-press on a box's body is held.** Release without travel makes the
  toggle (add or remove) as before. A drag is a copy-drag: from a SELECTED
  activity it copies the whole selection it is in; from an UNSELECTED one it
  copies just that activity, and the copies landing selected is what lets go
  of the earlier selection. This supersedes "A Ctrl-press that REMOVES an
  activity begins no gesture".
- **A held `C` is the same modifier as Ctrl** for the drag (`COPY_KEYS`,
  `copying()` in `main.ts`), live like Ctrl, flipped by pressing or
  releasing it mid-drag. `C` + click is a plain click: the toggle belongs to
  Ctrl. ⌘ counts as Ctrl.
- **A Ctrl-press on an edge handle is unchanged**: it toggles at once, and
  one that removed the activity begins no resize. Ctrl means nothing to a
  resize, so there is nothing to defer.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
