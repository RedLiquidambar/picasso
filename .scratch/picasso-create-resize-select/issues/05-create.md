# 05: Create an activity

**Status:** done

**Blocked by:** 01

**What to build:** a leader drags on empty grid and pulls an activity out of
it. Upward works as well as downward (notes 29). The activity lands on the
Track that was **pressed**, not the one released on: a hand pulling down
three hundred pixels drifts sideways whether it means to or not, and
reading the release would put the activity on the patrol next door (notes
100). From the keyboard, `N` puts a one-hour activity after the selected one
on the same Track, which is how a Track gets filled from morning to evening
without the mouse (notes 49).

One exception to the fixed column, and it is the only place the horizontal
axis is read: a drag spanning the **centres** of the Day's first and last
visible columns creates a **common activity** instead. "Centres" is the rule
the board already uses to decide what a band covers; edge to edge would ask
the hand to reach a boundary it cannot see. **A Day showing one Track never
creates a band by drag** — there the whole Day's width *is* that one column,
so every create would be common, and worse, a band and a Track activity look
identical on such a Day, so the gesture's effect could not be seen. It lands
on the Track, and `E`+→ or the side handle promotes it visibly (notes 59,
103).

A created activity arrives **bare**: no name, no Category, no Responsible, no
Team, in the board's neutral grey (notes 58, 105). Inheriting the followed
activity's Category is tempting and is the one that would bite — `N` after a
meal would produce a meal-coloured box, and until the inline editor exists a
box's colour is the only thing it says, so it must not say something false.

The empty name is stored as an **empty label**, and the painter draws
nothing for it. A translated placeholder would put "Activité" in a French
reader's file and "New activity" in an English one, and the interface's
language never enters the document format (`PLATFORM.md` §3, notes 89). The
validator already accepts an empty label; `format.md` gains a line saying
what it means.

It lands **selected**, with the cursor on its column — which is what lets
`N` twice in a row chain down a Track, what gives the later inline editor a
target, and what makes `Delete` the immediate undo of a mistaken create
(notes 90).

The span arithmetic goes beside the existing landing work as a two-point
landing: two free minute values become an ordered start and end, snapped to
the planning's step, with one slot as the minimum applied after the fact and
the grid's end shortening rather than refusing (notes 19, 23, 91). `N` uses
the same landing with its two points an hour apart.

- [x] A drag on empty grid creates an activity, in both drag directions
- [x] The column is the press's, not the release's
- [x] A drag spanning the centres of the Day's first and last visible
      columns creates a common activity; the same drag on a one-Track Day
      creates an ordinary one
- [x] The span is snapped to the planning's step; a tiny drag gives one
      slot; a create at the grid's end is shortened to fit and refused only
      below one slot
- [x] A create overlapping an existing activity succeeds
- [x] A press on empty grid below the 8-pixel threshold still deselects and
      creates nothing (notes 29)
- [x] `N` places a one-hour activity after the selected one on its Track;
      after the last-ending member of a multi-selection, on that member's
      Track; and does nothing with nothing selected (notes 49, 104)
- [x] `N` twice in a row chains, because the cursor follows the new activity
- [x] A created activity has an empty label, no Category, no Responsible and
      no Team, from every path, and the painter draws no label text for it
- [x] It lands selected with the cursor on its column
- [x] One undo entry per create, and undo removes it and restores the
      selection
- [x] The board autoscrolls at its edges during a create-drag (notes 25)
- [x] `format.md` records that an activity's label may be empty
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Pulling activities out of empty grid in both directions, across a
      whole Day, on a one-Track Day, and filling a Track with repeated `N`,
      were tried in a browser

## Comments

**2026-10-17 — implemented, browser pass outstanding.** On branch
`editor/create`, built from `ee522ac` (ticket 01). `npm run typecheck` (four
projects), `npm test` (319 pass, up from 300) and `npm run build` are green.
`tests/create.test.ts` is the new suite; the only change to an existing test
is dropping `'create'` from `drag.test.ts`'s "a kind nothing answers for yet
is refused at the grab", which is that test's own design.

Where the build is:

- `landBetween(doc, from, to)` in `board/landing.ts` — the two-point span,
  beside `landActivity` as decision 91 asks. `createAfterSelection()` in
  `store.ts` uses the same function with its points an hour apart.
- `createPreview` and `spansDay` in `drag.ts`, reached through the `ANSWERS`
  table: one added entry, nothing restructured.
- `createAt(landing)` in `store.ts` is the single place an activity is
  created, from both paths, so "bare, selected, cursor on its column" cannot
  be true of one path and not the other.
- `main.ts`: a press on empty grid begins a `'create'` subject, and the DOM
  bookkeeping a gesture needs — the capture, the scroll limits, the first
  pointer position — moved into one new `hold(node, …)` function that the
  move path now calls too. A create captures on `.board-cols`, because
  nothing exists yet to capture on; everything after that (autoscroll, the
  drop, `letGo`) is the move's own machinery, shared rather than copied.

Five things the ticket left open, decided here:

- **`landBetween` snaps, where `landActivity` deliberately does not.** The
  spec's *The landing arithmetic* says all three new entries clamp and none
  snap; this ticket's own acceptance criterion says the span is snapped. The
  criterion won, and the reason the no-snapping rule exists does not apply:
  both of a create's points are free positions a pointer left, never a step
  from a time something already has, so there is no second right answer for
  a caller to choose between. Keeping it out of `landBetween` would have put
  the same `snapToStep` call in the drag's answer and in `N`, which is the
  duplication `landing.ts` exists to prevent.
- **A create is never refused at the grid's end; it is shortened, and at the
  wall it is one slot tall.** "Refused only below one slot" is therefore
  vacuous for the drag: the minimum duration wins over the wall, exactly as
  it already does in `clampStart`. A press on the grid's last line gives
  22:45–23:00 rather than nothing, because a press that produces nothing
  cannot be told from a misfire.
- **`N` IS refused when the activity it follows ends on the grid's last
  line**, which is the one place the two paths differ on purpose: `N` means
  *after*, and a span that does not reach past what it follows would be
  stacked on it, not after it. The test is `span.end <= activity.end`, so it
  costs the store no knowledge of the grid's hours.
- **`N` after a common activity makes another common activity.** "On its
  Track" is read as "wherever it is", and a band's "after" is still the whole
  Day. The alternative — demoting the successor onto the cursor's Track —
  would invent a Track nobody named.
- **A band create must start on one of the Day's edge columns.** It follows
  from "spanning the centres": the swept interval is anchored at the press
  and extends one way, so a press in a middle column can never contain both
  outer centres. Worth knowing before someone reports it as a bug.

**Not tested, and not testable yet:** `N` after a *multi-selection* follows
the last-ending member. The rule is implemented (`lastEnding` reads all of
`selection.ids`) but nothing can put two ids in a selection through the store
until ticket 06 lands, so there is no test. Ticket 06 or 08 should add one.

**Outstanding, for a browser** (no browser in the session that wrote this):
pulling an activity out of empty grid downward and upward; a drag across a
whole Day making a band and the same drag on the one-Track Day not making
one; a tiny drag giving one slot; a create at the grid's end; filling a Track
with repeated `N`; that a created box shows no text at all and the Board's
neutral grey; the autoscroll at the board's edges during a create-drag; and
the cursor during one — a create borrows the move's `board-box-dragging`
class, so the grid shows `grabbing` while pulling, which may want its own
cursor.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
