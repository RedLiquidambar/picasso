# 03: Selection — clicking, and walking the board with the arrows

**What to build:** In edit mode, a leader clicks an activity and it announces
itself: a coloured ring and a soft glow, blue on a light board and white on a
dark one. Not a heavy dark border — on the soft colours a Category uses, that
reads as a mourning band and muddies the colour underneath. It is the glow that
carries the emphasis; the box's own fill barely changes, so you can still see
what Category it is while you work on it.

Then the arrows walk the board without touching the mouse. Up and down move
through the activities of the column you are in, in time order, **including the
Day's common activities** — a meal covers every timeline, and it would
otherwise be unreachable by keyboard. Left and right move to the next column at
a comparable time, skipping columns with nothing in them and continuing into
the next Day, so you can walk from Monday to Thursday.

The piece that makes this work is not obvious and is the reason this ticket
exists on its own: **the keyboard carries a column, not just a selected
activity**. After ↓ lands on a common activity — which belongs to every
timeline at once — the next ↓ must come back to the timeline you came FROM.
With only a selected activity there is nothing left to say which that was. So
what the editor remembers is a selection plus a cursor on a Day and a
timeline; a click sets that cursor to the column you clicked IN, which is also
what lets the same meal be selected from any of the timelines it covers. Left
and right move the cursor; up and down never do.

This ticket brings the editor's store into existence: the document, the
selection, the cursor. It holds the document as a **value it replaces**, never
one it mutates — the model's mutations are already pure and return new
documents, and that is what will make undo a stack of snapshots rather than a
diary of reversals. Nothing mutates it yet.

Show mode stays inert: no ring, no arrows, nothing selectable.

**Blocked by:** 01 (the boxes must carry their identifier), 02 (there must be a
mode to be inert in).

**Status:** done

- [x] Clicking an activity in edit mode selects it; clicking empty grid
      deselects.
- [x] A selected activity shows a ring and a glow, blue in the light theme and
      white in the dark one, with the Category colour still legible beneath.
- [x] Up and down move through the activities of the cursor's column in time
      order, common activities included.
- [x] After selecting a common activity, the next up or down continues on the
      timeline the cursor was on, not another.
- [x] The same common activity can be reached from each of the timelines it
      covers.
- [x] Left and right select the activity in the next column at the nearest
      time, skip empty columns and cross into the next Day; at the end of the
      board the selection stays where it is.
- [x] A click sets the cursor to the column clicked in, including when the
      thing clicked is a common activity spanning several columns.
- [x] The selection survives a repaint of the board.
- [x] Nothing is selectable and no arrow key does anything in show mode.
- [x] The editor's store is compiled under the DOM-free project and its tests
      run under node.
- [x] The selection is stored as a list of identifiers plus the cursor, even
      though only one is ever selected here.
- [x] Typecheck, test and build are green, and selection has been used in a
      browser in both themes.

## Comments

**2026-10-07** — Built: `src/store.ts` (the editor's state), `src/board/navigate.ts`
(the walk), the ring in `src/style.css`, the selection in `src/board/paint.ts`,
the pointer and arrow adapters in `src/main.ts`, and `tests/selection.test.ts`
(18 tests). 243 tests pass (225 before), four typechecks and the build are
green.

**The store owns the mode as well as the document, the selection and the
cursor.** The ticket left how much of `main.ts` to absorb to judgement; this is
where the line fell, because show mode's inertness is then a property a node
test can state — `clickBoard` and `walk` return without looking at anything —
rather than a claim about which listeners the shell happened to install. What
stayed in the shell is the mode MEMORY (`localStorage` is DOM-typed) and the
translation of events into calls. `Mounted` is gone: the store is the one owner
of the document, which is what notes 1-4 ask for.

**Two shapes deviate from the spec's sketch, both widening it.** `cursor` is
`BoardCursor | null`, because a planning showing no column at all — every Track
hidden, or no Days — has nowhere to put one, and a document just opened has not
been clicked yet; `null` says exactly that, and the arrows then do nothing.
And `Selection`'s fields are `readonly` (`readonly ids: readonly string[]`),
which is the type-level spelling of the rule the whole store is built on: the
selection is replaced as a value, never written into, like the document beside
it. The list is still a list from day one (notes 10), with one id in it.

**A click is `{ activityId, column }`** — an identifier the DOM answers from
`data-activity-id`, and a `BoardColumn.index`. Not a point: `hitBoard` is the
next slice's and would have had no other caller here, and a column index is
what the cursor is actually about. The shell derives it by dividing the
columns' own rectangle, which is honest arithmetic as long as every column is
one width; the day that stops being true, this is one of the two places that
has to change, and `board/hit.ts` is the other.

**Navigation reads the BOARD, not the document** (`walkBoard(layout, …)`). A
band already covers its Day's columns in the layout, so "a common activity is
on every Track's path" is `box.column <= i < box.column + box.span` rather than
a special case; an activity on a hidden Track has no box and is unreachable for
free, which is the right answer and would otherwise have been a rule to
remember; and time comparisons are in the layout's minutes, so nothing here
parses an `HH:MM` a second time. ←/→ pick the box nearest in time to where the
walk started — an overlap counts as distance 0, ties go to the earlier (notes
43) — which is the one place the prototype only approximated (it sorted on
`|start − start|`).

**Switching to show mode drops the selection but keeps the cursor.** Show mode
has nothing selectable, so it has nothing selected and paints no ring; the
cursor is invisible and costs nothing to keep, and it is where this reader's
keyboard was. Coming back to edit therefore starts from no selection rather
than from a stale ring.

**The painter gained a `BoardView` argument and a `markSelection`.** The
selection is deliberately NOT a field of `BoardLayout`: it is reader state, and
putting it there would make edit mode's layout differ from show mode's, which
the add-only invariant (ticket 02) forbids outright. `markSelection` moves the
ring on boxes that are already on screen; a full repaint would also be correct
and is what every other change does, but the board is a scroller and replacing
it on every click would send a reader who clicked Thursday evening back to
Monday 07:00. It is also, already, the thing the drag will need: the node
holding the pointer capture must not be replaced (spec, story 59). For the
repaints that do happen — a mode switch, a save — the scroll position is now
carried across by hand in `main.ts`, which it was not before.

**The ring is the prototype's values exactly**, under this codebase's names:
`--selected` / `--selected-glow`, spelled out in all three theme blocks
(`:root`, the `prefers-color-scheme` block and `:root[data-theme="dark"]`) and
never derived one from the other, because this token changes hue rather than
value — blue on a light board, white on a dark one (notes 15). `.board-box-sel`
is last in the stylesheet so it wins over the depth shadows above it, including
a text-only Category's `box-shadow: none`, and it lifts the box to `z-index: 4`
so a selected band wears its ring over, not under, the boxes sitting on it.
The box keeps `overflow: hidden` — decision 78's inner wrapper belongs to the
resize slice.

**Verification in a browser.** Headless Firefox on the built sample, with a
probe script injected into a copy of the file (not into the app) that dispatches
a real `PointerEvent` and real `KeyboardEvent`s: clicking a box in edit mode
rings exactly one box in both themes — screenshotted, blue on light and white
on dark, with the Category colour still plainly readable under it — ↓ then →
walk to the expected neighbours, a selected band wears the ring across its whole
span, and in show mode a click and an arrow select nothing at all. The scroll
survives a mode switch (checked at `scrollLeft = 500`).

**Still wanting a human's hand and eye**: the feel of the glow at a real
zoom and on a real screen, which is the only thing that can judge "the emphasis
is the glow, not the border"; clicking with an actual mouse rather than a
synthetic event (in particular that the click lands in the column the eye says
it does, near a column's edge); holding an arrow down so it repeats; and that
the arrows do not fight the board's own scrolling in a window too small to show
the camp.

**Deliberately not done:** undo, dirty and the save point (ticket 04 owns them,
and `replaceDoc` is where they attach); any mutation of the document — the
store exposes no way to change a planning, only to replace it with one someone
else returned; ctrl/shift-click, the lasso and anything else that would put a
second id in `ids`; the roving tabindex of notes 53 (the arrows are read on
`window`, as the prototype read them, and focus management is nobody's ticket
in this tree); Escape clearing the selection (notes 52 bundles it with
cancelling a drag, which is ticket 05); and `docs/` — the architecture map and
the decision log belong to ticket 07.

**For the next ticket's author:** `walk()` returns whether the editor took the
key, which is what tells the shell to `preventDefault`; keep that contract when
`D`+arrow arrives, since a move that lands nowhere must still eat the key. The
store lays the board out per click and per arrow press (`board()`); if that ever
matters, it is one line to cache, invalidated by `replaceDoc` and `setMode` —
but measure first. And `render()` in `main.ts` already distinguishes "the
document or the mode changed" from "only the selection changed"; the drag will
need a third answer, "a gesture is in flight, repaint nothing".
