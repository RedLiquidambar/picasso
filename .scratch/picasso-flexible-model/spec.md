Status: ready-for-agent

# The flexible planning model (`picasso/planning`, second shape)

## Problem Statement

Julien's real picassos — five Excel files dépouillés during the
2026-09-06 and 2026-09-26 sessions — need things the current model cannot
hold, and hold some things in a shape that fights the way he actually works.

A camp reuses the same patrol timelines across every day: `1B`, `2B`, `3B`
appear in twelve consecutive day blocks. The current model gives each Day its
own private Tracks with no identity across Days, so nothing knows that
Tuesday's `2B` and Wednesday's `2B` are the same patrol — moving an activity
from one day to the next cannot keep it on the same timeline, and every Day
retypes the same three names.

The band above the grid carries information the model has no field for at
all: a Day leader per Track (`JoS - CC`, `AlR`), per-day notes (a `Shabbat`
row, an `AC/SC` row), and planning-wide metadata (theme, coach, place, dates,
camp chief). Julien cannot enumerate these in advance — "I don't know all the
ways to make a picasso" — so a fixed set of columns is the wrong answer
whatever set is chosen.

Numbering is one hardcoded rule (`AC 6.2`, day ordinal + rank within the day)
when the real files show several: per-day numbering for AC/SC/VC, a
camp-wide sequence for CDF, letters instead of digits, categories with no
number at all, and numbering that counts from the first day *of camp* while
the file also contains pre-camp days that must not shift every ordinal.

Dates are stored per Day, so moving a camp by one day means editing twelve
of them. Responsibles are keyed on an `initial`, but half the real entries
aren't initials (`EThème`, `CdJ`) and some are teams of leaders with members;
the `Rôle de Camp` column has nowhere to live. Participant teams — the Lynx
do Sunday's dishes, the Grizzlies Monday's — have no representation at all.

Nothing downstream can be built honestly on this: the Board would have to
invent a private shadow copy of the header-field mechanism, and would render
numbers that look right and are wrong.

## Solution

Reshape `picasso/planning` around one idea: **the planning declares the
structure once, and each Day says how much of it it uses.**

Tracks are created at planning level and available to every Day; a Day stores
only the ids of the Tracks it hides, so a new Track appears everywhere by
default and a hike day showing one timeline is a visibility choice rather
than a different structure. An Activity names the Track it sits on, or names
none — in which case it is a *common activity* concerning the whole Day.

Information the model cannot anticipate becomes **Header fields**: the
planning holds a list of Day fields, a list of Track fields and a list of
planning fields, each with a name, a type from a closed set the Board knows
how to draw (`text`, `responsible`, `team`), and its own values keyed by the
Day (and the Track). Adding "Chef de jour" is adding one field, and whether
it is per Day or per Track is answered by which list it is in — the same
concept, declared either way, per planning.

Numbering becomes a property of the Category: a display prefix, a strategy
from a closed set, the Day its count starts from, and whether it counts per
Day or per Track. Either a number is computed or there is none; a number
Picasso cannot compute is typed into the activity's own name, so changing an
activity's category can never lose data.

Dates are derived: the planning carries an optional start date and a Day's
date follows from its position, so a camp moves by editing one field and an
inserted Day shifts the ones after it. A planning with no start date is a
generic one.

Responsibles gain a customisable `abbrev`, an optional `role`, and optional
`members` that make an entry a team of leaders. Participant teams become
their own small collection — a name — that an Activity can be handed to.

## User Stories

1. As a leader, I want to create the Tracks of my camp once at planning
   level, so that I don't retype the same patrol names on every Day.
2. As a leader, I want every Day to show all the planning's Tracks by
   default, so that setting up a camp doesn't start with twelve identical
   choices.
3. As a leader, I want to hide a Track on a specific Day, so that a hike day
   showing one timeline sits in the same planning as a base-camp day showing
   three.
4. As a leader, I want hiding a Track on a Day to keep the activities already
   placed there, so that tidying a column never destroys an afternoon's work.
5. As a leader, I want to be told how many activities a Day will stop showing
   before I hide a Track, so that I can decide knowingly.
6. As a leader, I want to show a hidden Track again and find its activities
   as they were, so that hiding is reversible.
7. As a leader, I want deleting a Track at planning level to remove its
   activities, so that the document never keeps activities nothing could ever
   display.
8. As a leader, I want my planning to always have at least one Track, so that
   there is always somewhere to place an activity.
9. As a leader, I want a Track's name to be optional, so that a planning with
   a single timeline isn't forced to invent a label for it.
10. As a leader, I want an activity moved from one Day to another to stay on
    the same Track, so that a patrol's timeline survives rescheduling.
11. As a leader, I want to place an activity with no Track, so that something
    concerning the whole camp (a meal, a wake-up, tasks) is entered once
    instead of once per Track.
12. As a leader, I want to enter the number of days when I create a planning,
    so that the grid exists before I start filling it.
13. As a leader, I want to give my planning a start date, so that each Day
    shows a real calendar date.
14. As a leader, I want to change the start date and have every Day's date
    follow, so that moving a camp by a day is one edit rather than twelve.
15. As a leader, I want the Days' identities to survive a change of start
    date, so that every activity, field value and reference still points at
    the day it was written for.
16. As a leader, I want to create a planning with no date at all, so that a
    generic picasso can be reused as a model.
17. As a leader, I want to insert a Day before, between or after existing
    Days, so that a camp can grow at either end or in the middle.
18. As a leader, I want an inserted Day to shift the dates of the Days after
    it, so that the calendar stays coherent without a second edit.
19. As a leader, I want pre-camp days to be ordinary Days, so that I don't
    have to learn a second concept for the days before camp.
20. As a leader, I want to add a named field to the Days of my planning, so
    that I can record something the app never anticipated.
21. As a leader, I want to add a named field to the Tracks of my planning, so
    that I can record something per timeline per Day — a Day leader per
    patrol, for instance.
22. As a leader, I want to add a named field to the planning itself, so that
    the place, the coach, the theme and anything else I need are recorded.
23. As a leader, I want a field to hold a Responsible rather than free text,
    so that the person named as Day leader is the same entry as the person
    leading activities, and renaming them updates both.
24. As a leader, I want a field to hold a Team, so that a field can point at
    a participant team by name.
25. As a leader, I want to rename a field without losing the values already
    entered under it, so that changing my mind about wording is free.
26. As a leader, I want to leave a field empty on most Days, so that
    something true of one day only doesn't have to be true of all of them.
27. As a leader, I want to delete a field and its values in one action, so
    that an idea that didn't work out leaves nothing behind.
28. As a leader, I want to choose how a Category numbers its activities, so
    that AC/SC/VC can count per day while a CDF counts across the whole camp.
29. As a leader, I want to give a Category a short prefix shown before the
    number, so that an activity reads "AC 6.2".
30. As a leader, I want to change a Category's prefix without breaking the
    activities that belong to it, so that renaming is safe.
31. As a leader, I want a Category with no numbering at all, so that a meal
    shows the name I typed and nothing else.
32. As a leader, I want to write my own number into an activity's name when a
    Category's numbering doesn't fit, so that an exception costs nothing and
    hides nowhere.
33. As a leader, I want changing an activity's Category never to lose text I
    typed, so that reclassifying is safe.
34. As a leader, I want a Category to count from the first day of camp rather
    than the first day of the planning, so that pre-camp days don't shift
    every number.
35. As a leader, I want each Category to have its own starting Day, so that
    two categories that begin at different moments both number correctly.
36. As a leader, I want a Category to number per Track when that's how the
    camp works, so that two patrols can each have their own "AC 6.1".
37. As a leader, I want a common activity to be numbered against the first
    Track shown that Day, so that its number is consistent with the column
    it is drawn over.
38. As a leader, I want a computed number never to be stored, so that it can
    never go stale after I reorder a day.
39. As a leader, I want an activity placed before its Category's starting Day
    to show a visibly wrong number rather than a blank, so that I can see I
    made a mistake.
40. As a leader, I want to record a person with an abbreviation of my
    choosing, so that "EThème" and "CdJ" work as well as initials.
41. As a leader, I want to record a person's camp role, so that the
    responsibles list printed with the picasso says who does what.
42. As a leader, I want an entry in the responsibles list to be a team of
    leaders with members, so that "Équipe Thème" can be assigned to an
    activity exactly like a person.
43. As a leader, I want to keep a small list of participant teams by name, so
    that I can hand an activity to the Lynx and the next day's to the
    Grizzlies.
44. As a leader, I want to assign a participant team to an activity, so that
    the picasso records which patrol does the dishes on Sunday.
45. As a leader, I want to record how dates should be displayed, so that
    everyone opening the file reads the same picasso.
46. As a leader, I want to record where the legend, the responsibles list and
    the metadata block appear, so that the document carries its own layout
    rather than depending on who opens it.
47. As a leader, I want to choose whether the legend prints on every page,
    so that a multi-page picasso is readable without flipping back.
48. As a developer, I want the Track a Day hides to be stored as the
    exception rather than the rule, so that a newly created Track appears on
    every Day with no migration.
49. As a developer, I want a header field's values keyed by id in a map, so
    that two values for the same Day cannot both exist and leave the winner
    undefined.
50. As a developer, I want a header field to carry a stable id, so that a
    rename is a rename rather than a delete plus a create to undo and to a
    future merge.
51. As a developer, I want a header field's type drawn from a closed set, so
    that every field has a known rendering and a known validation.
52. As a developer, I want every reference — Day, Track, Category,
    Responsible, Team, starting Day, field value — validated in one pass with
    every problem reported at once, so that a hand-edited file is fixed in
    one sitting.
53. As a developer, I want an activity on a Track its Day hides to be legal,
    so that validation does not contradict the decision to keep hidden
    activities.
54. As a developer, I want the format to stay additive, so that a file
    written by a newer build still opens.
55. As a developer, I want every mutation to return a new document value, so
    that the model keeps composing with a future undo/redo and CRDT layer.
56. As a developer, I want the model to stay free of DOM, storage and kernel
    imports, so that it remains testable in node and reusable by the Board,
    phone mode and the PDF export unchanged.

## Implementation Decisions

The vocabulary is the one in `CONTEXT.md` (Camp = the planning root, Day,
Track, Activity, common activity, Category, Header field, Day leader,
Responsible, Team, Library entry, Phone mode). The full decision log this
spec was written from is `.scratch/picasso-board-render/notes.md` (42 points).

**One module, rewritten not extended.** `picasso/src/model.ts` keeps its role
as the single layer every consumer reads and writes through, and keeps its
existing public-API seam. This is a rewrite: `Track` leaves `Day`, `Day`
loses `date`, `label` and `tracks`, `Activity` gains an optional team and an
optional-Track meaning, and `validatePlanning` changes throughout. No
`.picasso.html` has ever been saved, so there is nothing to migrate and no
deprecated field to carry; after the first release none of this is free.

**Document shape.** `grid` keeps only the time bounds (`startTime`,
`endTime`, `slotMinutes`), planning-wide for the whole board. `days` and
`tracks` move to the document root. `days` is an ordered list of
`{ id, hiddenTrackIds? }` — position is what says which day is when. `tracks`
is a list of `{ id, label }` with at least one entry and a label that may be
empty. `startDate` is optional on the root; a Day's date is derived from it
plus the Day's position, never stored. With no `startDate`, day 1 is treated
as a Monday (no start-weekday field for now).

**Header fields** are three lists on the root — `dayFields`, `trackFields`,
`planningFields` — each entry `{ id, type, name, content }` with `type` in a
closed set (`text` | `responsible` | `team`). A Day field's `content` is a
map keyed by `dayId`; a Track field's is keyed by `dayId` then `trackId`; a
planning field carries a single value. A map rather than a list so that two
values for the same Day cannot coexist with no rule about which wins. A
Track's name is its `label`, not a field — there is no "constant" field
scope. Field ids are minted; field names are free text and renameable.

**Activities.** `trackId` becomes optional: absent means a common activity
concerning the whole Day. `teamId` is added, optional, referencing the new
`teams` collection. `end` must still be strictly after `start`, and an
Activity still lies entirely within one Day. An Activity whose `trackId`
names a Track its Day hides is legal — the data is kept, it simply isn't
displayed.

**Categories** become
`{ id, name, color, prefix?, numbering? }` where `numbering` is
`{ strategy, scope, anchorDayId? }`:

- `strategy` in `day-number` (`AC 6.2`), `day-letter` (`AC 6.B`),
  `camp-letter` (`AC C`), `camp-number` (`CDF 9`). Absent `numbering` means
  no number at all.
- `scope` in `day` | `track`: whether the count restarts per Track.
- `anchorDayId` is the Day the count starts from, falling back to the first
  Day of the planning. An Activity before the anchor shows a negative number
  or a reversed letter rather than a blank.

`id` becomes an opaque slug and `prefix` the editable display text — the
current arrangement where a numbered Category's `id` *is* its prefix makes a
prefix rename a rewrite of every activity's `categoryId`. There is no number
field on an Activity: a number Picasso cannot compute is typed into the
activity's own name, which is also why changing category loses nothing.
`computeActivityPrefix` is generalised to all strategies and scopes, and a
common activity is counted against the first *visible* Track of its Day when
its Category's scope is `track`.

**Responsibles**: `initial` becomes `abbrev` (customisable — `EThème` and
`CdJ` are not initials), plus optional `role` (the printed `Rôle de Camp`)
and optional `members` (ids of other Responsibles) which is what makes an
entry a team of leaders. Free renames now, frozen after the first release.

**Teams**: a new `teams` collection of `{ id, name }` — participant teams,
deliberately nothing more. Distinct from a Responsible that is a team of
leaders, and distinct from a Track whose label may also name a patrol.

**A `view` block** on the root carries document-owned layout intent:
`dateFormat` (`dd/mm/yyyy` | `Monday dd mmmm` | `day N` | `Monday`) and a
`blocks` map for the legend, responsibles and metadata blocks, each
`{ show, place, printOn }` with `place` in `top | bottom | left | right`
(which implies the orientation) and `printOn` in
`first-page | every-page | none`. Reader-local comfort — zoom, scroll
position, theme, collapsed panels — stays in `localStorage` under the
existing `picasso-*` convention and never enters the format.

**Creation.** `createEmptyPlanning` is replaced by a creation function taking
a title, a day count and an optional start date. Nothing else is seeded: no
default categories, no default fields, no replacement for the dropped
`Day.label`. The real flow is starting a new planning from a previous one as
a template, which is its own later slice.

**Validation.** `validatePlanning` keeps its contract — `{ ok, problems[] }`,
every problem at once, `{ path, message }` each, additive tolerance, any
whole `version` ≥ 1, optional fields absent or explicitly `null` — and
extends it to the new shape: at least one Track; `hiddenTrackIds` naming real
Tracks; `trackId` on an Activity naming a real Track (any Track, hidden or
not); the three field lists' types drawn from the closed set; every field
value's key naming a real Day and Track; `responsible` and `team` field
values resolving; `members` resolving; `anchorDayId` resolving; `startDate`
well-formed when present; `view` values within their closed sets. The
per-Day date check disappears with `Day.date`.

**Cascades** follow the precedent set by `removeResponsible`: removing a
Track removes its activities and its values from every Track field; removing
a Day removes its activities and its values from every field; removing a Team
unassigns it from every Activity; removing a Category unassigns it (leaving
the activities uncategorised and colourless) — with the model keeping the
document valid by construction and the UI free to warn with a count first.

**Documentation to correct in the same slice**: `docs/format.md` (its
skeleton is now wrong in most details), and the Track/Day/Category entries of
`CONTEXT.md` if the implementation refines them further.

## Testing Decisions

A good test here asserts on returned plain data through the module's public
API, exactly as `picasso/tests/model.test.ts` already does: plain
synchronous functions on plain objects, no DOM, no IndexedDB, no kernel, no
browser, nothing to mock, and no reaching into private helpers. The existing
suite is the prior art and gets rewritten alongside the module — the
behaviours it covers that survive (overlaps legal, pure mutations, dangling
references caught, prefixes never stored) keep their tests; those that
described the old shape are replaced.

Coverage to reach, per the user stories: creating a planning with a day count
and with and without a start date; dates derived from position, and re-derived
after the start date changes or a Day is inserted at either end or in the
middle, with Day ids unchanged; a Track hidden on one Day and visible on
others; activities surviving a hide and reappearing on a show; a Track
deleted at planning level cascading to its activities; the last Track
refusing to be deleted; an Activity with no `trackId` accepted as a common
activity; each field list accepting a field, storing values by key, keeping
values across a rename, and dropping them on delete; a `responsible` and a
`team` field value resolving and being caught when dangling; every numbering
strategy and both scopes, including a camp-wide count spanning days, a
letter sequence, an anchor Day that isn't the first, an activity before the
anchor, and a common activity counted against the first visible Track;
categories with no numbering showing the name as typed; a prefix renamed with
no effect on membership; `abbrev`/`role`/`members` round-tripping and a
Responsible-team assigned to an Activity; a Team assigned and then removed;
and `validatePlanning` catching, in one pass, each new class of problem
(empty `tracks`, unknown hidden track, unknown field type, field value keyed
by an unknown Day or Track, dangling `anchorDayId`, malformed `startDate`,
out-of-set `view` value) while preserving unknown fields and accepting a
newer `version`.

## Out of Scope

- The Board: `layoutBoard`, the DOM painter, the header band's geometry —
  the next spec, which consumes this model.
- Any UI at all: no editor, no field-management screen, no category editor,
  no responsibles screen, no creation dialog. This slice is data functions
  those will call.
- The template mechanism ("start a new planning from this one"), including
  the new `docId` such a flow must mint.
- Phone mode, the print/PDF path, drag-and-drop, live-collaboration wiring.
- Masking a whole Day, and any Section concept grouping pre-camp days.
- A start-weekday for undated plannings (day 1 is a Monday for now).
- `AC 7.A` and `AdA 11.101` — numbering shapes seen once in one file;
  the answer is typing them into the activity's name.
- Icons on Library entries or Categories, still decided against.

## Further Notes

Four of the decisions here reverse earlier ones, and each gets its own
`docs/DECISIONS.md` entry pointing at what it overturns: Tracks moving to
planning level (against the "no identity across Days" reading), the Activity
number field being dropped, `Day.date` becoming derived (against "the only
field that stays all the time is the date of the day"), and `Day.label` being
dropped. All are free today for one reason only — no `.picasso.html` has been
saved anywhere — and the same reasoning as the `bento-*` → `picasso-*` rename
applies: this is the last moment they cost nothing.

The tension worth keeping in mind while building: flexibility was Julien's
explicit priority ("I don't know all the ways to make a picasso"), but every
field a user can invent is a field the Board cannot lay out intelligently.
The resolution chosen throughout is *closed sets with known rendering* —
field types, numbering strategies, block placements, date formats are all
enumerations, never open key/value. Widening one of those sets later is a
small, safe change; discovering that the format allows something the Board
cannot draw is not.
