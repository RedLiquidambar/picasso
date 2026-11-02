# 06: Hide and show, and the marker

**Status:** ready-for-agent

**Blocked by:** 05

**What to build:** a Day that does not use a Track saying so, and a board on
which that is visible. A right-click anywhere on the band offers a submenu
listing the Day's Tracks with a hide/show mark; clicking one toggles it; and a
hidden Track leaves a **hatched cell** at the end of that Day's Track row,
carrying its label.

**Hiding belongs to the Day** (notes 256), because the model hides a
*(Day, Track)* pair — there is no Track-level hidden flag in the format and
this slice must not invent one. The submenu also offers « masquer sur tous les
jours », which is the case a camp actually has: a third patrol that does not
exist until Wednesday. That is a loop in the store with **one undo entry**,
not a new model concept.

**The submenu stays open on a toggle** (notes 259), following slice 1's
decision 217 rather than diverging from it: hiding three Tracks on a Day is
the same shape as ticking three Responsibles on an activity, and the machinery
— the stay-open flag in the menu's data, the component's update — exists and
is tested. Julien's first answer was toggle-and-close; raised as an
inconsistency and settled this way.

**The marker is not optional** (notes 258, and notes 27 designed it). The
submenu tells a leader *if they go looking*; the marker is what makes them
look. The case that decides it is the file sent to a co-leader: a narrow
Wednesday, nothing saying why, and the activities still sitting on that Track
invisible. It is **header-only and adds no column** — a header-only column
would desynchronise the band from the body, which share one column template —
so it goes inside the Day's existing header span, at the end of its Track row.

It is an **edit-mode affordance in a field of its own**, under the graded
invariant: `show ≡ print` is strict, `edit ⊇ show` is add-only. It must not
change the `column`, `span`, `lane` or `offset` of anything the document
contains, and the mode test already holds that.

**Hidden Tracks remain non-drop-targets**, as notes 27 settled: the model
allows an activity on a hidden Track, but dropping into a column that then
vanishes is how work is lost.

- [ ] The Day's submenu lists its Tracks with a mark showing which are hidden,
      and toggling one leaves the menu open
- [ ] « Masquer sur tous les jours » hides on every Day as one undo entry, and
      its counterpart shows on every Day
- [ ] What sits on a hidden Track stays in the document and comes back
      unchanged when it is shown
- [ ] A hidden Track draws a hatched marker carrying its label, inside the
      Day's header span, adding no column
- [ ] The marker is absent in show mode, and the strict `show ≡ print`
      comparison is still identical
- [ ] No box's column, span, lane or offset changes when a marker appears
- [ ] A Day hiding every Track still says so, as the board already reports
- [ ] A hidden Track is not a drop target, and a drag releases onto the
      nearest visible one as it does today
- [ ] **Browser pass:** hide one Track on one Day, then on all; the marker on
      a Day showing one remaining Track and on a Day showing none; the
      submenu's marks updating as you toggle; both themes
- [ ] Four typecheck projects, tests, and build all green
