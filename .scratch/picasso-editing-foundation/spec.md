Status: ready-for-agent

# The editing foundation: a picasso you can change

Design log: [notes.md](notes.md) — 80 decisions from the grilling session of
2026-10-05 and the prototype judged 2026-10-07. Numbers in parentheses below
point at it. The prototype is [prototype/index.html](prototype/index.html);
it is throwaway and must not be imported from.

## Problem Statement

A Picasso file opens onto a real timetable now — the Board reads the planning
it carries, draws every Day, Track, activity, header field and block, and the
file writes itself back to disk. It is also completely inert. A leader who
sees that the Thursday raid should start an hour later has exactly one way to
change it: close Picasso, open the Excel file the planning came from, and do
it there.

That is the whole product sitting behind one missing capability. Everything
on the roadmap — the activity library, phone mode, PDF export, live
collaboration — assumes a document somebody can change, and none of the
machinery for changing one exists: no store, so the document on screen is a
value held in a closure with a comment saying it is deliberately not a store;
no undo, so nothing is safely reversible; no selection, so nothing can be
acted on; no way to turn a pointer position back into a Day, a Track and a
time, so no gesture can mean anything.

The risk in building this badly is not that editing feels clumsy. It is that
the foundation's shape leaks into every feature built on it. If the store
mutates in place, the pure mutation layer is wasted and undo becomes a diary
of reversals instead of a stack of snapshots. If the gesture logic lives in
the DOM adapter, every later gesture re-implements snapping and clamping, and
they drift. If the inverse geometry is written inside the move feature, resize
and the keyboard grow their own copies and disagree about where 09:45 is.

## Solution

Build the foundation and prove it with exactly one visible edit: **drag an
activity to another time, Track or Day** (67).

Underneath it:

- A **snapshot store** (1) — `doc` is replaced wholesale by what a pure
  mutation returns, never mutated. It also owns the selection, the keyboard's
  column cursor, the undo/redo stack, the dirty state, and the gesture in
  flight. It is DOM-free and is the single test seam for this slice.
- **`board/hit.ts`** (30–33) — the inverse of `layoutBoard`: pixels to
  `{ dayId, trackId, minutes }`, snapped to `grid.slotMinutes` and clamped to
  the grid; plus `boxRect`, its counterpart, so the two directions are written
  against each other.
- **`drag.ts`** (17) — a pure state machine turning a stream of pointer
  positions and modifiers into a drag intent. Shaped from the start to carry
  resize and the whole-day extend, which ship later.
- A **thin DOM adapter** that does nothing but translate pointer and keyboard
  events into store calls and apply the preview the store describes.

On screen a leader gets: a mode toggle, a selected activity that announces
itself, a box that follows the pointer with a snapped outline showing where it
will land, a board that scrolls when the drag reaches its edge, an Escape that
undoes nothing because it never committed, ⌘Z, and a title bar that admits
when there is unsaved work.

## User Stories

### Moving an activity

1. As a leader, I want to drag an activity to a different time on the same
   Track, so that I can reschedule it without retyping its hours.
2. As a leader, I want to drag an activity onto another Track of the same Day,
   so that I can hand a workshop from one patrol to another.
3. As a leader, I want to drag an activity onto another Day, so that I can move
   a rained-off hike to Thursday without recreating it.
4. As a leader, I want a dragged activity to keep its duration when it only
   changes time or column, so that moving a 90-minute hike never silently
   makes it 75.
5. As a leader, I want the activity's id to survive a move, so that its
   Category, Responsible and Team come with it and a later undo restores the
   same activity rather than a lookalike.
6. As a leader, I want a box I drag to follow my pointer freely while a dashed
   outline shows the snapped place it will land, so that the box tracks my hand
   and the outline tells me the truth (74).
7. As a leader, I want the landing place snapped to the planning's own step
   (`grid.slotMinutes`), so that activities line up with each other rather than
   with wherever my hand stopped.
8. As a leader, I want a drag of less than 8 pixels to count as a click and
   change nothing, so that a tremor on a trackpad never reschedules an
   activity (18).
9. As a leader, I want a common activity to move from Day to Day rather than
   from column to column, so that dragging a meal sideways lands it on the next
   Day instead of a Track (72).
10. As a leader, I want a common activity that lands on a Day showing fewer
    Tracks to take that Day's width, so that it still reads as covering the
    whole Day (79).
11. As a leader, I want a drag that would push an activity past the grid's last
    hour to stop at the last hour with its duration intact, so that the grid's
    edge is a wall and not a trap (23).
12. As a leader, I want hidden Tracks to be impossible to drop onto, so that I
    never place an activity into a column that then disappears (27).
13. As a leader, I want the board to scroll when I drag an activity near its
    edge, so that moving something from Day 2 to Day 9 is possible on a camp
    wider than my screen (25).
14. As a leader, I want the preview to keep following while the board
    auto-scrolls even though my hand is still, so that the activity moves with
    the grid rather than freezing on it (71).
15. As a leader, I want to see, while dragging, where the activity will land in
    words — its Day, its Track and its hours — so that I can trust a drop I
    cannot quite see.
16. As a leader, I want a drop that changes nothing to change nothing, so that
    picking an activity up and putting it back does not fill my undo stack.

### Abandoning a gesture

17. As a leader, I want Escape during a drag to put the activity back where it
    was, so that a drag I regret costs nothing (26).
18. As a leader, I want a drag interrupted by something other than me — the
    window losing focus, the system taking the pointer — to abandon rather than
    commit, so that an accident never becomes an edit (26).
19. As a leader, I want an abandoned drag to leave the undo stack untouched, so
    that undo always refers to something I actually did.

### Undo, redo and unsaved work

20. As a leader, I want to undo my last edit with ⌘Z, so that a mistake costs
    one keystroke.
21. As a leader, I want to redo with ⌘⇧Z (and Ctrl+Y), so that undoing one step
    too far is recoverable.
22. As a leader, I want one whole drag to be one undo step, so that undo moves
    the activity back where it came from rather than inching it along the path
    my hand took (6).
23. As a leader, I want undo to also restore what was selected at the time, so
    that I am looking at the thing that just changed back (7).
24. As a leader, I want undo to stop at the beginning of this session rather
    than reaching into edits made before the file was opened, so that undo
    never claims to know a history it does not have (5).
25. As a leader, I want the bar to tell me there is unsaved work, so that I know
    whether closing the tab costs me anything (64).
26. As a leader, I want to be warned before leaving the page with unsaved
    changes, so that a reflexive ⌘W does not discard an afternoon (64).
27. As a leader, I want the document to count as saved again if I undo my way
    back to the state I last saved, so that the warning tells the truth rather
    than latching (8).
28. As a leader, I want ⌘S to save the planning exactly as it did before
    editing existed, so that the reflex keeps working.
29. As a leader, I want a redo stack discarded when I make a new edit after
    undoing, so that redo never jumps to a branch of history I abandoned.

### Selection

30. As a leader, I want to click an activity to select it, so that the keyboard
    has something to act on.
31. As a leader, I want a selected activity to show a coloured ring and a soft
    glow rather than a dark heavy border, so that I can see what is selected
    without losing the Category colour underneath (15).
32. As a leader, I want that ring blue on a light board and white on a dark
    one, so that it stands out against whichever background I read on (15).
33. As a leader, I want clicking empty grid to deselect, so that there is an
    obvious way to let go (29).
34. As a leader, I want my selection to survive the board being repainted after
    an edit, so that I can make several changes to one activity in a row.
35. As a developer, I want the selection stored as a list of ids even while the
    interface only ever selects one, so that multi-selection later is a
    change to the interface and not to the store (10).

### Keyboard

36. As a leader, I want arrow keys to move the selection between activities, so
    that I can work without reaching for the mouse.
37. As a leader, I want ↑/↓ to walk the activities of the column I am in, in
    time order, so that navigation follows what I see.
38. As a leader, I want common activities to be on that path even though they
    cover every Track, so that a meal is reachable by keyboard (44).
39. As a leader, I want ↓ after landing on a common activity to continue on the
    Track I came from, so that passing through a meal does not lose my place
    (44b).
40. As a leader, I want the same common activity to be reachable from every
    Track it covers, so that there is no single "correct" column I must be in
    first (44).
41. As a leader, I want ←/→ to select the activity in the next column at a
    comparable time, skipping empty columns and continuing into the next Day,
    so that I can walk across the camp (43).
42. As a leader, I want `D` held with an arrow to move the selected activity by
    one step or one column, so that I can place something precisely without
    dragging (45).
43. As a leader, I want `D`+arrow to obey the same clamping as a drag, so that
    the keyboard and the pointer never disagree about where the grid ends (32).
44. As a leader, I want the board to be a single tab stop with the arrows moving
    inside it, so that Tab does not walk me through three hundred activities
    (53).
45. As a leader, I want ⌘S, ⌘Z and Escape to work whether I last used the mouse
    or the keyboard, so that the two ways of working are one.

### Modes

46. As a co-leader, I want a file to open in show mode every time, so that a
    picasso someone sent me cannot be changed by a stray drag before I have
    even read it (38).
47. As a leader, I want one visible control to switch into edit mode, so that
    the difference between reading and changing is explicit (39).
48. As a leader, I want my last mode remembered for this document, so that a
    planning I am actively building does not need the same click twenty times
    (38).
49. As a leader, I want that preference kept out of the file, so that my habit
    does not travel to a co-leader who only wants to read (38, 13).
50. As a leader, I want show mode to be genuinely inert — no drag, no keyboard
    editing, no handles — so that "show" means what it says.
51. As a developer, I want a test proving edit mode and show mode produce
    identical geometry, written now and before any edit-only affordance
    exists, so that the invariant is in place before it can be broken (35).

### Under the hood

52. As a developer, I want the store to be the single test seam for this slice,
    so that what gets tested is "this gesture produces this document" rather
    than three fragments whose composition is untested.
53. As a developer, I want the store compiled under the DOM-free project, so
    that "edit state is arithmetic over snapshots" is the compiler's to
    enforce and not a habit (2).
54. As a developer, I want the gesture in flight to be store state rather than
    adapter state, so that the DOM adapter has nothing left in it worth
    testing (A).
55. As a developer, I want `hit.ts` to take explicit metrics rather than read
    the DOM, so that phone mode and print can reuse it with their own numbers
    (30).
56. As a developer, I want the board's metrics read once per gesture and the
    scroll absorbed arithmetically, so that autoscroll does not invalidate them
    and no gesture costs a layout flush per frame (70).
57. As a developer, I want drop targets computed from the pointer's DELTA since
    the grab rather than from what sits under the pointer, so that grabbing a
    box anywhere works and a box wider than a column is not mis-targeted (69).
58. As a developer, I want the painter to stamp a stable identifier on each
    activity box, so that "which box did I grab" stays a DOM question while
    "where does it land" stays arithmetic (31).
59. As a developer, I want nothing repainted while a gesture is in flight, so
    that the element holding the pointer capture is never replaced underneath
    it (68).
60. As a developer, I want `drag.ts` shaped for resize and the whole-day extend
    from the start, so that the slices after this one add cases rather than
    restructure the machine.
61. As a developer, I want `boxRect` to replace the geometry arithmetic
    currently scattered in the painter, so that the forward and inverse
    directions are provably the same arithmetic (33).
62. As a developer, I want the store to expose no way to mutate the document
    except through the model's existing pure mutations, so that validation and
    invariants cannot be bypassed by the editor.

## Implementation Decisions

### The store is the seam (Option A)

One module, `store.ts`, in the DOM-free project. It owns the document, the
selection, the keyboard cursor, undo/redo, dirty state and the gesture in
flight; the tests drive it and assert on documents. `hit.ts` and `drag.ts` are
separate modules it composes, not separately tested public API.

The gesture API — the shape the DOM adapter is reduced to translating into:

```ts
// metrics are DOM-DERIVED, not DOM-DEPENDENT: plain numbers a test supplies
interface BoardMetrics {
  originX: number; originY: number   // the columns' content origin, scroll-independent
  colWidth: number
  pxPerMinute: number
}
type GestureKind = 'move'                      // 'resize-start' | 'resize-end' | 'span' later
interface Modifiers { copy: boolean }          // read LIVE, may flip mid-gesture

beginGesture(kind, activityId, metrics, at: Point): void
pointerAt(at: Point, mods: Modifiers): void    // idempotent; also re-run on autoscroll
commitGesture(): void                          // pushes ONE undo entry, or nothing if unchanged
cancelGesture(): void                          // restores nothing because nothing was written
```

While a gesture is live the store exposes a **preview**, which is description,
not DOM:

```ts
interface GesturePreview {
  activityId: string
  crossedThreshold: boolean        // false below 8px: the adapter shows nothing yet
  freeOffset: { dx: number; dy: number }   // raw, for the clone that follows the hand
  landing: { dayId: string; trackId: string | null; start: TimeOfDay; end: TimeOfDay }
  outline: { column: number; span: number; offsetMinutes: number; heightMinutes: number }
  copy: boolean
}
```

The adapter paints exactly two things from it: a clone translated by
`freeOffset`, and a dashed outline at `outline`. (Prototype-derived: this
split is what made the free-clone preview (74) and the copy-drags-the-copy
rule (75) fall out as data rather than as DOM trickery.)

### Coordinates

One rule, from the prototype (69, 70): read `getBoundingClientRect` **once**
at `beginGesture`, convert every later point with

```
x = clientX + board.scrollLeft - originX
y = clientY + board.scrollTop  - originY
```

and derive the target from the **delta** since the grab, never from what is
under the pointer. Autoscroll then changes `scrollLeft/Top` and the arithmetic
absorbs it, so the metrics stay valid for the life of the gesture. The one
place an absolute position is the right question — which Track the pointer is
over, when demoting a common activity — belongs to a later slice.

### Selection carries a column

```ts
interface Selection { ids: string[]; cursor: { dayId: string; trackId: string } }
```

`cursor` is the keyboard's position, distinct from what is selected (44b). A
click sets it to the column clicked *in*, which is what makes a common
activity selectable from every Track it covers; ←/→ move it; ↑/↓ never do.
`ids` is a list from day one even though this slice only ever puts one in it.

### Undo

A capped stack (100) of `{ doc, selection }` snapshots (5, 6, 7, 9). Dirty is
`position !== savedPosition`, never a boolean (8) — it cannot be object
identity, because `savePlanning` stamps `modified` and the saved document is
therefore never reference-equal to the one being edited. A new edit after an
undo discards the redo branch.

### `board/hit.ts`

`hitBoard(layout, metrics, point) → { dayId, trackId, minutes }`, snapped to
`doc.grid.slotMinutes` and clamped to the grid's hours and column range;
`boxRect(box, metrics) → { left, top, width, height }` as its counterpart,
which the painter then uses instead of its own arithmetic (33, 61). Pure,
DOM-free, beside `layout.ts`.

### Modes

`ViewOptions.mode` becomes `'show' | 'edit'` (`'print'` arrives with the print
path). `layoutBoard` accepts it and, in this slice, produces identical
geometry for both — but the add-only invariant test is written **now** (51, 35)
so the rule exists before the first affordance can break it. The toggle lives
in the existing bar in `main.ts`; no `chrome/` module yet (39). The mode is
remembered per `docId` in `localStorage` under the `picasso-*` convention,
never in the document (38, 13).

### The painter

Two changes, both small and both forced: stamp `data-activity-id` on each box
(58), and use `boxRect` for the geometry it currently computes inline (61).
The box keeps `overflow: hidden` in this slice — the inner-wrapper change that
decision 78 requires arrives with the resize handles, which is the slice that
needs handles to overflow the box.

### What `architecture.md` owes

§4's `store.ts` line ("doc + sélection + undo/redo") understates what this
slice builds and should gain `board/hit.ts` and `drag.ts`; §5 still plans
Moveable + Selecto and is reversed by (16). Both are documentation edits that
land with this slice.

## Testing Decisions

A good test here drives the store the way the adapter would — `beginGesture`,
a few `pointerAt`s, `commitGesture` — and asserts on the **document that comes
out**, the selection, the dirty flag and what undo restores. It never asserts
on markup, on the preview's exact pixel values beyond what a user would
notice, or on `hit.ts` and `drag.ts` directly: those are reachable through the
gesture that uses them, and testing them separately would freeze an API
nothing else needs.

Prior art to follow: `picasso/tests/model.test.ts` builds small documents with
helpers and asserts on returned documents; `picasso/tests/board-*.test.ts`
drive one pure entry point with fixtures from `board-fixtures.ts`. Same
runner (`tsx --test`), same `node:test` + `node:assert/strict`, same
DOM-free project.

What gets tested:

- **Moves**: time only, Track only, Day only, and combinations; duration
  preserved; id preserved; a common activity moving Day-wise; a common
  activity landing on a narrower Day.
- **Thresholds and clamping**: below 8px nothing happens and no undo entry is
  pushed; a move past the grid's end clamps with duration intact; hidden
  Tracks are absent from the targets `hit.ts` can return.
- **Snapping**: every landing time is a multiple of `grid.slotMinutes`, for
  several step values — including one where the slot is small enough that 8px
  spans more than one step, which is the case that catches a threshold
  wrongly expressed in minutes.
- **Abandonment**: `cancelGesture` leaves document, selection and undo stack
  exactly as they were.
- **Undo/redo/dirty**: one entry per committed gesture; selection restored
  with it; dirty false at open, true after an edit, false again after undoing
  back to the save point; redo branch discarded by a new edit; the cap holds.
- **Selection and the cursor**: click sets the cursor to the clicked column;
  ↑/↓ walk the column including common activities; ↓ from a common activity
  continues on the cursor's Track; the same common activity is reachable from
  each of its Tracks; ←/→ skip empty columns and cross into the next Day.
- **Keyboard moves**: `D`+arrow produces the same document as the equivalent
  drag — asserted by running both and comparing, which is the test that keeps
  the two paths honest.
- **The mode invariant**: the same document laid out in `show` and `edit`
  produces identical `columns`, `gridlines`, `headerRows` and `boxes`.

No test seam for the DOM adapter, the clone, the outline, the cursors or the
autoscroll, consistent with `paint.ts`'s existing rationale: their failures are
visual, and asserting on their markup would freeze choices phone mode and the
print path will want to make differently. They are verified in a browser, and
the slice is not done until that has happened (CLAUDE.md's bar).

## Out of Scope

- **Resize** (top/bottom edges) and the **whole-day extend** (left/right
  edges), with their handles and cursors — decisions 28, 46, 47 and 78 are
  settled and wait for their own slice. `drag.ts` is shaped for them; it does
  not implement them.
- **Copy**, by Ctrl-drag or `C`+arrow (20, 48, 75, 80). The preview is
  deliberately shaped so that adding it is small, and the `copy` flag already
  appears in `Modifiers` — but this slice ships no copy.
- **Create**, by drag on empty grid, by `N`, or by right-click (29, 49, 58,
  59); **delete**; **inline editing**; the **context menu**; the **clipboard**;
  **multi-selection gestures** (ctrl-click, shift-click, lasso).
- **Edit-mode affordances**: the phantom Day with its `+`, the hidden-Track
  marker (variant B, decided), drop hints. The mode exists and changes
  nothing geometric yet, which is exactly what the new invariant test asserts.
- **Autosave and crash recovery** (65) — the slice immediately after this one,
  and the reason this one stops where it does.
- **Zoom and gridline density** (76, 77), which arrive with the time-axis
  context menu.
- **Phone mode** (36), the **print path**, **live collaboration** (the CRDT
  adapter and `diff(prev, next)`), the **library panel**, the **template
  flow**.
- Virtualisation or any other performance work. A real camp is a few hundred
  boxes and a full repaint per commit is imperceptible (C).

## Further Notes

The thing most likely to go wrong is not in this list. It is that the store
grows a second way to change the document — a convenience that assigns to
`doc.activities` directly rather than going through `moveActivity`. Story 62
exists for that reason. The pure mutation layer is already complete and
tested; the store's entire job is to sequence calls into it and remember what
came back.

Two decisions here were reversed by the prototype, and the spec states the
final position rather than the first one, so a reader does not have to
reconstruct the argument: the drag preview is a **free** clone with a snapped
outline, not a snapped box (74), and the copy modifier is **Ctrl**, not Alt
(20) — Alt-drag never reaches the page on Linux because the window manager
takes it first. `notes.md` keeps the reasoning for both.

One failure from the prototype is worth re-reading before writing the painter
changes: edge handles computed arithmetically from the box rect were
unusable, because aiming at a box's visible edge misses it by a pixel or two
*outward*, and the gesture became a deselection (78). That is a later slice's
problem, but it is the kind of thing this slice's architecture should make
cheap to fix rather than structural.

The gesture API's `pointerAt` is deliberately idempotent: autoscroll re-runs
it with an unchanged point every frame (71). An implementation that assumes
each call is a new pointer position will produce an activity that creeps while
the board scrolls.
