Status: resolved — spec and tickets written 2026-10-07 (spec.md, issues/)

# Editing foundation — decisions

Running record of the /grill-me session that precedes the editing slices.
Not a spec: a log, so a later session doesn't re-litigate what is already
settled. Confirmed points move to `docs/DECISIONS.md` / `CONTEXT.md` when
their slice is written.

Read `.scratch/picasso-board-render/notes.md` first — it settles the Board,
the vocabulary (Board / Chrome / Mode) and the layout seam this builds on.

## State of the ground when this session started

- `model/mutations.ts` is already complete and **pure**: `moveActivity`
  (time/track/day, any subset), `resizeActivity`, `addActivity`,
  `addActivityFromLibrary`, `insertDay`/`removeDay`, `hideTrack`/`showTrack`,
  the responsibles/teams/categories set. Every one returns a NEW document.
  The editor needs no new model code to move a box.
- `board/paint.ts` rebuilds the whole board from a `BoardLayout` and stamps
  **no ids** on the DOM. Columns are CSS grid columns sized by
  `--board-col-width`; the vertical scale is a private
  `const PX_PER_MINUTE = 1.2`.
- `kernel/src/sync/session.ts`'s `HostStore` is `{ doc, commit(fn), on, emit,
  setDirty }` — it diffs `doc` against a shadow and applies remote ops in
  place, and its element keys are `slideId + U+001F + elementId`. It is
  slide-shaped: it needs a Picasso adapter whatever the store looks like.
- `main.ts` holds a deliberate non-store (`Mounted { doc, save }`), and says
  so in a comment. `architecture.md` §4 names a `store.ts` that doesn't exist.

## Settled

### The store

1. **Snapshot store, not a mutable document.** `store.doc` is replaced
   wholesale by whatever a pure mutation returns. The mutations are already
   pure and tested, so this costs nothing; the mutable alternative costs
   rewriting 560 lines and buys nothing for the CRDT, which needs an adapter
   either way — and a `diff(prev, next)` adapter over snapshots is the only
   one that can also serve undo.
2. **`store.ts` lives in the DOM-free project** — doc + selection + undo is
   arithmetic over snapshots, nothing in it needs a `window`, so it is
   testable under node like the model and the layout.
3. **`subscribe(fn)`, not `on(event, fn)`/`emit(event)`.** One kind of
   notification, full repaint. The kernel's string events are Bento's app's
   vocabulary (`'doc'`, `'tree'`, `'page'`); the CRDT adapter can present
   that face when it exists.
4. **The store replaces `Mounted`** in `main.ts`.

### Undo

5. **Session-only.** Nothing is written to the file; you can only undo what
   you did since opening it.
6. **One entry per committed gesture, no time coalescing.** A drag is one
   entry however many `pointermove`s it took — only the drop commits. An
   inline edit is one entry from Enter to Enter, even across several fields.
   A multi-selection move/copy/delete is one entry, not N.
7. **Each entry carries the selection before and after**, so undo puts you
   back looking at the thing that changed.
8. **Dirty is `position !== savedPosition` in the undo stack**, not a boolean.
   So undoing back past the save point marks the document clean again, which
   is the truth. It cannot be object identity: `savePlanning` stamps
   `modified`, so the saved document is never reference-equal to the one
   being edited.
9. **Stack capped at 100 entries.** Snapshots share structure so it is
   cheap, but a cap costs one line and removes the question.

### Selection

10. **Selection is an array from day one**, reader-local, never document
    data — even while the foundation only ever puts one id in it. Multi-select
    is later a UI change, not a store change.
11. **Multi-selection exists for move-as-a-block, copy and delete** — never
    for resizing.
12. **Built with: ctrl/⌘-click (element-wise), shift-click (a range),
    shift-drag (lasso).** Plain drag on empty grid is reserved for creating.
13. **A shift-click range is vertical, within ONE Track column, common
    activities excluded** — every activity of that column whose span falls in
    the time span between the two clicks. Not a rectangle across columns.
14. **A shift-click in a different column is treated as a plain click**:
    it selects that one and becomes the new anchor. Silence would read as
    broken; inventing an anchor the user never set is worse.
15. **A selected activity shows a ring and a soft glow — BLUE in the light
    theme, WHITE in the dark one — and is barely darkened** (amended
    2026-10-07). Each theme keeps the hue that stands out against its own
    background: the blue that carries a light board is swallowed by a dark
    one. The first build used a thick near-black ring plus a real darkening,
    as first specified; in light mode that read as a mourning border on the
    soft Category colours and muddied the colour it sat on. Neither hue
    appears in a Category palette, so "selected" can never be read as "this
    is its colour", and it is the GLOW that carries the emphasis rather than
    any change to the box's own fill. Note this is one of the few places
    where a token is NOT simply re-valued per theme but changes role — the
    stylesheet must define `--sel` in both blocks, never derive one from the
    other.

### Gestures

16. **Hand-rolled Pointer Events — NOT Moveable + Selecto.** Reverses
    `architecture.md` §5. That section plans the two libraries and then
    spends itself describing how to turn almost all of Moveable off (only
    `n`/`s` handles, no rotation, no free width, its pixel snapping replaced
    by our own grid snapping). Columns are *categorical*, not continuous —
    you snap to a Track, you don't slide between two. Picasso's promise is
    one self-contained file and `kernel/` has zero dependencies.
17. **A pure `drag.ts` state machine** (`begin(metrics, grab)` →
    `update(point, modifiers)` → a `DragIntent`) in the DOM-free project,
    with a thin DOM adapter that only feeds it events and applies its output.
    Every interesting case — crossing the threshold, clamping at the last
    hour, the modifier flipping mid-drag, the group clamp, the binary
    whole-day flip — is then a node test.
18. **8 CSS pixels decides intent** (click vs drag) — confirmed by hand at
    the prototype against 4 and 12. Absolute, never scaled with zoom: it is a
    property of the hand, not of the grid — at a zoom where a slot is 6px, a
    scaled threshold would turn a tremor into an activity. (Touch wants
    10–12px; that is phone mode's problem.)
19. **One slot is the minimum DURATION** of anything created, in minutes,
    applied after the fact. A short drag at a coarse zoom still produces a
    one-slot activity, not a 3-minute one.
20. **Ctrl-drag copies** (Alt accepted as an alias). Alt was the first
    choice and it is the wrong one here: on Linux the window manager takes
    Alt-drag before the page ever sees it, and in the prototype Alt simply
    did not work. The modifier is read LIVE, so the decision can change
    mid-drag; the clone shows a `+`. The copy carries label, Category,
    Responsible and Team, gets a fresh id, and lands selected.
21. **An activity moves between Tracks and Days, not only in time.**
22. ~~The real box moves, snapped, during a drag.~~ **REVERSED at the
    prototype (2026-10-07): a clone follows the pointer FREELY and a snapped
    outline shows where it lands.** Felt, not argued: the free clone is what
    reads as direct manipulation, and the outline carries the honesty the
    snapped box was supposed to carry. My "a box that follows the finger and
    lands elsewhere lies" was wrong — the outline is never ambiguous, and the
    sticky box is what feels wrong under the hand. See (74).
23. **Clamp what has an obvious clamp, and show the clamped result in the
    preview.** A move dragged past the last hour lands with its end at the
    grid's end, duration preserved; a resize shrunk to nothing stops at one
    slot. Refuse only what cannot be clamped.
24. **A multi-selection moves rigidly and clamps AS A WHOLE.** If any member
    would pass the last hour the whole group stops. Clamping members
    independently would silently deform the block.
25. **Edge autoscroll during a drag** (~40px zone, speed proportional to
    depth, both axes). Without it the tracer bullet — drag from Day 2 to
    Day 9 — only works on small camps.
26. **Any interruption reverts, never commits**: Escape, `pointercancel`,
    `lostpointercapture`, window blur. Nothing is pushed onto the undo
    stack. A revert is free: it is "repaint from the unchanged store".
27. **The hidden-Track marker is variant B: a small hatched cell at the end
    of the Day's Track row**, carrying the hidden label. Chosen at the
    prototype over a pill in the Day header (A) and a hatched tab at the
    Day's edge (C) — C proved nearly invisible. It is header-only and adds no
    column, so it must be placed INSIDE the Day's existing header span rather
    than as an extra grid column: the header and the body share one column
    template (`--board-columns`) and a header-only column would desynchronise
    them. **Hidden Tracks are not drop targets.** The model allows an activity on
    a hidden Track, but dropping into a column that then vanishes is how you
    lose an activity you just placed. Un-hide first. The "this Track is
    hidden" marker lives **in the header only** — no phantom column.
28. **Extend to the whole day is an edge drag on the left/right border**,
    with a binary snap at **0,3 of a column** (confirmed by hand; 0,5 and 0,8
    both ask for more travel than the gesture is worth). There is no "spans
    2 of 3 Tracks" — an Activity has a `trackId` or none. Dragging a band's edge inward demotes it onto the
    Track under the pointer: the same gesture in both directions, and the
    reverse is the one that genuinely needs a pointer to say *which* Track.
    Ships with resize, not with the tracer bullet — they share handle logic.
29. **Click on empty grid deselects. Plain drag on empty grid creates**
    (both drag directions legal, so dragging upward works).

### The inverse geometry

30. **A pure `board/hit.ts`**, taking explicit metrics (board rect, column
    width, px-per-minute) and answering `{ dayId, trackId, minutes }` snapped
    to `grid.slotMinutes`. The caller reads those metrics off the DOM **once
    per gesture**, not per move.
31. **The painter also stamps `data-activity-id`.** Identity and position are
    different questions: *what did I grab* is a DOM question
    (`closest('[data-activity-id]')`), *where would this land* is arithmetic.
32. **Why arithmetic and not `elementFromPoint` for the drop target**: the
    **grab offset**. Grab a box 40px from its left edge and the target is the
    pointer MINUS that offset — `elementFromPoint` at the pointer gives the
    wrong column the moment a box is wider than one column, which is every
    common activity. Probing at the corrected point needs the metrics anyway.
    Three more: dragging past the board's edge must clamp to the first/last
    column rather than return null (autoscroll needs it); **keyboard** moves
    have no pointer at all and need identical snap/clamp logic; and the whole
    thing becomes a node test instead of a browser one. It also costs one
    `getBoundingClientRect` per gesture instead of an `elementFromPoint` per
    move, which flushes layout.
33. **`boxRect(box, metrics)` is `hit.ts`'s counterpart** and replaces the
    scattered arithmetic in `paint.ts` — which is how we know the two
    directions agree.

### Modes

34. **`mode: 'show' | 'edit' | 'print'` comes back into `ViewOptions`.**
    Edit mode DOES change the layout: a grey phantom Day before and after the
    planning with a `+`, a hidden-Track marker in the header, drop hints.
    A phantom Day occupies a column and a marker occupies a row — that is
    geometry, not decoration, so `layoutBoard` has to know.
35. **The invariant, graded by how much it matters:** `show ≡ print` is
    **strict** (a test asserting `boxes`, `columns`, `gridlines`,
    `headerRows` identical); `edit ⊇ show` is **add-only** (affordances in
    their own fields — `phantomDays`, `hiddenTrackMarkers` — never changing
    the `offset`/`column`/`span`/`lane` of anything the document contains);
    **phone is exempt**. Graded deliberately: WYSIWYG is a promise about what
    prints, and letting the exempt case constrain the strict one would be
    backwards.
36. **Phone mode is NOT a fourth `mode` value, and will be its own
    `layoutDay(doc, dayId, options)`** beside `layoutBoard`, sharing the
    minute/column arithmetic. It targets a different usage — daily use during
    the camp: one Day at a time, swipe between Days, Day width relative to
    the screen, readability and practicality over fidelity to the editor.
    Adding `'phone'` to an enum nothing implements is how a mode gets
    half-honoured in six places.
37. **A mode must never override document-owned placement**
    (`view.blocks[*].place`, `printOn`) — otherwise the co-leader who put the
    legend on the right sees it somewhere else.
38. **A file always opens in show mode**, whatever was used last. It gets
    shared, and a stray drag on a file opened to consult is a corruption you
    save over later. The toggle is one visible control in the Chrome.
39. **The mode toggle goes in the existing bar in `main.ts`** — no `chrome/`
    module yet. When the second control arrives (the library panel) its shape
    will be obvious; one button doesn't justify guessing.

### Keyboard

40. **Held letters, not modifiers.** The obvious modifier choices are
    unusable: `Alt+Left/Right` is Back/Forward in every browser, `⌘+Left/Right`
    likewise on macOS, `Ctrl+Alt+arrow` switches workspace on most Linux
    desktops. A held letter sidesteps all of it and is self-describing.
41. **`D` (déplacer/drag), `E` (étendre/extend), `C` (copier/copy)** — not
    `M`: `M` is mnemonic in English only, and on both AZERTY and QWERTY it
    sits under the RIGHT hand, the same hand as the arrows. `D`/`E`/`C` are
    left-hand keys on both layouts and mnemonic in both languages.
42. **Held, not pressed as a prefix**, so a key repeat moves several slots.
43. **Bare arrows navigate the selection.** Up/Down: previous/next activity
    in the same column by start time. Left/Right: the activity in the
    adjacent column whose span is nearest in time to the current one's start
    (overlapping wins, ties to the earlier), **skipping empty columns** and
    continuing into the next Day. Nothing in that direction = selection stays.
44. **Common activities are on the Up/Down path, and are selectable from
    EVERY Track they cover** — though they are excluded from shift-ranges
    (13). Navigation is about reaching things; a range is about a coherent
    block.
44b. **The keyboard carries a COLUMN, not just a selected activity.** This
    is the piece the first round missed, and the prototype made it
    unavoidable: after ↓ lands on a common activity — which covers every
    Track — the next ↓ must come back to the Track you came FROM, not to an
    arbitrary one. So selection is `{ ids[], cursor: { dayId, trackId } }`.
    A click sets the cursor to the column clicked IN, which is also what makes
    "selectable from every Track" meaningful: clicking a band under 2B leaves
    the arrows on 2B. Left/Right moves the cursor; Up/Down never does.
45. **`D+arrow` moves** by one slot vertically, one column horizontally.
46. **`E` always talks about the END**: `E+Down` end +1 slot, `E+Up` end −1
    slot. **`E+Shift+Up`/`E+Shift+Down` move the start.**
47. **`E+Right` promotes to a common activity across the whole Day;
    `E+Left` demotes it** back onto the Track it was last on — the one case
    where the keyboard must remember what the pointer reads from the cursor.
    Nothing remembered (file just opened) = the Day's first visible Track.
48. **`C+arrow` copies ONCE per held `C`, then keeps moving that copy.**
    The naive reading — every arrow press is a copy — sows one activity per
    keystroke, which is not what the hand is asking for: holding `C` and
    pressing → four times means "put a copy four steps away", not "make four
    copies". Releasing `C` ends the session, so pressing it again makes a
    new copy. Each arrow press remains its own undo entry, consistent with
    (6); whether a whole held-key run should collapse into one entry is a
    micro-question left open.
48b. The concept "copy" is shared with Ctrl-drag; the keys differ because the
    input channels do, and there is no keyboard copy modifier that isn't
    Back/Forward.
49. **`N` creates**: a 1h activity immediately after the selected one, same
    Track, starting at its end, with the inline editor open on the name. The
    flow is `N`, type, Enter, `N`, type, Enter — which is how someone fills a
    Track from morning to evening without the mouse. Clamped at the grid's
    end, refused only if there is no room for one slot. **With nothing
    selected, `N` does nothing**: guessing a Day, a Track and an hour from an
    empty selection would place activities where nobody asked.
50. **Enter opens the inline editor; Tab cycles name → responsible →
    category; Up/Down changes a choice field; Enter validates.**
    **Escape reverts the whole inline session** and closes — the safe out has
    to be total, or you must remember which fields you already Tab'd past.
    **Team is NOT in the cycle** (right-click only).
51. **Typing filters Responsible, Up/Down moves among the matches.** Category
    stays pure Up/Down (a planning has a handful); its list includes a "no
    category" entry at one end, as does Responsible's.
52. **Delete/Backspace deletes, ⌘Z/Ctrl+Z undoes, ⌘⇧Z and Ctrl+Y redo,
    ⌘S saves** (already wired), Escape cancels a drag or clears the selection.
53. **Roving tabindex**: the grid is ONE tab stop, the selected box carries
    `tabindex="0"` and every other `-1`. Hundreds of tab stops would make Tab
    useless.

### Right-click

54. **One context-menu component taking a list of items and a target** — so
    it isn't built as a grid-only mechanism that has to be rewritten for the
    header. The native browser menu is suppressed on the board.
55. **Grid menu items**: create, edit name, edit category (submenu, the list),
    edit responsible, edit team, copy, cut, paste, delete, help. Plus
    **extend to whole day** — the only way to discover that gesture before the
    shortcut sheet exists.
56. **Right-click works on an empty slot too.**
57. **Right-click INSIDE an existing selection keeps it and the menu acts on
    all of it; OUTSIDE selects that one first.** The convention every file
    manager uses; silently dropping a selection you assembled is how you
    delete the wrong thing. Items that cannot apply to many (edit name, the
    category submenu) are hidden or disabled for a multi-selection.
58. **A right-click create lands on the Track under the pointer**, 1h from
    the clicked slot (snapped to `slotMinutes`), no responsible, no category
    — so it paints in the Board's neutral grey. Shortened rather than refused
    if 1h would pass the grid's end, down to one slot.
59. **There is no separate band area to click**, so right-click cannot
    distinguish "here on this Track" from "here across the Day". One creation
    rule, then promotion (28/47/55) — not two creation paths whose difference
    is invisible at the click site.

### The clipboard

60. **In-memory and same-document first.** Cross-file paste ("take last
    year's Thursday into this year") is the valuable case and the expensive
    one: a pasted activity references a Category, a Responsible and a Team
    the target document may not have.
61. **The clipboard payload is a document FRAGMENT from day one**, so it can
    travel later without a rewrite. When the system-clipboard slice comes:
    real JSON on the clipboard, and resolving references means matching a
    Category by name (else creating it) and leaving an unmatched Responsible
    unassigned rather than inventing a person.
62. **Cut removes immediately** — undo covers the mistake, and a "pending
    cut" that evaporates if you never paste is a state nobody tracks.
63. **⌘V pastes after the selected activity, same Track, at its end** — the
    same placement rule as `N`. Right-click paste uses the clicked slot.
    Nothing selected and no click: ⌘V does nothing.

### Unsaved work

64. **Dirty indicator + `beforeunload` guard in the foundation** — the dirty
    flag is a store concern (8) and cannot be retro-fitted cleanly.
65. **Autosave / crash recovery is the slice IMMEDIATELY after**, not
    deferred indefinitely. `kernel/src/autosave.ts` exists and is unwired;
    wiring it means a "restore what you lost?" prompt at boot, version
    pruning, and deciding what two copies of one file sharing a `docId` do.
    A single-file app where a crash costs an afternoon is the failure this
    product is supposed to not have.

### Process

66. **A throwaway prototype FIRST**, in
    `.scratch/picasso-editing-foundation/prototype/`: hard-coded fake data,
    no import from `picasso/src/`, so it cannot become the implementation.
    It covers the snapped drag at 15min/18px, two or three variants of the
    hidden-Track header marker, and the whole-day extend threshold (28).
    Outcome is notes in this tree, not code that ships — and it runs before
    the spec is written, so what it teaches lands in the spec rather than in
    a revision of it.
67. **The tracer bullet is drag-to-move** — between times, Tracks and Days.
    The only candidate that exercises the whole spine at once (grab →
    hit-test → snap → mutate → repaint → dirty → save → undo), and the
    gesture the product is about. Resize proves no column arithmetic;
    header-cell editing proves no geometry.

## Decided now, built later

The foundation slice implements **only** what the tracer bullet needs: the
store, undo/redo, selection-as-an-array (single in the UI), `drag.ts`,
`hit.ts`, `data-activity-id`, the mode toggle, dirty + `beforeunload`,
autoscroll, and the keys in 43/45/52. Everything below is **settled above and
built with its own feature** — the point of deciding it now is that it
constrains the gesture engine's and the store's shape, not that it ships
together.

| Later slice | Carries |
|---|---|
| Autosave / recovery | 65 |
| Resize + whole-day extend | 28, 46, 47 |
| Create | 29, 49, 58, 59 |
| Delete + multi-selection gestures | 11, 12, 13, 14, 24, 52 |
| Copy | 20, 48 |
| Inline editing | 50, 51 |
| Clipboard (in-document, then system) | 55, 60, 61, 62, 63 |
| Context menu | 54–59 |
| Header / time-axis context menus | 37 (grid-only today, by decision) |
| Top menu + shortcut sheet (`?`) | 40–53, read from ONE table so the sheet cannot drift from the bindings |
| Library panel | extract `chrome/` here (39) |
| Phone mode | 36 |
| Print / PDF | 35's strict half |
| Collaboration | 1, 3 — the CRDT adapter and `diff(prev, next)` |
| Template flow | — |

## The prototype — what it already taught (2026-10-05)

`prototype/index.html`, opened directly in a browser (no server, no build).
`prototype/index.html#selftest` runs nine synthetic-gesture checks and prints
the result in the readout bar — it exists because a headless browser cannot
drag, and a prototype handed over to be judged should at least be known to
run. Seven invented days, three Tracks, two of them hiding a Track; the
panel across the top switches preview style, step, slot height, both
thresholds and the three hidden-Track markers live.

Findings, before anyone has felt anything — these are constraints on the
spec, not matters of taste:

68. **A repaint during a gesture is impossible.** The dragged element holds
    the pointer capture; replacing it kills the drag at the next
    `pointermove`. So the preview can only be `transform` / CSS variables
    applied to the LIVE node, and only the commit repaints. This is (22)
    and (C) turning out to be forced rather than chosen, and it is a
    requirement on `drag.ts`'s output: it must be applicable to an existing
    node without rebuilding anything.
69. **The grab offset is handled by using DELTAS, not absolute pointer
    position.** The prototype never asks "what is under the pointer" for a
    move, only "how far has the pointer travelled since the grab" — which is
    what makes grabbing a box anywhere work. That is the concrete form of
    (32). The one place the absolute position IS the right question:
    demoting a band onto the Track under the pointer.
70. **Scroll during a gesture is absorbed arithmetically, not by re-reading
    the rect.** `metrics()` reads `getBoundingClientRect` once; every later
    point is `clientX + board.scrollLeft - originX`. So autoscroll never
    invalidates the metrics, which is what makes (30)'s "once per gesture"
    survive (25).
71. **Autoscroll must re-run the gesture update even when the pointer has
    not moved** — the grid moved under it. Without that the box freezes
    while the board slides beneath it.
72. **A band's horizontal step is the DAY's width, not a column's**, and a
    Day that hides a Track is narrower — so a band changes WIDTH when it
    changes Day. That is the one thing `transform` cannot preview, and the
    prototype has to set `gridColumn` instead. The spec must say that a
    shape-changing preview (band ⇄ timeline, and band across Days) is a
    separate case from a translating one.
73. **Dropping onto an occupied slot halves both boxes** for the whole
    overlap cluster, not just the overlapping minutes. That is what
    `board/lanes.ts` already does and it is correct — but it means a drop
    changes the width of an activity the user did not touch, which they
    should see in the preview and currently do not.

Judged by hand 2026-10-07, and what it changed:

74. **The preview is a FREE clone plus a snapped outline** — "libre +
    contour", chosen against the snapped box (22) and the dimmed-original
    ghost. The clone follows the pointer with no snapping at all; the dashed
    outline shows the landing place. This is the one decision of the whole
    session that an interview could not have reached: both arguments were
    sound, and the hand settled it.
75. **A copy drags the COPY; the original never moves.** The first build
    moved the original to the target and left the new one behind — the model
    was right and it read exactly backwards. So the floating clone IS what
    will be created, and the original stays put at full strength (it is
    dimmed only for a move). Same rule for `C+arrow`.
76. **The snap step is always `grid.slotMinutes`; the gridline density is a
    separate display setting** (15 / 30 / 60 min). They were one control and
    they are two concerns: you want to place activities on the quarter hour
    while only drawing the half hours. Snapping never follows what is drawn.
77. **Slot height (zoom) and gridline density are set by right-clicking the
    time axis** — which is the header/axis context menu already deferred in
    (37). Both are reader-local comfort (`localStorage`, notes 13 /
    PLATFORM §4), never document data: two leaders reading the same file at
    different zooms must still print the same picasso.
78. **Edge handles must be bigger than they look, and must reach OUTSIDE the
    box.** This was the one outright failure of the first build: resizing
    from the bottom edge was impossible and the side edges were nearly so.
    Aiming at a box's visible edge misses it by a pixel or two *outward*, and
    the gesture then became "click on empty grid", i.e. a deselection. The
    fix: real handle elements overflowing by 3px, thickness `3px + min(12px,
    30%)` vertically and `3px + min(14px, 25%)` horizontally so a one-slot
    activity still has a body to grab, and `ns-resize` / `ew-resize` cursors
    so the gesture announces itself on hover. The consequence for the
    painter: **an activity box cannot use `overflow: hidden`** — the handles
    would be clipped — so the text is clipped by an inner element instead.
79. **Moving an activity into a narrower Day keeps the current behaviour**:
    the box takes the width of the Day it lands on. (72) stands as a note
    about the preview, not as a problem to solve.

80. **The same "once per held key" rule is the shape to look for in every
    held-letter gesture**, not a special case of `C`: a held letter opens a
    SESSION, and the arrows inside it repeat an action on one target. `D`
    and `E` already behave that way for free because moving and extending
    are idempotent in target; `C` was the one that created a new target each
    time, which is what made the flaw visible.

Still open after this round, and small: the variant-B marker currently sits
*over* the last Track label of the Day rather than beside it. It reads, but
it is cramped — worth half an hour of CSS when the slice is built, not a
decision.

## Frontier: empty (2026-10-05, prototype judged 2026-10-07)

Every branch of the editing-foundation tree is visited and
[spec.md](spec.md) is written. The test seam it settles, checked with Julien
before writing: **one seam, the store** — tests drive `beginGesture` /
`pointerAt` / `commitGesture` and assert on the document that comes out, with
`hit.ts` and `drag.ts` reachable through it rather than tested apart.

Seven tickets in [issues/](issues/), in dependency order: two prefactors
(the painter's geometry, then edit mode with its invariant and toggle), then
selection, then the first edit by keyboard, then the drag, then autoscroll,
then the decisions. The keyboard move comes BEFORE the drag on purpose: it
exercises the whole spine with no pointer machinery in it, so the drag adds
only the pointer.

Not yet done:
- `docs/DECISIONS.md` entries — at minimum the Moveable/Selecto reversal
  (16), the snapshot store (1), the graded mode invariant (35), phone mode as
  its own entry point (36), held letters over modifiers (40/41), opening in
  show mode (38), the free-clone preview (74) and the snap-step/gridline
  split (76),
- `docs/architecture.md` §5 rewritten (it plans Moveable + Selecto) and §4's
  `editor/` line expanded to name `store.ts`, `board/hit.ts` and `drag.ts`,
- `CONTEXT.md`: the session added no domain nouns, but *selection*, *gesture*
  and *clipboard fragment* may deserve entries when the slices land.
