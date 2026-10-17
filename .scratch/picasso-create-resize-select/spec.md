Status: ready-for-agent

# Create, delete, resize, extend, select: a picasso you can build

Design log: [notes.md](notes.md) — decisions 81 to 109 from the grilling
session of 2026-10-11, continuing the editing foundation's numbering.
Numbers in parentheses below point at one log or the other: 1–80 are
`.scratch/picasso-editing-foundation/notes.md`, 81–109 are this tree's.

## Problem Statement

A Picasso file now edits — but it edits one verb. A leader can move an
activity to another time, Track or Day, and that is the whole of it. Every
other change a planning needs between its first draft and the camp still
means closing Picasso and opening the Excel file: adding the Friday
workshop somebody thought of this morning, deleting the hike it replaces,
stretching the Thursday raid from two hours to four because the walk is
longer than anyone measured, promoting a meal to run across the whole Day
once the patrols decide to eat together, or clearing a Saturday afternoon
that three patrols have each filled differently.

Those are not five conveniences. They are the difference between an editor
that can rearrange a planning somebody else wrote and one that can write
it. A leader building next summer's camp starts from an empty board, and an
editor that can only move cannot put the first activity on it.

The risk in building this badly is specific and visible in the current
code. `beginGesture` takes one `activityId`; `GesturePreview` carries one
`activityId`, one `landing`, one `outline`. Three of the five features
here have no activity at the grab — a create-drag starts on empty grid, a
lasso starts nowhere — or have N of them, because a group move is one
gesture over many activities. Bolted on as three more entry points, each
re-implements the 8-pixel threshold, the once-per-gesture metrics and the
autoscroll's idempotent re-entry, and the three copies drift. Equally: the
clamping that keeps a resize one slot tall and a group inside the grid is
the same *kind* of rule as the clamping already written once in
`landing.ts`, and writing it anywhere else is how the pointer and the
keyboard come to disagree about where the grid ends.

## Solution

Five verbs, each with a pointer half and a keyboard half, on one widened
gesture engine.

- **Create.** Drag on empty grid to pull out an activity; `N` to put one
  after the selected one. It arrives unnamed, uncoloured and selected (82,
  89, 90, 105).
- **Delete.** `Delete` or `Backspace`, one or many, one undo entry, and the
  cursor survives it (86, 99).
- **Resize.** Drag the top or bottom edge; `E`+↓/↑ for the end,
  `E`+Shift+↑/↓ for the start. One slot is the floor and the grid's hours
  are the wall, and it never flips (95).
- **Extend to the whole Day.** Drag a side edge outward to promote an
  activity to a common activity, inward to demote it back onto a Track;
  `E`+→ and `E`+← for the same two (96, 97).
- **Select several.** Ctrl-click one at a time, shift-click a range,
  shift-drag a lasso, shift+↑/↓ from the keyboard — then move the block,
  Ctrl-drag a copy of it, or delete it (92, 94, 106, 107, 108).

Underneath:

- **A gesture has a subject** (85), as a discriminated union, and the
  preview is a union on the same tag. One `beginGesture`, one `pointerAt`,
  one `commitGesture`, one `cancelGesture`, five cases.
- **`landing.ts` gains the rest of the clamping** (91): a fixed-edge
  resize, a two-point span, a rigid group.
- **`hit.ts` gains `hitRect`** (92), a rectangle to a list of ids, which is
  the lasso.
- **`mutations.ts` gains `removeActivity(doc, ids)`** (86) — the only new
  model code in the slice.
- **The painter stops clipping on the box itself** (78), so the handles can
  overflow it by the three pixels that make them reachable.

On screen a leader gets: a border that announces itself with a resize
cursor and starts resizing on the press that selects it; an activity pulled
out of empty grid with a dashed outline showing its span; a side drag that
flips an activity across the whole Day and back; a lasso; three activities
moving as one block and stopping as one block; and a `Delete` that leaves
the keyboard exactly where it was.

## User Stories

### Creating an activity

1. As a leader, I want to drag downward on empty grid to create an activity
   there, so that I can fill an empty board without a menu.
2. As a leader, I want to drag *upward* and get the same activity, so that
   the gesture works whichever end of the span my hand starts at (29).
3. As a leader, I want the new activity to be on the Track I pressed on even
   if my hand drifted sideways while pulling down, so that a long drag never
   puts it on the patrol next door (100).
4. As a leader, I want a drag that spans the whole width of a Day to create a
   common activity instead, so that declaring a shared meal is one gesture
   and not two (103).
5. As a leader, I want a Day showing only one Track to create an ordinary
   activity however wide I drag, so that a gesture whose result I could not
   see does not happen at all (103).
6. As a leader, I want a created activity's span snapped to the planning's
   own step, so that it lines up with the ones already there.
7. As a leader, I want a very short drag to still produce a one-slot
   activity, so that a small hand movement at a coarse zoom is not a
   three-minute activity (19).
8. As a leader, I want a create that would pass the grid's last hour to be
   shortened rather than refused, down to one slot, so that the end of the
   day is a wall and not a trap (19, 23).
9. As a leader, I want to create an activity overlapping one that is already
   there, so that recording two parallel workshops stays possible.
10. As a leader, I want `N` to create a one-hour activity after the selected
    one on the same Track, so that I can fill a Track from morning to
    evening without the mouse (49).
11. As a leader, I want `N` with several activities selected to follow the
    last-ending one, so that the key has one meaning however much is
    selected (104).
12. As a leader, I want `N` with nothing selected to do nothing, so that it
    never guesses a Day, a Track and an hour I did not ask for (49).
13. As a leader, I want a newly created activity to be selected with the
    cursor on its column, so that `N` twice in a row chains down the Track
    (90).
14. As a leader, I want a created activity to arrive with no name, no
    Category, no Responsible and no Team, so that it never shows a colour
    that claims something false about it (105).
15. As a leader, I want an unnamed activity to show nothing rather than a
    placeholder word, so that my file does not carry the interface's
    language (89).
16. As a leader, I want a press on empty grid that does not travel to stay a
    deselection, so that clicking to let go never creates anything (29).

### Deleting

17. As a leader, I want `Delete` or `Backspace` to remove the selected
    activity, so that a cancelled hike leaves the board (52).
18. As a leader, I want to delete several selected activities at once, so
    that clearing a rained-off afternoon is one gesture (11).
19. As a leader, I want a multi-delete to be one undo step, so that undo
    brings the whole afternoon back rather than one activity per press (6).
20. As a leader, I want the previous activity in my column selected after a
    delete, so that `Delete` twice in a row prunes a Track upward without
    reaching for the mouse (99).
21. As a leader, I want the next activity selected when there is no previous
    one, so that deleting the first of a Track still leaves me somewhere
    (99).
22. As a leader, I want my cursor to survive emptying a column entirely, so
    that an arrow key still has a column to walk from (99).
23. As a leader, I want no confirmation dialog, so that deleting is as cheap
    as undoing it (52, 62).
24. As a leader, I want delete to be inert in show mode, so that a file I
    opened to read cannot lose an activity (50).

### Resizing

25. As a leader, I want to drag an activity's bottom edge to change when it
    ends, so that a workshop that ran long can be recorded as it happened.
26. As a leader, I want to drag its top edge to change when it starts, so
    that both ends are adjustable from the board.
27. As a leader, I want the edge I am aiming at to be catchable even though I
    miss it by a pixel or two outward, so that resizing does not turn into a
    deselection (78).
28. As a leader, I want the cursor to change over an edge, so that I discover
    the gesture by hovering rather than by being told (78, 101).
29. As a leader, I want to press the edge of an activity that was *not*
    selected and have it select and start resizing in one motion, so that
    resizing is never two gestures (87).
30. As a leader, I want a press on an edge that does not travel to be a plain
    click that selects, so that aiming at an edge and changing my mind costs
    nothing (93).
31. As a leader, I want a resize that would shrink the activity to nothing to
    stop one slot short, so that an activity can never become invisible (23,
    95).
32. As a leader, I want a resize that would pass the grid's hours to stop
    there with its other edge untouched, so that the grid's edge behaves like
    every other wall (95).
33. As a leader, I want a resize never to turn inside out when I drag one
    edge past the other, so that the gesture's meaning does not invert under
    my hand (95).
34. As a leader, I want `E`+↓ to lengthen the activity by one step and `E`+↑
    to shorten it, so that the end is adjustable from the keyboard (46).
35. As a leader, I want `E`+Shift+↑/↓ to move the start instead, so that both
    edges are reachable without a second key to remember (46).
36. As a leader, I want `E`+arrow to obey the same floor and the same walls
    as the drag, so that the keyboard and the pointer never disagree (43,
    102).
37. As a leader, I want `E` to do nothing while several activities are
    selected, so that a key never resizes one of them arbitrarily or drops a
    selection I assembled (11, 104).
38. As a leader, I want a resize of a common activity to work exactly as one
    of an ordinary activity, so that a shared meal's hours are as editable as
    anything else.

### Extending across the whole Day

39. As a leader, I want to drag an activity's side edge outward to make it
    cover the whole Day, so that promoting a meal to a common activity is a
    gesture and not a field (28).
40. As a leader, I want to drag a common activity's side edge inward to put
    it back on a single Track, so that the gesture works in both directions
    (28).
41. As a leader, I want that flip to be binary with no "spans two of three
    Tracks" in between, so that the result is always something the document
    can hold (28).
42. As a leader, I want to travel about a third of a column before it flips,
    so that neither a tremor nor a long haul decides it (28, 96).
43. As a leader, I want the outline to show the activity unchanged until it
    flips, so that the gesture is honest about not having decided yet (96).
44. As a leader, I want a demote to land on the Track under my pointer, and
    to see that follow my hand live, so that I choose the patrol rather than
    being given one (28, 96).
45. As a leader, I want a demote released outside the Day to land on that
    Day's nearest Track, so that the gesture cannot throw the activity into
    another Day (96).
46. As a leader, I want `E`+→ to promote and `E`+← to demote, so that the
    keyboard reaches the gesture too (47).
47. As a leader, I want `E`+← to put the activity back on the Track my cursor
    is in, so that passing a band through a demote and a promote returns it
    where it was (47, 97).
48. As a leader, I want `E`+← on a file I just opened to land on the Day's
    first visible Track, so that the key always does something (47).
49. As a leader, I want a promoted activity to take the Day's width even on a
    Day that hides a Track, so that it reads as covering that Day (79).

### Selecting several

50. As a leader, I want Ctrl-click (or ⌘-click) to add an activity to my
    selection, so that I can pick three unrelated ones (12).
51. As a leader, I want Ctrl-click on a selected activity to take it out
    again, so that the same key corrects a mistake (12).
52. As a leader, I want shift-click to select everything between the anchor
    and the activity I clicked, within that one column, so that taking a
    whole afternoon is two clicks (13).
53. As a leader, I want a shift-click range to exclude common activities, so
    that taking a patrol's afternoon does not take the camp's meals with it
    (13).
54. As a leader, I want a shift-click in a different column to count as a
    plain click and become the new anchor, so that nothing happens silently
    and nothing is invented (14).
55. As a leader, I want shift-drag to lasso, so that taking a block I can see
    is one gesture (12).
56. As a leader, I want the lasso to take what it touches rather than only
    what it encloses, so that long activities I cannot get a rectangle around
    are still selectable (92).
57. As a leader, I want the lasso to add to what I had selected, so that two
    sweeps build one selection (92).
58. As a leader, I want the lasso to take common activities it crosses, so
    that what I swept over is what I get (92).
59. As a leader, I want the board to scroll while I lasso near its edge, so
    that a selection can be wider than my screen (25).
60. As a leader, I want a lasso to leave my undo stack alone, so that undo
    only ever refers to a change to the planning (10).
61. As a leader, I want shift+↑/↓ to extend my selection down or up the
    column, so that building a block does not need the mouse (107).
62. As a leader, I want shift+↓↓↑ to leave two selected rather than three, so
    that the keys shrink a range as naturally as they grow it (107).
63. As a leader, I want a bare arrow to collapse my selection back to one
    activity, so that there is always a way out that also moves me (106).
64. As a leader, I want that collapse to land on the last activity I
    selected, so that it is the one I was looking at (106).
65. As a leader, I want shift+←/→ to behave like a plain ←/→, so that a key
    combination that cannot mean a range does not mean nothing (109).

### Acting on several

66. As a leader, I want to drag one of several selected activities and move
    them all, so that shifting an afternoon by an hour is one gesture (11).
67. As a leader, I want the block to keep its internal shape, so that moving
    it does not rearrange it (24).
68. As a leader, I want the whole block to stop when any member reaches the
    grid's end, so that it never silently deforms (24).
69. As a leader, I want a group move to be one undo step, so that undo
    returns the afternoon rather than one activity (6).
70. As a leader, I want a press on an activity *outside* my selection to
    select just that one and drag it, so that a drag always moves what I
    pressed (94).
71. As a leader, I want a press *inside* my selection to keep the selection
    and drag the block, so that assembling three and then moving them works
    (94, 57).
72. As a leader, I want Ctrl-pressing an unselected activity to add it and
    drag the enlarged block, so that correcting a selection mid-flow is not a
    restart (94).
73. As a leader, I want a press on an edge handle to resize just that
    activity even when several are selected, so that the handle's meaning is
    never ambiguous (11, 94).
74. As a leader, I want Ctrl-drag to copy instead of moving, so that
    duplicating Tuesday's morning onto Wednesday is one gesture (20).
75. As a leader, I want the floating clone to *be* what gets created while the
    original stays put, so that the gesture reads the way it behaves (75).
76. As a leader, I want to Ctrl-drag a whole selection, so that copying an
    afternoon is the same gesture as copying one activity (11).
77. As a leader, I want the copies to carry label, Category, Responsible and
    Team but get fresh ids, so that they are new activities and not aliases
    (20).
78. As a leader, I want the copies selected after the drop, so that I can
    immediately move or delete them (20, 90).
79. As a leader, I want the copy modifier read while I drag, so that I can
    change my mind without starting again (20).
80. As a leader, I want Ctrl to mean nothing during a resize or an extend, so
    that the modifier has one meaning and not three (notes 20/75 cashed).

### Under the hood

81. As a developer, I want a gesture to carry a subject as a discriminated
    union, so that a create with no activity and a group move with many are
    cases of one machine rather than three entry points (85).
82. As a developer, I want the preview to be a union on the same tag, so that
    the adapter still translates one description and still has nothing worth
    testing (85).
83. As a developer, I want the threshold, the once-per-gesture metrics and
    the idempotent re-entry written once for all five gestures, so that
    autoscroll cannot work for one and creep for another (70, 71, 85).
84. As a developer, I want the fixed-edge clamp, the two-point span and the
    rigid group clamp beside the existing landing arithmetic, so that no two
    gestures can disagree about where the grid ends (91).
85. As a developer, I want the lasso's rectangle-to-ids step beside the
    existing inverse geometry, so that it is a node test and not a browser
    one (92).
86. As a developer, I want one model function that removes several activities
    in a single pass, so that a multi-delete is not a loop around a loop
    (86).
87. As a developer, I want the store still to be the only seam, so that what
    is tested is "this gesture produces this document" (52 of the
    foundation).
88. As a developer, I want the activity box to stop clipping its own content
    so the handles can overflow it, with the text clipped by an inner element
    instead (78).
89. As a developer, I want the selection to carry an anchor and a head, so
    that a range has somewhere to grow from and a collapse has somewhere to
    land (108).
90. As a developer, I want handles present on every box in edit mode rather
    than created on selection, so that the press that selects can also grab
    (87).
91. As a developer, I want the mode invariant untouched, so that adding
    handles cannot change a single box's geometry (35).
92. As a developer, I want nothing repainted while any of the five gestures is
    in flight, so that the node holding the pointer capture is never replaced
    (68).

## Implementation Decisions

### The gesture's subject (85)

`beginGesture` stops taking an `activityId` and starts taking a subject:

```ts
type GestureSubject =
  | { kind: 'move'; ids: readonly string[] }
  | { kind: 'resize-start' | 'resize-end' | 'span'; id: string }
  | { kind: 'create'; spot: BoardSpot }
  | { kind: 'lasso' }

beginGesture(subject: GestureSubject, metrics: BoardMetrics, at: BoardPoint): boolean
```

`'span'` is the whole-day extend, named for what it changes rather than for
the edge it is dragged from, because both side edges do the same thing.
`'create'` carries the `BoardSpot` of the press — the one absolute position
a create needs (100), after which it is deltas like every other gesture
(69). `'lasso'` carries nothing: its rectangle is the grab and the current
point.

`GesturePreview` becomes a union on the same tag. What stays shared:
`crossedThreshold` (the 8-pixel rule, unchanged and absolute) and the kind.
What differs: `'move'` carries a list of landings and outlines, one per
member, plus `freeOffset` for the clone and `copy`; `'resize-*'` and
`'span'` carry one landing and one outline and no clone, since the box's
own edge is the handle under the hand; `'create'` carries one outline and
no activity; `'lasso'` carries a pixel rectangle and the ids it would take.

### The landing arithmetic (91)

`board/landing.ts` gains three entries beside `landActivity`, all pure and
all DOM-free. Two of them clamp without snapping, the caller having already
chosen between stepping and rounding exactly as today — but the third does
snap, and the rule's own reason is why. *(Corrected 2026-10-17, at the merge:
this paragraph originally said all three clamp and none snap.)* A caller
chooses between stepping and rounding only when the value it offers came from
somewhere — a key steps from a time the activity already has, a pointer
rounds a position. A create's two points came from nowhere: both are free
positions a hand left, so there is no second right answer to leave to the
caller, and leaving the snap out would mean writing it twice, in the drag's
answer and in `N`.

- a **fixed-edge** landing: one edge moves, the other does not, and the
  moving one stops one slot short of it and at the grid's hours (95). It
  serves the vertical resize from both the pointer and `E`.
- a **two-point span** landing: two free minute values become a start and an
  end, ordered, minimum one slot, clamped at the grid's hours by shortening
  (19). It serves the create-drag; `N` uses it too, with its two points one
  hour apart.
- a **rigid group** landing: N activities offered one delta, clamped as a
  whole so the block stops when its first member would (24). It serves the
  group move and the group Ctrl-drag copy, from the pointer and from
  `D`+arrow.

The whole-day extend needs no new landing: it changes `trackId`, and the
Track it lands on comes from `hitBoard` (the pointer) or `cursor.trackId`
(the key), both of which exist.

### The inverse geometry (92)

`board/hit.ts` gains one entry: a rectangle in the board's content space to
the list of activity ids whose boxes it intersects, bands included,
touching counting as intersecting. `boxRect` is already there and is what
it compares against, so the lasso and the painter agree by construction.

### The model (86)

`mutations.ts` gains `removeActivity(doc, activityIds)` — one `filter`
pass, no referential work, since nothing in the document holds an
activity's id. The name is singular and the argument is a list, which is
this repo's convention for an operation that applies to several objects.
Removing an id the document does not have is not an error.

`addActivity` keeps minting its own id. Tests assert on "the activity that
was not there before"; an injectable id generator would be a seam nothing
but a test would use.

### The selection (108)

`Selection` gains `anchorId` and `headId`. `ids` stays the truth, because a
ctrl-clicked set is not a range. `headId` is the last activity selected:
what a bare arrow collapses to (106), what shift+arrow moves (107), and
what `cursor` follows — except where 44b already rules otherwise, a click in
a band's column, which sets the cursor explicitly because a band covers
every column.

A shift+arrow range *replaces* `ids` with `anchor..head` inclusive, within
the cursor's column, bands skipped (109). A lasso sets `headId` to the
activity nearest the release point and `cursor` to the column it was
released in.

### The press that selects and grabs (87, 94)

The adapter decides from the press alone, in this order: which activity
(the box's `data-activity-id`, as today), then whether it landed on a
handle (a handle element's own data attribute, a DOM question like the
first one), then how the selection must change before the gesture begins —
press inside the selection keeps it, press outside collapses to the pressed
activity, Ctrl held adds it, a handle press collapses to its own activity.
Only then does `beginGesture` see a subject. A press that never crosses the
threshold has already selected, and that stands: Escape abandons gestures,
never selections (93).

### The handles (78, 87, 101)

Four handle elements per box, overflowing it by 3px, thickness
`3px + min(12px, 30%)` vertically and `3px + min(14px, 25%)` horizontally
so a one-slot activity keeps a body to grab. They carry
`ns-resize`/`ew-resize` and are otherwise invisible — no border, no tint,
in any state. Consequence, already known: the box cannot keep
`overflow: hidden`, so its text is clipped by an inner element instead.
Handles are painter-only; `layoutBoard` is untouched and 35's add-only
invariant is not in play.

### What the documentation owes

`DECISIONS.md` gains the entries listed at the end of notes.md.
`architecture.md` §4 gains the new cases in `drag.ts` and `landing.ts` and
§5 the gesture as it then is. `format.md` gains the empty label and what it
means. `CONTEXT.md` may gain *selection*, *gesture*, *handle* and *band*.

## Testing Decisions

A good test here drives the store the way the adapter would — a subject, a
few points, a commit — and asserts on the **document that comes out**, the
selection, the dirty flag and what undo restores. It does not assert on
markup, on a preview's pixel values beyond what a leader would notice, or on
`hit.ts`, `landing.ts` and `drag.ts` directly: those are reachable through
the gesture that uses them, and testing them apart would freeze an API
nothing else needs.

**One seam, the store**, unchanged from the foundation, plus two additions
that are existing seams rather than new ones: `removeActivity` joins the
model's own suite, where every other mutation is tested; `hitRect` is
reached through the lasso gesture.

Prior art to follow: `tests/editing.test.ts` and `tests/drag.test.ts` drive
the store and assert on documents; `tests/model.test.ts` builds small
documents with helpers; `tests/board-*.test.ts` drive one pure entry point
with fixtures from `board-fixtures.ts`. Same runner, same `node:test` and
`node:assert/strict`, same DOM-free project.

What gets tested:

- **Create**: a downward drag and an upward drag producing the same
  activity; the column taken from the press and not from the release; a
  full-Day-width drag producing a common activity, and the same drag on a
  one-Track Day producing an ordinary one; the span snapped; a tiny drag
  producing one slot; a create at the grid's end shortened to fit and
  refused only below one slot; a create overlapping an existing activity
  succeeding; the new activity selected with the cursor on its column; its
  label empty and its Category, Responsible and Team absent; a
  sub-threshold press on empty grid deselecting and creating nothing.
- **`N`**: placement after the selected activity; after the last-ending
  member of a multi-selection, on that member's Track; nothing with nothing
  selected; chaining twice; clamped at the grid's end.
- **Delete**: one activity; several in one undo entry; the previous
  neighbour selected, the next when there is no previous, the cursor
  surviving an emptied column; undo restoring both the activities and the
  selection; `removeActivity` with an unknown id, with an empty list, and
  with every id in the document.
- **Resize**: each edge, from the pointer and from `E`, compared — the two
  must produce the same document, which is the test that keeps them
  honest; one slot as the floor from both directions; the grid's hours as
  walls with the fixed edge untouched; no flip when one edge is dragged
  past the other; a common activity resizing like any other; `E` inert with
  several selected.
- **The whole-day extend**: promote and demote from both side edges and
  from `E`+→/←; below 0.3 of a column nothing changes; at 0.3 it flips; a
  demote landing on the Track under the pointer and, released outside the
  Day, on that Day's nearest visible Track; `E`+← landing on
  `cursor.trackId`, and on the Day's first visible Track when the cursor
  carries none; a promoted activity's span on a Day that hides a Track.
- **Multi-selection**: ctrl-click adding and removing; a shift-click range
  within one column with bands excluded; a shift-click in another column
  behaving as a plain click and resetting the anchor; a lasso by touch,
  additive, bands included, pushing no undo entry; `shift+↓↓↑` leaving two;
  a bare arrow collapsing to the head; shift+←/→ behaving as a plain
  arrow; shift+↓ stepping past a band.
- **Acting on several**: a rigid group move from the pointer and from
  `D`+arrow, compared; the whole block stopping when one member reaches the
  grid's end; one undo entry for the group; a press outside the selection
  collapsing, inside keeping, Ctrl-press adding; a handle press collapsing
  to its own activity; a Ctrl-drag copying one and copying a block, fresh
  ids, fields carried, originals unmoved, copies selected; the modifier
  flipped mid-gesture; Ctrl ignored for a resize and an extend.
- **Still true afterwards**: the mode invariant (`show` and `edit`
  producing identical `columns`, `gridlines`, `headerRows` and `boxes`);
  every gesture abandoned by `cancelGesture` leaving document, selection
  and undo stack as they were, except the selection the press itself
  changed; dirty tracking the stack's position across all five verbs.

No test seam for the DOM adapter, the handles, the lasso rectangle, the
cursors or the autoscroll, consistent with the foundation's rationale:
their failures are visual, and asserting on their markup would freeze
choices phone mode and the print path will want to make differently. They
are verified in a browser, and the slice is not done until that has
happened (CLAUDE.md's bar).

## Out of Scope

- **The context menu** and the right-click create (54–59, 83). One menu
  component serving the grid and the header is its own slice; the cost
  accepted here is that the whole-day extend is discoverable only by
  hovering a side edge.
- **Inline editing** (50, 51, 82). A created activity is unnamed until that
  slice, and `N`'s "type, Enter, `N`" flow is half of itself until then.
- **`C`+arrow** (48, 80, 81) — the held-key copy session. Ctrl-drag copy
  ships; the keyboard copy does not.
- **Creating or removing a Day**, the phantom Day with its `+`, the
  hidden-Track marker, drop hints (27, 34, 84) — one edit-mode-affordances
  slice, where `layoutBoard` learns about mode for real.
- **A lane-honest preview** (73, 88). A drop into an occupied span narrows a
  neighbour the leader never touched, and they see it at the commit.
- **Autosave and crash recovery** (65) — still owed, and still the slice
  this one is borrowing time from.
- **The clipboard** (60–63), the **top menu and shortcut sheet** (40–53's
  single table), **zoom and gridline density** (76, 77), **phone mode**
  (36), the **print path**, **live collaboration**, the **library panel**,
  the **template flow**.
- Virtualisation and performance work. A real camp is a few hundred boxes
  and a full repaint per commit is imperceptible.

## Further Notes

The thing most likely to go wrong is the prefactor, not the features. The
subject union touches every line of `drag.ts` that assumes one activity,
and `store.ts`'s gesture calls with it, while nothing visible changes — a
refactor with no new behaviour to prove it worked. The existing drag and
editing suites are what prove it: they must pass unmodified except where
the call shape itself changed, and a diff that edits an assertion about a
*document* during the prefactor is a diff that broke something.

The second is the press-through. It puts three decisions in one event
handler — which activity, which handle, how the selection changes — and the
handler is in `main.ts`, which has no test seam. The mitigation is that
each of the three is a lookup or a small pure choice, and that the gesture
it produces is a subject the store will test; what cannot be tested is the
order, so it is written as one short, explicit sequence rather than spread
across listeners.

Two decisions here reverse nothing but refine the foundation's shape, and
are worth reading before touching either module: the whole-day extend is
`'span'`, one kind for both side edges, because they do the same thing; and
`E`+← needs no memory of its own, because `Selection.cursor` already is
that memory (97) — 47 and 44b turned out to be the same decision said
twice.

One failure from the foundation's prototype is worth re-reading before the
painter changes: edge handles computed arithmetically from the box rect
were unusable, because aiming at a visible edge misses it by a pixel or two
*outward* and the gesture became a deselection (78). This slice is where
that fix lands, and it is why the handles are elements that overflow their
box rather than regions of it.
