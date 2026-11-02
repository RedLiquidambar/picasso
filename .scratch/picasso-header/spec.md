Status: ready-for-agent

# The header: the rows a camp invents, and the columns it runs on

Design log: [notes.md](notes.md) — decisions 246 to 270 from the grilling
session of 2026-10-30 to 11-02. Numbers point at one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245
`.scratch/picasso-grid-shape/notes.md`, 246–270 this tree's.

The third and last slice of the scoping session of 2026-10-24, after *what an
activity says* and *the grid's shape and the time axis*. It depends on the
second for one thing — the header's hit-testing, which that slice starts for
its Track-edge drag — and **conflicts with it in one place that must not be
missed**: see the phantom Day under *Implementation Decisions*.

No prototype. Every interaction is a composition of things the card, the menu
and the history panel already do; the one new visual mechanism (subgrid) has
defined behaviour rather than a feel to judge.

## Problem Statement

The header band is the part of a picasso a leader fills in by hand in Excel,
and in Picasso it is **read-only**. The model for it has been finished since
September and nothing can reach it.

- **« Chef de jour » cannot be filled in.** The field mechanism exists
  entirely — a field is declared once at a scope and carries its own values,
  and a `responsible`-typed field holds the *id* of a Responsible, so the
  person named there IS the person leading activities and a rename shows
  through. The band draws it faithfully. There is no way to put a value in it,
  and no way to declare a field in the first place.
- **Tracks cannot be named, added, removed or hidden.** `addTrack`,
  `renameTrack`, `removeTrack`, `hideTrack` and `showTrack` all exist and are
  tested. A camp that gains a fourth patrol edits the JSON by hand. A Day that
  doesn't use a Track has no way to say so — and if it could, there would be
  no way to see that it had.
- **Days cannot be added or removed.** `insertDay` and `removeDay` exist. A
  camp that turns out to start a day earlier is re-entered.
- **And the band has no events at all.** `main.ts` touches it only to measure
  its height, for the scroll margins and the card's placement. There is no
  click, no right-click, no hit-testing. Slice 2 adds the first, for the
  Track-edge drag.

So the picture is unusual for this project: **the model is nearly complete and
the interface is nothing**. That is why a list this long is one slice (notes
246) — most of the work is reaching what is already there.

## Solution

The band becomes editable, in the places where a leader is already looking.

- **A cell is edited inline.** Click it, type; for a `responsible` or `team`
  field the same search list the activity card's rows use drops below it — and
  it is the same search function, not a second one. **Tab walks along the
  row**, so « fill in twelve Days of chef de jour » is one pass.
- **Two context menus, each built from its target.** The corner — the row
  labels' column — is fields: add one at either scope, and on a row's own
  label rename it, change its type, remove it, move it up or down. The band's
  surface is structure: the date format, a submenu of the Day's Tracks with a
  hide/show mark, « Modifier les colonnes… », and the Day items.
- **Tracks are managed in a modal dialog** — a list, add, remove, up, down,
  rename by double-click, reorder by dragging, a ✕ to close. It says *what
  Tracks exist*; the Day's submenu says *which ones this Day shows*.
- **Days are added and removed at the ends only**, from the band's menu and
  from a grey phantom Day with a `+` at each end of the board. Adding one
  before moves the camp's start date back a day, so nothing already entered
  changes date.
- **Nothing destroys work silently.** A Day with activities on it is removed
  only after a warning naming how many; a Track removed in the dialog warns at
  closure; retyping a field says how many values it is about to drop.

## User Stories

1. As a camp leader, I want to declare a « Chef de jour » row, so that the
   picasso records who runs each day.
2. As a camp leader, I want that row to hold a real Responsible rather than
   text, so that renaming them once changes every place they appear.
3. As a camp leader, I want a « Lieu » row that holds free text, so that I can
   write things the app never anticipated.
4. As a camp leader, I want a row that holds a Team, so that « équipe de
   vaisselle » can be a column heading rather than a note.
5. As a camp leader, I want to choose a row's type when I create it, in words
   I understand, so that I do not have to know what the file stores.
6. As a camp leader, I want to change a row's type later, so that a row I
   started as free text can become a real link.
7. As a camp leader, I want to be told how many values that will destroy, so
   that I can decide before it happens.
8. As a camp leader, I want to rename a row, so that « CdJ » can become « Chef
   de jour » without re-entering twelve values.
9. As a camp leader, I want to remove a row, so that an idea that did not work
   out leaves nothing behind.
10. As a camp leader, I want to be asked before a row is removed, so that a
    mis-click is not a loss.
11. As a camp leader, I want to move a row up or down, so that the printed
    picasso reads in the order I want.
12. As a camp leader, I want to click a cell and type, so that filling the
    band feels like filling a spreadsheet.
13. As a camp leader, I want Tab to take me to the same row on the next Day,
    so that filling twelve Days is one pass and not twelve.
14. As a camp leader, I want a Responsible cell to search as I type, so that I
    find Anne-Lise by typing three letters.
15. As a camp leader, I want to type a name nobody has yet and have it
    created, so that filling in a camp does not require a roster first.
16. As a camp leader, I want Escape to put a cell back as it was, so that
    starting to type somewhere wrong costs nothing.
17. As a camp leader, I want each cell I fill to be its own undo, so that
    correcting Day 9 does not undo Days 1 to 8.
18. As a camp leader, I want to name my patrols, so that the board says
    « Écureuils » instead of nothing.
19. As a camp leader with one timeline, I want no naming to be required at
    all, so that a simple planning stays simple.
20. As a camp leader, I want to add a patrol, so that a camp that grows does
    not have to be re-entered.
21. As a camp leader, I want to choose where it goes in the order, so that a
    new patrol can sit beside its sister patrol.
22. As a camp leader, I want to reorder my patrols by dragging them, so that
    the board's columns read the way I think of them.
23. As a camp leader, I want to remove a patrol, so that a cancelled group
    leaves the board.
24. As a camp leader, I want to be warned how many activities that destroys,
    so that I do not lose a week of planning to a button.
25. As a camp leader, I want a whole visit to the Tracks dialog to be one
    undo, so that experimenting with the structure is free.
26. As a camp leader, I want the board to redraw once when I close the dialog
    rather than three times while I work in it, so that it is calm.
27. As a camp leader, I want to hide a Track on one Day, so that a Day where a
    patrol does not exist does not show an empty column.
28. As a camp leader, I want to hide it on several Days without reopening the
    menu each time, so that a patrol arriving on Wednesday is three clicks.
29. As a camp leader, I want to see that a Track is hidden on a Day, so that a
    narrow Wednesday has a visible reason.
30. As a co-leader opening a file, I want the same, so that I do not think
    activities have vanished.
31. As a camp leader, I want what sits on a hidden Track to still be in the
    document, so that hiding is reversible.
32. As a camp leader, I want to show it again from where I can see it is
    hidden, so that undoing the choice needs no hunting.
33. As a camp leader, I want to add a day at the end of the camp, so that a
    planning that grows is not re-entered.
34. As a camp leader, I want to add a day at the beginning, so that a camp
    that starts earlier than planned keeps everything already entered on the
    dates it is on.
35. As a camp leader, I want a visible `+` at each end of the board, so that
    adding a day does not require knowing about a menu.
36. As a camp leader, I want to delete the first or the last day, so that a
    camp that shrinks is not re-entered.
37. As a camp leader, I want to be warned how many activities a deleted day
    takes with it, so that I do not lose an afternoon.
38. As a camp leader, I want an empty day deleted without a question, so that
    the warning means something when it comes.
39. As a camp leader, I want the activity numbers to keep counting from where
    they counted, so that adding a day before the camp does not renumber it.
40. As a camp leader, I want to change how dates read, from the row where I am
    reading them, so that I can switch to weekdays for an undated planning.
41. As a camp leader, I want a right-click anywhere on the band to offer the
    structure, so that I do not have to find the one cell that owns an action.
42. As a reader, I want the band to look exactly as it does today, so that
    nothing about a shared or printed picasso changes.
43. As a reader, I want a row's label to stay level with its cells, so that the
    band is legible however its rows are sized.

## Implementation Decisions

**The model gains five things** (notes 268), and everything else this slice
needs is already there and tested:

- a field's **type can change**, dropping its values;
- a field **moves within its own list**;
- `addTrack` takes a **position**;
- Tracks **reorder** — nothing does this today;
- a Day is **added at the beginning** as one mutation that also moves
  `startDate`, since otherwise inserting at the front re-dates the whole camp
  and Monday's activities become Tuesday's. One mutation so it is one undo
  entry.

A field's **scope never changes** — a Day field never becomes a Track field —
which is why the menu asks for the scope and the dialog only for the type.

**The band's structure becomes subgrid** (notes 248). Today two sibling grids
each declare `grid-auto-rows: 1.5rem`, and that single hard-coded number is
the only thing keeping a row's label level with its cells; one grid is ruled
out by the stylesheet's own reason, that a sticky grid item is confined to its
own grid area and the corner must stay pinned at the left. So the band owns
the rows and both children take `grid-template-rows: subgrid` while keeping
their own columns. **Values stay `nowrap` with an ellipsis** — this is not a
wrapping change; subgrid is adopted for being the better structure and for
making wrapping a one-line change later.

**A cell is edited inline**, and its list is positioned **on the page**, not
inside the band — the band is sticky and `overflow: hidden` and would clip it.
The context menu already solves that problem and the card's list already flips
when there is no room below. Tab and Shift+Tab walk along the row; Enter
commits and closes; Escape closes an open list, then abandons. One undo entry
per cell, following the card's precedent that a chain is not a session. The
search is `suggestReferences`, unchanged — it already answers for
`'responsible'` and `'team'`.

**Two menus, one function** (notes 266, 267), built from the target the way
`menuFor` already builds the grid's — and the band's is an *extension*, not a
new menu: slice 2 shipped a header menu reached from anywhere in the band by
x, carrying the column's width, and `menuFor` already distinguishes an
`axis` and a `track` target beside `activity` and `slot`. This slice adds a
`corner` target and the structural items. So: the corner's menu is fields only, and the
band's surface carries the same structural items everywhere — the date format,
the Day's Track hide/show submenu, the Tracks dialog, and adding or deleting a
Day through submenus offering the beginning or the end. **That submenu stays
open on a toggle**, following slice 1's decision 217 rather than diverging
from it.

**The Tracks dialog is modal, writes immediately, and is one undo entry**
(notes 261, 264, 269). It needs no new mechanism: « write immediately, commit
one entry at closure » is exactly slice 1's menu session, already built and
tested, which keeps the store's invariant intact — it never mutates a document
in place, it replaces the current snapshot while holding the pre-session one
aside. The board repaints **once, on close**, because removing a Track rebuilds
the column template and reflows every box; that deferral is what forces the
dialog to be modal, since nothing behind it may be interactive while the data
is ahead of the paint. The dirty flag and autosave stay live from the first
change.

**The hidden-Track marker** is a hatched cell at the end of that Day's Track
row carrying the hidden label, **header-only so it adds no column** — a
header-only column would desynchronise the band from the body. Hidden Tracks
remain non-drop-targets.

**The phantom Day, and the slice's sharpest hazard** (notes 257). A narrow
grey Day with a `+` at each end, edit-mode only, forced by the graded
invariant: `show ≡ print` is strict. Notes 34 says it « occupies a column »
and notes 35 forbids an affordance from changing the `column` of anything the
document contains. Both hold only if the phantom lives in a **field of its own
and never enters `columns`** — otherwise every real column index shifts by one
and the strict mode test fails.

And it collides with slice 2, as shipped. That slice's `measure` **walks the
column elements and reads their real rects** to build the metrics' edges, so a
phantom rendered as an ordinary column element is measured like any other and
puts « which column is at this x » off by one — landing every drag one column
wrong whenever a phantom is on screen, and presenting as « dragging is
sometimes off » with nothing pointing at phantoms. The fix is therefore exact:
the phantom carries a class of its own and the measurement selects only real
columns. Slice 2 also measures only when the board's shape changed, so a
phantom appearing or disappearing must count as a change of shape. A test pins
the arithmetic — with a phantom at each end, a point over the first real
column still resolves to column 0 — and it should be written **before** the
phantom is drawn. This is the one place where the two slices can silently
break each other.

**Nothing destroys work silently**, with the thresholds Julien set: a Day with
activities warns **with the count**, an empty Day goes without a word; a Track
removed in the dialog warns **at closure**, naming the total, where a session
that only renamed and reordered warns not at all; retyping a field says how
many values it will drop; removing a field asks a **plain question with no
count**.

**A planning with one Track has no Track row** and needs no name for it —
today's rule already draws the row only at two or more Tracks. Add a second
and the row appears with the first cell empty, ready to be named. Nothing is
defaulted and no existing file migrates. A lone Track is still renameable
through the dialog.

**A date cell is not editable**: a Day's heading is derived from `startDate`
and the Day's position, so there is nothing per-Day to type into. Its
right-click offers the format, over the closed set of four the view already
defines.

## Testing Decisions

A good test here asserts on the document, on the band's data, on a session's
value or on a menu's items — never on markup. The band's painting and the
dialog have no seam by design, as the rest of the DOM adapter has none, and
they are checked in a browser.

The seams are the ones in use. No new test module, nothing new in the runner.

- **The model's public face** — the type change and its dropped values, a
  field moving within its list and refusing to leave it, `addTrack` at a
  position, Tracks reordering, the Day added at the beginning moving
  `startDate` in one call, and every existing cascade still cascading. Prior
  art: the model and view tests.
- **The band's data** — a field row per declared field with the row rule
  intact (a row needed by any Day is drawn for every Day), the Track row
  appearing only at two or more Tracks, the hidden-Track marker as its own
  field, the phantom Days as their own field with `columns` **unchanged**, and
  the strict `show ≡ print` comparison still identical. Prior art: the board
  header test and the mode test, which was written before the first affordance
  existed precisely to hold this.
- **The phantom's column arithmetic** — the new assertion of this slice: with
  a phantom at each end, a point over the first real column resolves to column
  0, and a drag lands where it looks like it will. Prior art: the board rect
  and edge tests, extended.
- **The store** — a cell's inline session (open, type, commit, abandon, Tab
  along the row, one undo entry each), the dialog session (writes land at once,
  one undo entry at closure, the pre-session snapshot restored by undo), and
  the counts the warnings need. Prior art: the card tests, which drive a
  session through the store, and the menu-store tests.
- **The menus as data** — the corner's items on a row label and off it, the
  band's items everywhere, the Track submenu's marks reflecting what each Day
  hides, and the Day submenus. Prior art: the menu test.
- **A browser pass by hand** — the subgrid band with the corner still sticky
  on both axes (the one CSS risk in the slice), a cell's list escaping the
  band's clipping, Tab along a twelve-Day row, the modal dialog's drag-reorder
  and its single repaint on close, the hatched marker, the phantom `+` at each
  end, and every warning. Both themes.

The sample camp in `dev/` gains a `responsible` Day field, a `text` Track
field, a Day that hides a Track, and a third Track — every name invented, as
the repo requires.

Before any ticket is done: four typecheck projects, the tests, the build, and
the browser. Reading the code is not trying it.

## Out of Scope

- **Planning fields** (notes 249) — place, chaplain, theme. They are not drawn
  in the band at all; they live in the metadata block, and editing them waits.
- **The planning's start date as a field** (notes 255). A date cell is derived
  and not editable; the start date wants a labelled field in the ruban.
- **Inserting or deleting a Day in the middle** (notes 257). Ends only, by
  decision.
- **Wrapping header values** (notes 248). The band stays `nowrap` with short
  values; subgrid makes it a one-line change if that ever changes.
- **The drop hints** notes 34 designed alongside the phantom Day, and the
  phantom as a **drop target**. A click on the `+` is all it does here.
- **Reordering Days.** No mutation exists and nothing in the scope asks for it.
- **The three dedicated editors.** A Responsible minted from a header cell has
  no name either, which makes the follow-up more wanted and not less.
- **The ruban, the shortcut sheet, cross-document paste, Phone mode, print.**

## Further Notes

The phantom Day is the one thing in this slice that can break the previous one
from a distance, and the failure would present as « a drag sometimes lands a
column off » rather than as anything to do with phantoms. It deserves its own
ticket late in the slice, after the measurement it has to cooperate with
exists, and the test that pins the column arithmetic should be written before
the phantom is drawn.

Two of Julien's answers deliberately differ from a neighbouring precedent, and
both are recorded as divergences rather than left to look like drift: removing
a **field** asks a plain question where removing a **Day** names a count
(notes 262 against 251), and the band stays `nowrap` while the activity box
wraps and clamps (notes 248 against slice 1's shipped ladder).

One thing this slice does *not* need, which is worth saying because it would
be a natural assumption: no new search, no new list widget, and no
generalisation of the activity card. `suggestReferences` already takes exactly
the two reference types a header field can hold.
