# Picasso

Domain glossary for the picasso schedule editor — a single-file, self-contained
timetable builder for scout camp planning (see [CLAUDE.md](CLAUDE.md)).

## Language

**Day**:
One calendar day of the planning, holding its own independent set of Tracks —
confirmed against real files: a hike day may have a single Track while a
base-camp day has three, within the same planning.
_Avoid_: Panel, page

**Track**:
A parallel timeline within a single Day (an age group, a patrol, a location —
the meaning is chosen freely by the planning's author, per day). How many
Tracks exist, and what each one means, can differ from one Day to the next in
the same planning; a Track has no identity that carries across Days.
_Avoid_: Column (spreadsheet leftover — real examples use 1-3 meaningful
tracks per day, padded with extra spreadsheet columns used only to lay out an
activity's text, which don't correspond to anything in the domain)

**Activity**:
A single time-boxed item placed on a Track, with a start time, an end time, a
label, and an optional Category. Two activities may overlap within the same
Track when they represent parallel/optional options happening at the same
time. An Activity always lies within ONE Day: something that runs past
midnight (a "raid") is entered as two Activities, one per Day, which is what
keeps a Track a purely per-Day thing. May reference a Responsible via
`responsibleId`.
_Avoid_: Event, task, block

**Category**:
A small, closed-ish set of activity types, each assigning a color to its
Activities (e.g. "Repas", "Sport de camp"). Distinct from a Library entry: a
Category is a taxonomy for color-coding, not a reusable preset. Some
Categories are *numbered*: their Activities display a computed prefix —
short code + day ordinal + per-day sequence number, e.g. "AC 2.1" — ahead of
the free-text label; other Categories (e.g. meals) show the label as typed,
with no prefix. The number is always computed live (day ordinal, position
among same-Category Activities on that Day sorted by start time) — never
stored — see [docs/DECISIONS.md](docs/DECISIONS.md).
_Avoid_: Library entry, type (when "type" is used loosely for either concept)

**Library entry**:
A reusable predefined activity preset — a name, a default duration, and a
default Category (e.g. "SC Raid", "AC 2.1 Constructions", "lunch time") —
picked from a panel to prefill a new Activity's label/duration/Category when
dropped onto the grid. A richer, larger catalog than Category, and a
separate concept from it. Kept embedded in the document only — never shared,
imported, or reused across files.
_Avoid_: Category, preset, template

**Responsible**:
A person (or team) who can be assigned to lead an Activity, drawn from a
shared, curated list embedded in the document — each entry an initial plus a
full name (e.g. "JG — Julien Gasser"). Editable both inline while assigning
an Activity (add a new one on the fly) and from a dedicated list-management
screen. Referenced from Activity by id, not copied as free text, so renaming
one updates every Activity that uses it.
_Avoid_: Staff, leader, owner

**Phone mode**:
A touch-oriented display adaptation of the same document — not a separate
document state or a per-activity flag. For its first version it is view-only;
limited editing is deliberately deferred to a later design round.
_Avoid_: Read-only mode, locked activity
