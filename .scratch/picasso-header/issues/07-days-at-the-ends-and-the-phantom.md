# 07: Days at the ends, and the phantom Day

**Status:** ready-for-agent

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

- [ ] The band's menu adds and deletes a Day through submenus offering the
      beginning or the end, and offers no way to touch a Day in the middle
- [ ] Adding at the beginning moves `startDate` back a day in one undo entry;
      every existing Day keeps its date
- [ ] Deleting a non-empty Day warns with its activity count; an empty one
      goes without a question
- [ ] Deleting the only Day is handled: either refused, or leaving the board's
      existing « no days yet » state — whichever, deliberately, and recorded
- [ ] A phantom Day is drawn at each end in edit mode and nowhere in show mode
- [ ] `columns` is unchanged by the phantoms, and the strict `show ≡ print`
      comparison is still identical
- [ ] **With a phantom at each end, a point over the first real column
      resolves to column 0**, and the lasso, the nearest-box and the move
      delta all agree
- [ ] A phantom appearing or disappearing counts as a change of the board's
      shape, so the metrics are measured again
- [ ] Clicking a `+` adds a Day at that end, as one undo entry
- [ ] **Browser pass:** drag, resize, create and lasso with a phantom on
      screen at each end, at 100% and at 300% zoom — specifically checking
      that nothing lands a column off; add and delete at both ends; both themes
- [ ] Four typecheck projects, tests, and build all green
