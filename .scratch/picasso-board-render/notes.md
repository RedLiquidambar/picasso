Status: resolved — specs written 2026-09-26

# Board render + flexible model — decisions so far

Running record of the /grill-with-docs session that precedes two specs:
a flexible-model slice, then the Board render slice. Not a spec: a log, so a
later session doesn't re-litigate what is already settled. Confirmed points
move to `docs/DECISIONS.md` / `CONTEXT.md` when their slice is written.

## Settled

1. **The render slice is read-only.** No drag/drop, no click-to-edit, no
   print path, no phone breakpoint. A dev path to load a realistic planning
   is allowed so there is something worth judging on screen.
2. **One continuous grid.** Time vertical, every Day side by side
   horizontally, sticky time axis + sticky header band, horizontal scroll —
   the shape of the Excel files being replaced, because the cross-day read
   is the point.
3. **Vocabulary: Board / Chrome / Mode.** The *Board* is the printable
   document view (time axis, header band, columns, activity boxes, plus the
   legend / responsibles / metadata blocks). *Chrome* is everything that
   never prints (toolbar, panels, dialogs). *Mode* (show/edit/phone) is one
   input to both, never document data.
4. **The shared seam is the layout, not the rendering.** A pure
   `layoutBoard(doc, viewOptions)` emits gridlines, columns, boxes (in
   MINUTES and column indices, never pixels), header rows, blocks, and
   out-of-bounds activities — testable in node under the existing no-DOM
   tsconfig. Each surface (editor / phone / print) multiplies by its own
   scale. `docs/architecture.md` §4 to be corrected: it currently promises
   one shared `render.ts` model→DOM.
5. **HTML, not canvas.** Absolutely-positioned boxes in a CSS-grid chrome.
   Decisive: the PDF comes from the browser print dialog, and a canvas
   prints as a bitmap (no vector text, no page breaks). Also text wrapping,
   Ctrl+F, copy/paste, screen readers, pointer-event dragging. ADR to write.
6. **Header fields are typed definitions at planning level**, with values
   keyed by definition id on each Day / Track. One definition = one stable
   header row with one label across all Days. `target: "day" | "track"` is
   what settles "is the chef de jour per day or per track" — the same
   concept, declared either way per planning. A day-level cell spans its
   day's tracks. Field `type` is a CLOSED set with known rendering
   (`text`, `responsible`, … ), never open key/value.
7. **A field with no value still occupies its row**, so the band's height
   and the overall layout stay stable across Days (e.g. a "pre-camp" Day
   that uses few of them).
8. **A Track always has a label field, which may be empty** — no derived or
   per-Day track name (see point 39 for when the row is drawn).
9. **Numbering is a property of the Category**, chosen from a closed set of
   strategies (none / per-day-per-category / planning-wide-per-category).
   **No per-activity override**: a forgotten override makes a wrong number
   invisible. A category that isn't auto-numbered shows the label as typed.
10. **Responsibles and their teams are one list** — an entry with `members`
    IS a team (`EThème` / `Équipe Thème` / members), matching both the
    Excel files and CONTEXT.md's existing "a person (or team)".
    `initial` → **`abbrev`** (customisable: `EThème`, `CdJ` aren't
    initials), plus an optional `role` (the `Rôle de Camp` column, which
    prints). Free renames now; frozen after the first release.
11. **Participant teams (patrouilles) are a SEPARATE container** from
    responsibles: a name, no people attached.
12. **Model slice first, Board slice second** — the Board's header band and
    prefix rendering are defined by the model, so building it first means
    writing the band twice.

13. **Display preferences are SPLIT by ownership.** Document-owned *layout
    intent* (block placement, print-on-every-page, paper size) lives in an
    additive optional `view` block — a co-leader opening the file must see
    the picasso as designed, and the PDF must not depend on who prints it.
    Reader-local *comfort* (zoom, scroll position, theme, collapsed panels)
    stays in `localStorage` under the `picasso-*` convention, as
    PLATFORM.md §4 already requires for selection/zoom.
14. **Legend / responsibles / metadata are Board blocks**, laid out by the
    same function and printed with the Board — the test is "does it appear
    on the printed picasso?". Each has `show`, `place`
    (`top|bottom|left|right`, which IMPLIES orientation — side = vertical
    list, top/bottom = horizontal strip) and `printOn`
    (`first-page|every-page|none`).
15. **Planning metadata reuses the header-field mechanism** with a third
    `target: "planning"`. Place / coach / theme ship as default definitions
    in a fresh planning — renameable and removable rather than privileged.
    `title` stays a real top-level field (the kernel needs it for the
    filename and `<title>`).
16. **`AC 7.A` and `AdA 11.101` are out of scope** — seen once, in one file.
    A user wanting a custom marker types it into the activity's own text.
17. **A Category carries a numbering strategy** chosen from a closed set,
    plus a dedicated `number` field on the Activity (max 8 chars) used by
    the `free` strategy — kept out of the label so the Board and the PDF
    can align it.
18. **REVERSAL — Tracks are created at planning ("Camp") level, not per
    Day.** Each Day chooses which tracks it shows (all visible by
    default); there is always at least one Track; `Track.label` always
    exists. This overturns the `CONTEXT.md` Track entry ("no identity that
    carries across Days") while preserving the observation that justified
    it (a hike day showing one track, a base-camp day three — now a
    visibility choice). Why it is better: the real files reuse the same
    `1B`/`2B`/`3B` across twelve days, which the per-Day model cannot know
    are the same patrol — so moving an activity from Monday to Tuesday
    could not preserve its track.
19. **An Activity with no track is a common activity**: it displays across
    the whole width of its Day, above the other activities.
20. **Numbering is anchored to a "first day"** declared on the planning, so
    pre-camp Days do not shift every ordinal. Pre-camp is an ordinary Day —
    no Section concept, no visual distinction.
21. **A Track can opt into dedicated activity numbering.**
22. **Teams stay simple**: a name only, no people, assignable to an Activity
    (the Sunday dishes to "Lynx", Monday's to "Grizzly"). Distinct from
    Responsibles and their sector/teams (settled point 10). Side
    functionality — not to be over-designed.

23. **Camp is a synonym for the planning root** — vocabulary, not a
    container. One file, one camp.
24. **A Day stores the ids of the Tracks it HIDES** (absent/empty = all
    visible), so a newly created Track appears everywhere by default. **No
    per-Day label override** on a Track: one track, one name, everywhere.
25. **Hiding a Track on a Day keeps its activities** — invisible, not
    deleted, and NOT a validation problem. The UI warns with a count.
    (Deleting a Track at planning level is the different case: that one
    cascades to its activities, since nothing could ever show them again.)
26. **A common activity draws as a full-width band, and per-track
    activities overlapping it in time draw ON TOP, inset** — nothing can
    ever be hidden underneath. `layoutBoard` emits it with no column and a
    day span.
27. **Header fields own their values** (reversing the earlier "values on the
    Day" shape): two lists at planning level, one for Day fields and one
    for Track fields, each field carrying its own values keyed by the Day
    (and, for a Track field, the Track). The band then draws one field =
    one row, and missing values are simply empty cells.
28. **REVERSAL — no `number` field on an Activity.** A Category's numbering
    is either automatic or absent; a hand-made number is typed into the
    activity's own name. Nothing is lost when an activity changes category.
    This overturns point 17.
29. **Category = `{ id, name, color, prefix, numberingStrategy }`**, with
    `prefix` and `numberingStrategy` allowed to be empty — which is what
    covers both "no number" and "the user numbers it himself in the name".
    `id` stays an opaque slug; `prefix` is the editable display text.
30. **The numbering anchor lives on the Category**, as a reference to a Day
    id, falling back to the first Day of the planning. An activity before
    its category's anchor is user error and displays a negative number (or
    a reversed letter), not a blank.
31. **Whether a category numbers per Day or per Track also lives on the
    Category.** A common activity is numbered against the first VISIBLE
    Track of its Day when its category numbers per Track.
32. **A planning is created with a number of Days and an optional start
    date** — optional because a generic, undated planning is a real case.
    Days are an ordered list; their order is what says which day is when.
    Days can be inserted before, between or after existing ones. Changing
    the start date updates the other Days' dates, never their ids.

33. **A header field is `{ id, type, name, content }`** — an id so a rename
    isn't a delete-plus-create to undo or to the CRDT, a `type` from a
    closed set (`text` | `responsible` | `team`) so a person renders as a
    person and validates as a reference, and `content` as a **map** keyed by
    `dayId` (Day fields) or `dayId` + `trackId` (Track fields). A map rather
    than a list because a list can hold two values for the same day and say
    nothing about which wins — which is precisely what two laptops editing
    Tuesday will produce once sync is on.
34. **A Track's name needs no per-day scope mechanism**: the patrol name IS
    the Track's label, common to every Day by construction. There is no
    "constant track field".
35. **REVERSAL — a Day has no date of its own.** The planning carries an
    optional start date; every Day's date is **derived** from it plus the
    Day's position. A picasso covers consecutive days only, and pre-camp is
    always the days immediately before. (Masking a whole day may come
    later.) This overturns "the only field that stays all the time is the
    date of the day" — inserting a Day now shifts the ones after it with no
    bulk rewrite, and an undated planning is simply one with no start date.
36. **The date display is a format choice** — `dd/mm/yyyy`,
    `Monday dd mmmm`, `day N`, `Monday`. With no start date the formatting
    assumes the start of the week and hides the day and month numbers.
37. **A new planning can be almost empty.** No seeded categories: the real
    flow is "start a new planning from this one as a template", so the
    content comes from the previous camp. A template mechanism is its own
    later slice.
38. **The single Track is hidden when there is only one** — no track header
    row for a planning that doesn't use parallel timelines.

39. **The row rule, general:** if an element needs a row to display
    something, that row appears for **every** Day — even when only one Day
    fills it. Applied to track names: the row is omitted only when the
    planning has a single Track AND its label is empty; otherwise it is
    always drawn. This is what keeps the band's height constant across the
    whole board, so the grid lines up horizontally.
40. **No `Day.label`, and nothing seeded to replace it.** A Day is
    `{ id, hiddenTrackIds? }`; the column is headed by its derived date, and
    anything more is a Day field the user chooses to add.
41. **The date format lives in the document** (`view.dateFormat`) — what
    matters is that the choice is per document and identical for everyone
    who opens it. **No start weekday**: an undated planning treats day 1 as
    a Monday, for now.
42. **Time bounds stay planning-wide** (`startTime` / `endTime` /
    `slotMinutes`). One axis for the whole board is what makes the cross-day
    read work; a per-Day override would change the axis mid-scroll and
    implies the Section concept that was ruled out.

## Frontier: empty (2026-09-26)

Every branch of the grilling tree is visited, and the specs are written:

- `.scratch/picasso-flexible-model/spec.md` — the model slice (blocks the
  Board slice).
- `.scratch/picasso-board-render/spec.md` — the Board slice, beside this file.

Decisions recorded: six entries in `docs/DECISIONS.md` (2026-09-26) — tracks
to planning level, no Activity number field, derived dates, no Day label, the
document/reader split for display preferences, closed sets over an open
model — and `docs/adr/0001-board-en-html-pas-canvas.md`. `CONTEXT.md` gained
Day leader, Header field and Team, and had Day, Track, Activity and Category
rewritten.

Left for the implementation slices: rewriting `docs/format.md` (its skeleton
is wrong in most details now) and correcting `docs/architecture.md` §4 (it
promises one shared `render.ts` model→DOM).
