Status: ready-for-agent
Blocked by: ../picasso-flexible-model/spec.md

# The Board: rendering a picasso you can read

## Problem Statement

A Picasso file today opens onto a placeholder: its title, a one-line summary
("12 jours · 3 tracks · 187 activités") and a save button. The planning it
carries is invisible. Everything the product promises — reading a camp at a
glance, editing by dragging, consulting on a phone, printing a PDF — starts
with drawing the timetable, and nothing draws it.

The thing being replaced sets the bar. Julien's Excel picassos put time down
the left in fifteen-minute rows from 07:00 to 23:45, and lay every day of
camp out horizontally beside each other — twelve days, one to three patrol
timelines each, about thirty columns wide. That width is the point: you read
across to see that 2B is on a raid while 3B builds, and you read down to see
what happens at 14:00 everywhere. Above the grid sits a band of information
per day and per timeline (dates, patrol names, the Day leader, notes); beside
and below it, a colour legend, the responsibles list and the camp's metadata.
All of it prints.

There is a second, subtler problem. `docs/architecture.md` §4 promises one
shared `render.ts` feeding the editor, phone mode and the print export. Taken
literally that is the wrong seam: what those three genuinely share is the
*arithmetic* — which rectangle each activity occupies, how overlapping
activities split a timeline into lanes, where the gridlines fall, what number
a numbered Category computes. What they cannot share is the DOM, because the
editor wants elements it can hit-test and drag, the print path wants a
document written into an iframe with `@page` rules, and phone mode wants a
compressed variant. A shared DOM renderer would force phone and print to undo
decisions the editor's markup had already baked in.

## Solution

Split the rendering in two, and build only the first surface.

`layoutBoard(doc, viewOptions)` answers every geometric question as plain
data, with no DOM: the ordered columns (each a Day, and a Track of that Day),
the gridlines and which get a time label, one box per Activity expressed in
**minutes and column indices rather than pixels**, the header band as rows of
cells with the spans a Day-level value needs across its Day's Tracks, the
legend / responsibles / metadata blocks with their placement, and the
activities that fall outside the grid's own time bounds. Every hard part of
rendering lives here — lane assignment for overlapping activities, column
positions when Tuesday hides a Track, the computed number for each strategy
and scope, a common activity spanning its whole Day — and all of it is
testable in node, in the existing DOM-free TypeScript project, without a
browser.

A thin painter then turns that into HTML: absolutely-positioned boxes inside a
CSS-grid chrome, one multiplication from minutes to pixels. Phone mode later
multiplies by a smaller factor and stacks columns per Day; the print path
multiplies by a millimetre scale and slices the same columns into pages. Same
numbers, three multiplications.

This slice delivers the Board in show mode, read-only: a real timetable on
screen, in place of the placeholder panel, with a sticky time axis and a
sticky header band, horizontally scrollable across the whole camp. Nothing is
draggable, nothing is clickable, nothing prints yet.

## User Stories

1. As a leader, I want to open my picasso and see the timetable itself, so
   that the file shows me my camp rather than a summary of it.
2. As a leader, I want time to run down the left of the board in fifteen-minute
   steps, so that I read the day the way I always have.
3. As a leader, I want the hours labelled and the quarter-hours marked more
   lightly, so that I can find 14:00 without counting rows.
4. As a leader, I want every day of camp laid out side by side, so that I can
   read across and compare what the patrols are doing.
5. As a leader, I want the time axis to stay put as I scroll sideways, so that
   I never lose track of what hour I'm looking at.
6. As a leader, I want the header band to stay put as I scroll down, so that I
   always know which day and which timeline a column is.
7. As a leader, I want each day's columns visibly grouped as one day, so that
   twelve days read as twelve blocks rather than thirty loose columns.
8. As a leader, I want each activity drawn at its real time and duration, so
   that a ninety-minute activity looks twice as long as a forty-five-minute one.
9. As a leader, I want each activity to carry its Category's colour, so that I
   can see the shape of a day without reading it.
10. As a leader, I want a numbered activity to show its computed number before
    its name, so that "AC 6.2 Constructions" reads as it does in my Excel.
11. As a leader, I want a Category with no numbering to show exactly the name
    I typed, so that a meal isn't cluttered.
12. As a leader, I want an activity's responsible shown by their abbreviation,
    so that I can see who leads what without widening the column.
13. As a leader, I want an activity's participant team shown, so that I can
    see the Lynx have Sunday's dishes.
14. As a leader, I want two activities overlapping in time on one timeline to
    sit side by side, so that both stay readable.
15. As a leader, I want a common activity to span its whole day's width, so
    that a meal is drawn once across the camp rather than repeated.
16. As a leader, I want an activity on a timeline to draw on top of a common
    activity it overlaps, so that nothing is ever hidden underneath.
17. As a leader, I want long activity names to wrap inside their box, so that
    I don't need a second row to lay out text as I do in Excel.
18. As a leader, I want a Day's date shown in the format the document
    declares, so that everyone reading it sees the same thing.
19. As a leader, I want an undated planning to show "Jour 1", "Jour 2", so
    that a generic picasso is still readable.
20. As a leader, I want each of my Day fields drawn as its own row in the
    band, so that the Shabbat note and the Day leader are where I expect them.
21. As a leader, I want a field's row to exist on every day even when only one
    day fills it, so that the grid stays lined up across the board.
22. As a leader, I want a Day-level value to span its day's timelines, so that
    something true of the whole day isn't repeated per column.
23. As a leader, I want a field holding a Responsible to show that person, so
    that renaming them once changes every place they appear.
24. As a leader, I want the timeline names shown above their columns, so that
    I know which patrol I'm reading.
25. As a leader, I want no timeline-name row at all when my planning has a
    single unnamed timeline, so that a simple picasso stays simple.
26. As a leader, I want a day that hides a timeline to simply be narrower, so
    that a hike day sits naturally beside a base-camp day.
27. As a leader, I want a colour legend showing the Categories actually used,
    so that a reader can decode the board.
28. As a leader, I want the responsibles list shown with abbreviations, names
    and roles, so that the board explains who "JoS" is.
29. As a leader, I want my planning's metadata shown as a block, so that the
    theme, the place and the camp chief are on the board.
30. As a leader, I want each of those blocks placed where my document says —
    beside the grid as a vertical list, or below it as a horizontal strip — so
    that the layout is mine and travels with the file.
31. As a leader, I want to be told when an activity falls outside the board's
    time bounds, so that an activity at 06:00 on a board starting at 07:00
    isn't silently invisible.
32. As a leader, I want the board readable in light and dark, so that it
    follows the setting my system already has.
33. As a leader, I want a planning with no days yet to say so plainly, so that
    a new file doesn't look broken.
34. As a developer, I want all the board's geometry computed by one pure
    function, so that the hard parts are tested in node rather than looked at
    in a browser.
35. As a developer, I want that function to emit minutes and column indices
    rather than pixels, so that phone mode and the print path reuse it by
    changing one scale factor.
36. As a developer, I want the painter to be a thin, obvious pass over that
    data, so that what needs review by eye is small.
37. As a developer, I want the board rendered as HTML rather than canvas, so
    that the browser's own print dialog produces a PDF with selectable text.
38. As a developer, I want the Board to consume the model and nothing else, so
    that the editor, phone mode and print inherit one source of truth.
39. As a developer, I want the placeholder panel replaced rather than extended,
    so that no temporary scaffolding survives into the real app.
40. As a developer, I want a realistic planning loadable during development,
    so that the board can be judged against something the size of a real camp.

## Implementation Decisions

Vocabulary from `CONTEXT.md`; the 42-point decision log behind this spec is
`notes.md` beside this file. Depends on the flexible-model slice
(`.scratch/picasso-flexible-model/spec.md`) — the header band and the numbers
are defined by that shape, so building against today's model would mean
writing the band twice.

**Board, Chrome, Mode.** Three words settled during the grilling and used
throughout. The **Board** is the printable document view: time axis, header
band, columns, activity boxes, plus the legend, responsibles and metadata
blocks. **Chrome** is everything that never prints — toolbar, panels,
dialogs. **Mode** (show / edit / phone) is one input to both, never document
data. This slice builds the Board in show mode. No Chrome beyond the save
button that already exists.

**The seam is `layoutBoard(doc, viewOptions)`** — one new pure function,
living with the model in the DOM-free TypeScript project so the compiler
enforces its purity. It returns plain data: `columns` (ordered, each naming
its Day, its Track, and its Day's ordinal), `gridlines` (time plus whether it
carries a label), `boxes` (one per Activity: its column or a Day span for a
common activity, its lane and lane count, its offset and height **in
minutes**, its computed number, name, colour, responsible abbreviation, team),
`headerRows` (one per drawn field, cells carrying their column span),
`blocks` (legend, responsibles, metadata, each with placement) and
`outOfBounds`. `viewOptions` carries what the reader's surface decides — the
mode — while everything document-owned is read from the document's own `view`.

**Lane assignment** is the interesting computation: overlapping activities on
one Track share the column, splitting it into lanes. Greedy assignment over
activities sorted by start time, reusing a lane as soon as it is free, with
the lane count per column being the maximum concurrency reached. Overlaps are
legal by decision, so this path is ordinary, not exceptional.

**Common activities** are emitted as a box spanning their Day's visible
columns, and per-track boxes overlapping them in time are drawn on top,
inset — so nothing can ever be hidden underneath. In the ordinary case
(nothing else at that time) it looks like a plain full-width band.

**The row rule**, applied to the whole band: if an element needs a row, that
row is drawn for **every** Day, even when one Day fills it. The only omission
is the timeline-name row when the planning has a single Track whose label is
empty. This is what keeps the band's height constant so the grid lines up.

**HTML, not canvas** — see the ADR. Absolutely-positioned boxes inside a
CSS-grid chrome; the painter's only arithmetic is minutes × pixels-per-minute.
System fonts only, as the existing stylesheet requires: the file must open
from a USB stick with no network.

**Sticky axis and band** via CSS sticky positioning rather than a scroll
listener, so the board stays smooth and the print path inherits nothing to
undo.

**The placeholder panel in the runtime entry is replaced**, not extended. The
save button, the ⌘S handler, the validation-problem panel and the
pristine-capture ordering all stay exactly as they are; the mounted content
becomes the Board. Everything the Board mounts keeps carrying the transient
marker, so no editing state can reach a saved file.

**A development path** to load a realistic planning — a planning the size of
Julien's 2026 camp, built in code or read from a JSON file at build time,
behind a flag and absent from a released file. Judging column density, band
height and legibility needs a real camp, not three test activities.

**`docs/architecture.md` §4 is corrected in this slice**: it currently
promises one shared `render.ts` model→DOM. The shared thing is the *layout*;
the rendering is per surface.

## Testing Decisions

A good test here calls `layoutBoard` with a document and asserts on the plain
data it returns — column order, lane numbers, minute offsets, header cell
spans, computed numbers, out-of-bounds entries. Never on markup, never on
pixels, never on private helpers. This is the same black-box discipline as the
existing model tests, and the same runner: `tsx --test`, no browser, nothing
to mock. The prior art is `picasso/tests/model.test.ts`.

Coverage to reach: column order across Days and Tracks, including a Day that
hides a Track and a Day that hides all but one; a Track added at planning
level appearing in every Day's columns; gridlines across the declared bounds
with hour labels at the right rows and a non-default `slotMinutes`; an
activity's minute offset and height derived from its times, not its position
in the list; two, three and four overlapping activities on one Track
resolving to the right lane counts, including the case where a later activity
reuses a freed lane; a common activity spanning exactly its Day's visible
columns; a per-track activity overlapping a common one being marked to draw
on top; computed numbers for each strategy and scope reaching the boxes,
including a common activity numbered against the first visible Track; the
header band's rows existing for every Day when one Day fills them; a Day-level
cell spanning its Day's Tracks and a Track-level cell not; the timeline-name
row omitted only for a single unnamed Track; a `responsible` field value
rendered as that person's abbreviation and a dangling one not crashing the
layout; the legend listing only Categories actually used; blocks carrying the
placement the document declares; an activity starting before or ending after
the grid's bounds reported in `outOfBounds` rather than silently clipped; and
an empty planning (no days) producing an empty but well-formed result.

The painter is verified in a real browser, per CLAUDE.md's bar — the built
single file opened from disk, at the size of a real camp, in light and dark,
scrolled both ways. It gets no test seam by design: it is a thin pass whose
failures are visual, and asserting on its markup would freeze decisions that
phone mode and the print path will want to change.

## Out of Scope

- Editing of any kind: drag-and-drop, edge-resizing, click-to-select,
  inline renaming, the library panel, the responsibles screen, the category
  editor, the field-management UI.
- The print/PDF path, page breaking, `@page` sizing — a later slice that
  consumes the same layout.
- Phone mode: no breakpoint, no compressed variant, no touch affordances.
- Chrome: toolbar, menus, mode switching between show and edit.
- Live-collaboration wiring and presence on the grid.
- Zoom, scroll-position memory and any other reader-local comfort in
  `localStorage`.
- Virtualisation or other performance work: a real camp is a few hundred
  boxes, and HTML handles that without help.
- Anything that would change the document — this slice only reads it.

## Further Notes

The reason for insisting on the pure/painter split is not testing dogma,
it's that two of the three consumers of this geometry don't exist yet. If the
first consumer's DOM *is* the shared artefact, phone mode and print inherit
its assumptions; if the shared artefact is minutes and column indices, they
inherit arithmetic that was already right.

Worth knowing while building: in the real 2026 file the common-activity cases
are `Dîner`, `Tâches` and `Réveil`, repeated identically across every
timeline — exactly what common activities remove — and one row has a `Test`
on a single timeline while the others are at lunch, so the overlap case in
story 16 is real, not hypothetical.
