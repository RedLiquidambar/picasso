# The header — the design log

Status: **built and recorded** (2026-11-04). Designed 2026-11-02. The grilling
session ran over four rounds on 2026-10-30 to 11-02; every decision below was
put to Julien and answered. Numbers continue the project's one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245
`.scratch/picasso-grid-shape/notes.md`, 246–270 this tree's.

**Shipped against this log.** All of 246–270 as written, except — see
`docs/DECISIONS.md` 2026-11-04, « Écarts »: the Tracks dialog has **OK /
Cancel** and asks about a removal **at the Remove button** (264's ✕ and closing
warning replaced; Cancel undoes the visit and Escape is Cancel); hiding offers
**no « on every day »** and a Day **always keeps one Track** (padlock in the
menu), the marker shows **+N**; **a single Track has no Track row**, named or
not (reverses the render slice's rule); the corner's menu opens with the **time
column's width**, and with one Track drops « Track field » and « Extend to whole
day »; Enter in a cell is two-stage, a click away writes what was typed, and a
Track name is its own cell per drawing with Tab walking them; phantoms are
twice as wide, clickable anywhere, the + sits centred below the band, and a
right-click on one opens the camp's menu; removing the first Day moves the start
date forward (the mirror of 250); **deleting the only Day is refused**. The model
gained only 268's five additions plus `removeDayAtStart`; no file format changed
(everything written was already in the format).
**Deferred**: the ruban, planning fields (249), the three dedicated editors, the
shortcut sheet, the phantom as a drop target. The DOM adapter has no test seam;
Julien tried tickets 02–06 by hand as they were built and amended them (see each
ticket's Comments); ticket 07's browser pass is the one still to do.

The third and last slice of the scoping session of 2026-10-24. It follows
*the grid's shape and the time axis*, which starts the header's hit-testing
for its Track-edge drag; everything else here builds on bare ground — the
band has no events at all today, only measurements of its height.

**The model is nearly complete already**, which is why a list this long is one
slice: `addHeaderField`, `renameHeaderField`, `removeHeaderField`, the three
`set…FieldValue` with their cascades, `insertDay`, `removeDay`, `addTrack`,
`renameTrack`, `removeTrack`, `hideTrack`, `showTrack`, `visibleTracks` all
exist and are tested, `removeTrack` already refuses the last Track, and
`suggestReferences` already takes `'responsible' | 'team'` — the search a Day
leader field needs is reusable as written. The model's additions are listed in
268.

## Scope

246. **One slice, not two.** Splitting the band's *content* (fields) from its
    *structure* (Tracks and Days) was recommended and refused: Julien's
    judgement is that the content half alone is too small to be worth a
    slice. They share the hit-testing, the menu targets and the inline editor,
    so the saving from splitting was mostly imaginary.

249. **Planning fields are out of scope.** `PlanningField` — place, chaplain,
    theme — is the third field scope, and it is not drawn in the band at all:
    it lives in the metadata block below the grid. Including it was
    recommended (one mechanism, one validator, and « add a field » that cannot
    add the simplest kind is odd) and refused. The band is the subject.

## The band's structure, as a thing to look at

248. **Subgrid replaces the two hard-coded row heights — and the band stays
    `nowrap`.** Today `.board-corner` and `.board-head-cols` are two separate
    grids, each with `grid-auto-rows: 1.5rem`, and that single hard-coded
    number is the *only* thing keeping a row's label level with its cells. One
    grid would be simpler and is ruled out by the stylesheet's own reason: the
    corner must stay pinned at the left while twelve Days scroll past, and « a
    sticky grid item is confined to its own grid area ».

    The band therefore becomes the grid that owns the rows, and both children
    take `grid-template-rows: subgrid` while keeping their own columns (per-axis
    subgrid is legal, so the cells keep `var(--board-columns)`). Each row's
    height becomes the tallest of its label and its cells, computed by the
    browser. `N` is `headerRows.length`, which the painter already knows.

    **Values stay short and `nowrap` with an ellipsis**, as now. An earlier
    draft of this slice recorded « the header fields should wrap and gain
    height to display the field title » as a decision of 2026-10-26; Julien
    confirmed on 2026-11-01 that the remark was not about the header. Subgrid
    is adopted anyway, for being the better structure and for making wrapping
    a one-line change if he ever wants it. The slice-2 log has been corrected.

    Risk to carry into the browser pass: an element that is both sticky and a
    subgrid container is a less-travelled corner of CSS. The fallback is
    JavaScript measuring each row — two sources of one truth and a forced
    reflow per paint, which is why it is the fallback.

## Editing a cell

247. **A value is edited inline, in its cell.** Click it and it becomes a
    field; for a `responsible` or `team` field the search list drops below it.
    A card was considered — a header field has exactly one value, so a card
    buys nothing a cell-sized field does not — and so was a menu-plus-dialog,
    which is more work and less direct.

    **The list must be positioned on the page, not inside the band**, which is
    a sticky `overflow: hidden` region that would clip it. The context menu
    already solves exactly that, and the card's list already flips when there
    is no room below.

265. **Tab walks along the ROW; Enter commits and closes; one undo entry per
    cell.** Tab and Shift+Tab move to the same field on the next and previous
    Day, which turns « fill in twelve Days of chef de jour » into one pass and
    is the whole ergonomic argument for inline editing. Escape is two-stage as
    everywhere: it closes an open list, then abandons.

    One entry per cell rather than one per Tab-run, following the card's own
    precedent: a chained card commits and opens the next, so each chained
    activity is its own entry — a chain is not a session. A leader who
    mistypes Day 9 of 12 undoes only that.

    For a reference cell the list behaves as the card's rows do: it opens on
    typing, Tab and Enter take the first real match, and a name matching
    nothing is minted. This is reuse — `suggestReferences` already answers for
    both types.

270. **A Track's name cell is inline-editable too**, like a value cell. The
    dialog's double-click rename (261) is the second route, and the only one
    for a planning with a single Track, which has no Track row at all (254).

255. **A date cell is not editable; its right-click offers the format.** A Day's
    heading is *derived* — `startDate` plus the Day's position through
    `view.dateFormat` — so there is nothing stored per Day to type into, and a
    left-click that silently rewrote the camp's start date from the middle of
    the band would be alarming. The format is a genuine right-click-here
    choice and one `setDateFormat` call over a closed set of four. The start
    date itself wants a labelled field in the ruban.

## Fields

253. **A field is created from the corner's menu, through a dialog** holding a
    title and a type. The corner is one target over its whole height, not one
    per label, and it offers « add a Day field » and « add a Track field » —
    so the *scope* is the menu item and the *type* is the dialog's.

260. **The dialog: a `<select>` of the three types, Enter creates, Escape
    abandons, an empty title is refused.** Three options do not earn three
    radios' worth of room, and the type can be changed afterwards (252) so the
    choice is not final. The refusal uses the card's shake and alarm ring, so
    the app has one vocabulary for « I understood you and I will not ». The
    types are worded for a leader — « texte libre », « un responsable », « une
    équipe » — not for the format. The new row appears with its name in place
    and its first cell focused: the dialog exists to get the two things a row
    cannot be created without, not to be a form.

252. **A field's type can change, and the change DROPS the values, with a
    count.** No mutation exists for it today. Refusing to retype was the
    smallest build and is a trap — a leader types « chef de jour » as free
    text for a whole camp, then wants the real link, and the app's answer
    would be « start again ». Trying to *match* the old strings against
    Responsibles was the dangerous option: a silent partial match leaves a
    field linked on some Days and empty on others with nothing to show which.
    Dropping, announced with a count, is honest and undoable. **Scope cannot
    change** — a Day field never becomes a Track field — which is why the menu
    asks for it and the dialog does not.

263. **Fields reorder with « Monter » / « Descendre » on the row label's
    menu.** The order is printed, so it is layout the document owns and a
    leader will want it. Two model functions and two menu items, where a drag
    would be a second drag gesture in a slice already carrying one.

    **The constraint, written so it does not look broken:** the band draws
    every Day row and then every Track row, so a field only ever moves within
    its own list. « Monter » on the first Track field does nothing.

262. **Removing a field asks a plain question, with no count.** « Êtes-vous sûr
    de supprimer… ». A count of the values about to be destroyed was
    recommended, by analogy with a Day's activities (251); Julien's call is
    that a field is lighter than a day of a camp and the plain question is
    enough.

## Tracks

254. **A planning with one Track has no Track row, and needs no name for it.**
    Today's rule already draws the row whenever there are two or more Tracks;
    add a second and the row appears with the first cell **empty**, ready to be
    clicked and named. « Main » is the idea, not a stored string: nothing is
    defaulted and no existing file migrates. An edit-mode-only always-drawn
    row was recommended (so that naming the first patrol is reachable) and
    refused — correctly, since 261's dialog reaches it anyway.

261. **Tracks are managed in a dialog**, opened by « Modifier les colonnes… »
    from the band's menu: a list of the Tracks, buttons to add, remove, move
    up and move down, rename by double-click, reorder by dragging, and a ✕ to
    close. Per-Track menu items (« ajouter une colonne avant / après celle-ci »)
    were recommended and replaced by this.

    It is camp-level on purpose: the dialog says **what Tracks exist**, while
    the Day heading's submenu (256) says **which ones this Day shows**. Those
    are different questions and the model models them differently.

264. **The dialog writes immediately; the board repaints only when it closes;
    the whole session is ONE undo entry.** OK and Cancel were specified first,
    then dropped in favour of a ✕ and live changes.

    Deferring the repaint is right because removing a Track rebuilds the
    column template and reflows every box on a twelve-day board, and doing
    that three times while someone fiddles with a list is both wasteful and
    violent. **It forces the dialog to be modal** — nothing behind it may be
    interactive while the data is ahead of the paint. The dirty flag and
    autosave stay live, because the file genuinely has unsaved work from the
    first change on.

269. **The undo behaviour needs no new mechanism: it is slice 1's menu
    session.** « Write immediately, commit one entry at closure » is exactly
    `beginMenu` / `endMenu` (decision 218), already built and tested. The
    store's invariant survives — it never mutates a document in place, it
    replaces the current snapshot while holding the pre-session one aside.

    Reordering or renaming alone must produce **no warning at all**; a session
    that removed a Track warns at closure (251, 266).

256. **Hiding is reached from the Day's heading: a submenu listing the Tracks
    with a hide/show mark.** Hiding is a property of a *(Day, Track)* pair, not
    of a Track, so it belongs to the Day. Reached from anywhere on the band's
    surface, as every other item of that menu is.

259. **That submenu STAYS OPEN on a toggle, following decision 217.** Julien's
    first answer was toggle-and-close; raised as an inconsistency with slice
    1 — where a multi-valued submenu stays open so several can be ticked in
    one visit — and settled the other way. Hiding three Tracks on a Day is the
    same shape as ticking three Responsibles on an activity, and the machinery
    exists and is tested.

258. **The hatched hidden-Track marker (notes 27) ships here.** A small hatched
    cell at the end of that Day's Track row carrying the hidden label,
    **header-only so it adds no column** — a header-only column would
    desynchronise the band from the body. The submenu tells you *if you go
    looking*; the marker is what makes you look. The case that decides it is
    the file sent to a co-leader: a narrow Wednesday, nothing saying why, and
    the activities still on that Track invisible. Hidden Tracks remain
    non-drop-targets, as 27 settled.

## Days

257. **The phantom Day ships, and Days are added and removed only at the
    ENDS.** A narrow one-column grey Day before and after the planning, each
    carrying a `+`, as notes 34 designed and notes 84 deferred. The band's menu
    carries « ajouter un jour » and « supprimer un jour », each a submenu
    offering the beginning or the end. **No inserting or deleting in the
    middle**, by decision — so `removeDay` is never called on a middle Day and
    `insertDay` only ever at 0 or `days.length`.

    It is edit-mode only, forced by the graded invariant: `show ≡ print` is
    strict. A click on the `+` adds; it is not a drop target in this slice.

    **The integration hazard, and it is the sharpest in the slice:** notes 34
    says a phantom Day « occupies a column », and notes 35 forbids an
    affordance from changing the `column` of anything the document contains.
    Both can only be true if the phantom lives in a **field of its own** and
    never enters `columns` — otherwise every real column index shifts by one
    and the strict mode test fails. Worse, slice 2 measures the *rendered*
    column edges: a phantom column present in the grid template would be
    measured like any other and put `columnAt` off by one, which would land
    every drag one column wrong whenever a phantom is on screen. So the
    painter must prepend or append it to the template **and** slice 2's
    measurement must skip it, and a test must pin that: with a phantom at each
    end, a point over the first real column still resolves to column 0.

250. **« Add a Day before » moves the camp's start date back a day**, so every
    existing Day keeps its date and the new Day takes the day before.
    `insertDay(doc, 0)` deliberately leaves `startDate` alone — its docstring
    says the Days after it shift one day later « by construction, since a date
    is a position » — so inserting at the front today re-dates the whole camp,
    and Monday's activities become Tuesday's. That is not what the words mean.

    Two model calls, in one mutation and **one undo entry**, or undo would
    leave the camp re-dated. Numbering is already safe:
    `Numbering.anchorDayId` exists « so pre-camp Days don't shift every
    number », so a Category anchored on the old first Day keeps counting from
    it and the new Day numbers as -1.

251. **Removing a Day that is not empty warns with the COUNT of its
    activities.** The model cascades and hands the decision here: « Cascading
    rather than refusing keeps the document valid by construction; a UI that
    wants to warn counts the activities first. » Undo is a safety net only for
    someone who notices, and deleting a Day you believed was empty loses an
    afternoon silently — the exact failure the autosave slice was built to
    prevent, reintroduced by a menu item. An empty Day goes without a word; a
    warning on every Day would train people to click through it.

## The menus

266. **Two menus, each built from its target.**

    - **The corner's** (the row-labels column) is **fields only**: « add a Day
      field » and « add a Track field » everywhere, plus — on a specific row's
      label — rename, change the type, remove, move up, move down.
    - **The band's** (the cells' surface: the date row, the Track row, every
      field cell) is **the same everywhere**: the date format, the Track
      hide/show submenu, « Modifier les colonnes… », and the Day items of 257.

267. **The band's menu carries the Day items**, which Julien's final list
    omitted while saying « if I don't forget anything ». 257 was explicit and
    detailed, so it governs; recorded here because the two answers differ and
    a later reader will otherwise wonder which won. The corner's menu does
    **not** carry them: it is fields only, which is the more specific of his
    two statements and the later one.

    Both come from one function built on the target, the shape `menuFor`
    already has for the grid — an activity and an empty slot producing
    different lists from one place. The component needs nothing new; it takes
    items and an anchor and knows nothing of the grid, which is what notes 54
    required.

## What the model gains

268. Five additions, all small, listed so the first ticket is not a
    discovery exercise:
    - **a field's type can change** (252), dropping its values;
    - **a field moves within its list** (263);
    - **`addTrack` takes a position** (261's add button inserts, and the
      dialog's order is the camp's order);
    - **Tracks reorder** — no `moveTrack` exists (261);
    - **a Day is added at the beginning** as one mutation that also moves
      `startDate` (250).

    Everything else this slice needs is already there and tested.

## Decided now, built later

| Later | Carries |
|---|---|
| The ruban | the planning's start date as a labelled field (255); mirroring the grid slice's two settings |
| Planning fields | 249 — place, chaplain, theme, edited in the metadata block |
| Edit-mode affordances | the drop hints notes 34 designed alongside the phantom Day; the phantom as a drop target (257) |
| The three dedicated editors | a Responsible minted from a header cell has no name either (247) |
| The shortcut sheet | Tab-along-the-row joins the one bindings table (265) |
