# 07: Days at the ends, and the phantom Day

**Status:** built, browser pass for Julien

**Blocked by:** 06

**What to build:** a camp that can grow and shrink. The band's menu offers
« ajouter un jour » and « supprimer un jour », each a submenu choosing the
beginning or the end, and a narrow grey **phantom Day** sits at each end of the
board carrying a `+`.

**Ends only, by decision** (notes 257): no inserting or deleting in the
middle. So `insertDay` is only ever called at 0 or `days.length`, and
`removeDay` only on the first or the last.

**Adding at the beginning moves the camp's start date back a day** (notes
250), which ticket 01 built as one mutation — so every Day already entered
keeps its date and the new Day takes the day before. Two calls from the shell
would let undo leave the camp re-dated.

**Removing a Day that is not empty warns with the COUNT** of its activities
(notes 251). An empty Day goes without a word; a warning on every Day would
train people to click through it. Undo is a safety net only for someone who
notices, and deleting a Day you believed was empty loses an afternoon
silently — the failure the autosave slice exists to prevent, reintroduced by a
menu item.

**The phantom Day, and the one place this slice can silently break the last
one.** It is edit-mode only, forced by the strict `show ≡ print` invariant,
and it must live in a **field of its own and never enter `columns`** — notes 34
says it occupies a column, notes 35 forbids an affordance from changing the
`column` of anything the document contains, and both hold only this way.
Otherwise every real column index shifts by one and the mode test fails.

Worse, and this is the sharp part: slice 2's `measure` **walks the column
elements and reads their real rects** to build the metrics' edges. A phantom
rendered as an ordinary column element would be measured like any other and
put « which column is at this x » off by one — landing every drag a column
wrong whenever a phantom is on screen, and presenting as « dragging is
sometimes off » with nothing pointing at phantoms. So the phantom carries a
class of its own and the measurement selects only real columns.

**Write the test that pins the column arithmetic before drawing the
phantom.** With a phantom at each end, a point over the first real column must
still resolve to column 0, and a drag must land where it looks like it will.
Slice 2 also measures only when the board's shape changed, so a phantom
appearing or disappearing has to count as a change of shape.

A click on the `+` adds a Day at that end. It is **not a drop target** in this
slice — the drop hints notes 34 designed alongside it wait.

- [x] The band's menu adds and deletes a Day through submenus offering the
      beginning or the end, and offers no way to touch a Day in the middle
- [x] Adding at the beginning moves `startDate` back a day in one undo entry;
      every existing Day keeps its date
- [x] Deleting a non-empty Day warns with its activity count; an empty one
      goes without a question
- [x] Deleting the only Day is handled: either refused, or leaving the board's
      existing « no days yet » state — whichever, deliberately, and recorded
- [x] A phantom Day is drawn at each end in edit mode and nowhere in show mode
- [x] `columns` is unchanged by the phantoms, and the strict `show ≡ print`
      comparison is still identical
- [x] **With a phantom at each end, a point over the first real column
      resolves to column 0**, and the lasso, the nearest-box and the move
      delta all agree
- [x] A phantom appearing or disappearing counts as a change of the board's
      shape, so the metrics are measured again
- [x] Clicking a `+` adds a Day at that end, as one undo entry
- [ ] **Browser pass:** drag, resize, create and lasso with a phantom on
      screen at each end, at 100% and at 300% zoom — specifically checking
      that nothing lands a column off; add and delete at both ends; both themes
- [x] Four typecheck projects, tests, and build all green

## Comments

Pure parts: `removeDayAtStart` (the mirror of `insertDayAtStart`: the start
date moves forward a day so the Days that stay keep their dates — ticket 01
only built the adding half), the store's `addDay` / `removeDay` /
`dayActivityCount`, the band's menu (« Add a day » / « Delete a day », each a
submenu of the two ends), and `BoardLayout.phantomDays` in edit mode only;
tests in `tests/days-ends.test.ts`.

**Deleting the only Day is refused** (menu items disabled, model throws,
store returns false), deliberately and like the last Track: a planning always
has somewhere to plan; the board's « no days yet » state stays reachable only
from a hand-edited file. To record in ticket 08.

**How the phantom stays out of the measurement.** It is not drawn as a column:
in the body the stubs are *siblings* of `.board-cols` in the flex row, in the
band they take two extra columns of the band's own grid. `measure` reads only
`.board-col` rects relative to `.board-cols`, so no edge moves — the column
arithmetic test pins the data half, the browser pass the rest. `shapeOf` counts
the stubs, and a Day added in front tells the repaint (`carriedColumns`) to keep
the same Day in view.

The DOM (stubs, the `+`, the confirmation, the scroll carry) has no seam and was
**not driven in a browser by the agent**; the browser-pass box stays open. The
menu's padlock is now a monochrome inline SVG in the text colour.
