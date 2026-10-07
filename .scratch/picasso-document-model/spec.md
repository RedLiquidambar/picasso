Status: resolved — SUPERSEDED (2026-09-26)

# Picasso document model (`picasso/src/model.ts`)

> **Superseded by `.scratch/picasso-flexible-model/spec.md`.** This spec was
> built and shipped, and it describes the FIRST shape of `picasso/planning`.
> The 2026-09-26 design session reshaped the model substantially: Tracks moved
> from the Day to the planning, a Day lost its date and its label, header
> fields replaced fixed per-Day/per-Track information, numbering became a
> Category strategy, and teams arrived. Read this file as history — for the
> decisions it still explains (purity, ids as identity, additive tolerance,
> validation reporting every problem at once) — not as the shape to
> implement. Where the two disagree, the newer spec wins.

## Problem Statement

Julien currently builds "picasso" scout camp schedules by hand in Excel — a
process that's manually fiddly (spreadsheet columns faked for layout,
inconsistent color-as-category, no way to enforce identity or catch a
malformed sheet) and gives none of the target app's capabilities
(drag-and-drop editing, phone-mode viewing, PDF export, simultaneous
editing) anything to build on. There is currently no code representation of
a picasso planning at all — no schema, no way to create, validate, or
manipulate one. Without it, none of `picasso/`'s higher-level features have
a data layer to consume.

## Solution

Introduce the `picasso/planning` document model as a small, dependency-free,
pure module (`picasso/src/model.ts`) implementing the schema and decisions
settled in the 2026-09-06/07 domain-modeling session (`docs/format.md`,
`CONTEXT.md`, `docs/DECISIONS.md`): Days each holding their own independent
Tracks, Activities placed on a Track with optional multi-day span,
Category, and Responsible, a Category taxonomy that can drive an
automatically computed display prefix, an embedded Library of activity
presets, and a curated Responsibles list. The module sits on top of
`kernel/src/doc.ts`'s minimal document envelope (`docId`/`title`) and
exposes pure functions to create, validate, and manipulate a planning
document as plain, serializable data — with zero rendering/DOM/storage
concerns, so every future consumer (grid renderer, drag-and-drop editor,
phone-mode view, PDF export) reads and writes through this one layer.

## User Stories

1. As a leader building a camp schedule, I want to create a new empty
   picasso planning with a title, so that I have a starting document to
   fill in.
2. As a leader, I want to add a Day to the planning with a date and a
   label, so that the schedule reflects each day of camp.
3. As a leader, I want each Day to hold its own independent set of Tracks,
   so that a hike day can have a single track while a base-camp day has
   parallel tracks by patrol.
4. As a leader, I want to add, rename, and remove a Track within one
   specific Day without affecting any other Day's tracks, so that each
   day's structure stays independent.
5. As a leader, I want to place an Activity on a Track with a start time
   and an end time, so that I can lay out what happens when.
6. As a leader, I want to move or resize an existing Activity, so that I
   can adjust the schedule as plans change.
7. As a leader, I want two Activities to be allowed to occupy overlapping
   times within the same Track, so that I can represent parallel/optional
   activities.
8. As a leader, I want an Activity to optionally span past midnight into
   the next Day, so that I can represent overnight activities like a raid.
9. As a leader, I want to assign a Category to an Activity, so that it
   displays with a consistent color.
10. As a leader, I want some Categories (like AC, VC, SC) to automatically
    number their Activities ("AC 2.1") based on the day and their order
    within it, so that I never have to track or type that numbering by
    hand.
11. As a leader, I want that computed number to always reflect the current
    order and position of activities, so that it's never stale or
    requires manual correction.
12. As a leader, I want other Categories (like meals) to show my typed
    label exactly as written, with no computed prefix, so that simple
    activities aren't cluttered with numbering they don't need.
13. As a leader, I want a Library of reusable activity presets — a name, a
    default duration, and a default Category — so that I can prefill a
    typical activity ("SC Raid", "Déjeuner") without retyping its details
    every time.
14. As a leader, I want the Library to be embedded in the planning file
    itself rather than shared externally, so that a single file remains
    everything I need, with no account or backend involved.
15. As a leader, I want to maintain a curated list of Responsibles (an
    initial and a full name), so that I can assign who's leading each
    activity from a known set of people.
16. As a leader, I want to add a new Responsible on the fly while
    assigning one to an Activity, so that I don't have to stop and go
    somewhere else to register someone new.
17. As a leader, I want an Activity's responsible to reference a
    Responsible entry rather than store free text, so that renaming a
    person once updates every Activity that references them.
18. As a developer, I want the document format to stay additive-only, so
    that a planning file saved by an older version of the app still opens
    correctly in a newer one.
19. As a developer, I want every domain object (Day, Track, Activity,
    Category, Library entry, Responsible) to carry a stable id that's
    never regenerated or derived from content, so identity survives
    edits, moves, and future collaborative merges.
20. As a developer, I want a validation function that checks a loaded
    document against the `picasso/planning` invariants — structural shape
    and referential integrity of every `dayId`/`trackId`/`categoryId`/
    `responsibleId` — so that a malformed or hand-edited file fails
    predictably instead of corrupting the app at render time.
21. As a developer, I want a pure function that computes a numbered
    Category's display prefix for a given Activity without mutating or
    storing anything, so that the grid renderer, the phone-mode view, and
    the PDF export all share one source of truth for that computation.
22. As a developer, I want every mutation function (add/move/resize an
    Activity, add a Day/Track, etc.) to return a new document value
    rather than mutate its input in place, so that the model composes
    cleanly with the app's future undo/redo and CRDT sync layers without
    surprise aliasing.
23. As a developer, I want the model module to have zero dependency on the
    DOM, rendering, or storage, so that it can be unit-tested directly and
    reused unchanged by every consumer that's built later.

## Implementation Decisions

- New module `picasso/src/model.ts` (or a small `picasso/src/model/`
  directory if it grows) — pure TypeScript, no runtime dependency,
  exporting the `picasso/planning` document types and manipulation
  functions.
- The document root type extends `KernelDoc` (`kernel/src/doc.ts`:
  `docId`, `title`) plus `format: 'picasso/planning'`, `version: number`,
  `modified`, `grid`, `activities`, `categories`, `library`,
  `responsibles`, `theme`, `collab` (left as an opaque passthrough — not
  this spec's concern).
- Types: `Grid { startTime, endTime, slotMinutes, days: Day[] }`;
  `Day { id, date, label, tracks: Track[] }`; `Track { id, label }`;
  `Activity { id, dayId, trackId, start, end, endDayId?, label,
  categoryId?, responsibleId? }`; `Category { id, label, color, numbered:
  boolean }`; `LibraryEntry { id, label, categoryId,
  defaultDurationMinutes }`; `Responsible { id, initial, name }`.
- For a `numbered: true` Category, its `id` is the literal displayed
  prefix text (e.g. `"AC"`) — no separate code field.
- `computeActivityPrefix(doc, activityId): string | null` — pure
  function; returns `null` for non-numbered or uncategorized activities;
  otherwise `` `${category.id} ${dayOrdinal}.${sequenceInDayForCategory}` ``,
  where `dayOrdinal` is the 1-based index of the activity's `dayId` in
  `grid.days`, and `sequenceInDayForCategory` is the 1-based position of
  the activity among same-Category activities on that same `dayId` (not
  `endDayId`), sorted by `start`. Never persisted on the Activity — see
  `docs/DECISIONS.md` (2026-09-06) for why.
- Ids generated via `crypto.randomUUID()` — no external uuid dependency,
  consistent with `kernel/`'s no-dependency approach.
- Mutation functions (`createEmptyPlanning`, `addDay`, `addTrack`,
  `addActivity`, `moveActivity`, `resizeActivity`, `addLibraryEntry`,
  `addResponsible`, etc.) are pure: they take a document value and return
  a new one, never mutating their input in place.
- `validatePlanning(doc): ValidationResult` (or a throwing variant) checks:
  required top-level shape; `format`/`version` as expected (unknown/newer
  fields are tolerated, never rejected, per the additive-format
  invariant); every id unique within its collection; every reference
  (`dayId`, `trackId` — resolvable within that `dayId`'s Tracks,
  `endDayId`, `categoryId`, `responsibleId`) resolves to an existing
  object.
- Explicitly out of this module's concern: how a midnight-crossing
  Activity's `trackId` visually resolves on `endDayId` (flagged as an
  open implementation detail in `docs/format.md`) — the model just stores
  and validates the two day references; matching the Track on the far day
  is a rendering concern.
- No change to `kernel/` in this spec — `kernel/src/doc.ts`'s `KernelDoc`
  interface already structurally satisfies what this model needs. The
  `bento-*` → `picasso-*` internal rename (flagged in `CLAUDE.md`) is
  separate work, not a dependency of writing or testing this module.

## Testing Decisions

- Test only the public API of `picasso/src/model.ts` as a black box: given
  inputs (plain JSON documents / function arguments), assert on the
  returned plain data — never reach into private helpers or internal
  representation.
- No DOM, no IndexedDB, no kernel modules involved — these are plain
  synchronous functions on plain objects, testable with any JS test
  runner without a browser.
- Cover, per the user stories above: creating an empty planning; adding a
  Day/Track/Activity; two overlapping Activities in the same Track being
  allowed; a midnight-crossing Activity (`endDayId` set);
  `computeActivityPrefix` for both a numbered Category (including
  tie-break-by-start-time ordering, and activities added out of
  chronological order) and a non-numbered Category (plain label, no
  prefix); a Library entry prefilling an Activity's label/duration/
  Category; a Responsible added on the fly and then referenced by id;
  `validatePlanning` catching a dangling reference (e.g. a `categoryId`
  that doesn't exist) and duplicate ids.
- No prior-art test suite exists yet for `picasso/` (it doesn't exist) or
  for a comparable pure-data model in `kernel/`. The closest prior art is
  `kernel/`'s own style of small, focused, dependency-free modules (e.g.
  `doc.ts`) — this module's tests should mirror that in spirit: plain,
  direct assertions, nothing to mock.

## Out of Scope

- Rendering the grid, the drag-and-drop editor, phone mode, and PDF
  export — separate, undesigned pieces of work that will consume this
  model once it exists.
- Live collaboration wiring (`kernel/src/sync/`) — the CRDT engine
  already exists, but integrating it with this specific document shape is
  separate work.
- The `kernel/` internal rename (`bento-*` → `picasso-*` identifiers,
  `localStorage` keys, the `bento/enc` envelope name) — a prerequisite
  noted in `CLAUDE.md`, but mechanically independent of this model's
  types and functions.
- Icons on Library entries or Categories — explicitly decided against for
  v1 (see `CONTEXT.md`).
- Any UI for managing the Responsibles list or the Category legend — this
  spec only covers the data functions those UIs will call.
- Resolving which Track a midnight-crossing Activity visually continues
  on for its `endDayId` — flagged as an open rendering-time detail in
  `docs/format.md`, not part of this data-layer spec.

## Further Notes

- This spec is scoped to the seam confirmed with Julien: the model
  module's public API, pure functions on plain data — one seam that
  everything downstream will eventually depend on.
- Full rationale for every domain decision reflected here lives in
  `CONTEXT.md` (glossary) and `docs/DECISIONS.md` (the 2026-09-06
  numbering entry in particular); `docs/format.md` carries the current
  schema skeleton this model implements.
- Next natural specs, once this one is built and tested: the grid
  renderer, then the drag-and-drop editor — each scoped and spec'd
  separately when reached, not designed ahead of time.
