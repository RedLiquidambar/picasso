# Picasso

Domain glossary for the picasso schedule editor — a single-file, self-contained
timetable builder for scout camp planning (see [CLAUDE.md](CLAUDE.md)).

## Language

**Day**:
One day of the planning, identified by its **position** in the ordered list of
Days. A Day carries no date and no title of its own: the planning declares an
optional start date, and a Day's date is derived from it plus that position —
so inserting a Day shifts the ones after it, and a planning with no start date
is a generic one whose first Day is treated as a Monday (a display convention
for the Board, not yet implemented). All a Day holds is
which Tracks it hides. Days are always consecutive; a "pre-camp" day is an
ordinary Day immediately before the camp that happens to show fewer Tracks.
_Avoid_: Panel, page

**Track**:
A parallel timeline (an age group, a patrol, a location — the meaning is
chosen freely by the planning's author), created once **at planning level**
and available to every Day. Each Day chooses which Tracks it shows; all of
them by default. A planning always has at least one Track; a Track's label
may be empty, so a single-timeline planning needn't invent a name for it.

A Track therefore HAS an identity that carries across Days — which is what
lets an activity moved from Monday to Tuesday stay on the same patrol's
timeline. This reverses an earlier reading (Tracks owned per Day, no
cross-Day identity) without contradicting what the real files showed: a hike
day with one Track and a base-camp day with three is a *visibility* choice,
and those files reuse the same patrol names across all twelve days.
_Avoid_: Column (spreadsheet leftover — real examples use 1-3 meaningful
tracks per day, padded with extra spreadsheet columns used only to lay out an
activity's text, which don't correspond to anything in the domain)

**Activity**:
A single time-boxed item placed on a Track, with a start time, an end time, a
label, and an optional Category. An Activity with NO Track is a **common
activity**: it concerns the whole Day and displays across its full width.
Two activities may overlap within the same Track when they represent
parallel/optional options happening at the same time. An Activity always
lies within ONE Day: something that runs past midnight (a "raid") is entered
as two Activities, one per Day. May reference a Responsible who leads it
(`responsibleId`) and a Team who does it (`teamId`).
_Avoid_: Event, task, block

**Annotation**:
Free text placed on the board: no box, no background, always drawn on top of
the Activities and never changing how they are drawn. Anchored like an
Activity — one Day, one Track or the whole Day, never several Tracks — and
snapped to the grid's step, but it carries no Category, Responsible or Team,
only a text and an alignment (left, centre or right; vertical alignment is
always top). It grows in height when its text is too long, and moves,
resizes, copies, is selected and walked to with the arrows like an Activity.
It replaces what used to be the « Texte » Category, which is now only an
alias that turns an Activity into an Annotation.
_Avoid_: Text box, label (a *label* is an Activity's name), note (the Notes
bloc is something else)

**Category**:
A small, closed-ish set of activity types, each giving a color to its
Activities (e.g. "Repas", "Sport de camp"). Distinct from a Library entry: a
Category is a taxonomy for color-coding, not a reusable preset. A Category
also decides how its Activities are **numbered** — it carries a short display
prefix ("AC"), a numbering strategy from a closed set, the Day its numbering
counts from, and whether it counts per Day or per Track. Either the number is
computed or there is none: a Category with no strategy shows its Activities'
names exactly as typed, and someone who wants a number Picasso can't compute
types it into the name. The prefix is independent of the numbering: a
Category with a prefix and no strategy shows that prefix alone on every one
of its boxes. A computed number is never stored — see
[docs/DECISIONS.md](docs/DECISIONS.md).
_Avoid_: Library entry, type (when "type" is used loosely for either concept)

**Library entry**:
A reusable predefined activity preset — a name, a default duration, and a
default Category (e.g. "Raid", "Constructions", "lunch time") —
picked from a panel to prefill a new Activity's label/duration/Category when
dropped onto the grid. A richer, larger catalog than Category, and a
separate concept from it. Kept embedded in the document only — never shared,
imported, or reused across files.
_Avoid_: Category, preset, template

**Responsible**:
A person (or team of leaders) who can be assigned to lead an Activity, drawn
from a shared, curated list embedded in the document — each entry an
abbreviation of the leader's choosing plus a full name (e.g. "JG — Julien
Gasser", "CdJ — Chef de jour"), and optionally a camp role, which the printed
responsibles list shows. An entry flagged **`isTeam`** (it may list **members**, other entries, or none) is a
team of leaders ("EThème — Équipe Thème"), assigned exactly like a person;
members are read one level deep. Editable both inline while assigning an
Activity (add a new one on the fly) and from a dedicated list-management
screen. Referenced from Activity by id, not copied as free text, so renaming
one updates every Activity that uses it.
_Avoid_: Staff, leader, owner

**Day leader** (« chef de jour »):
The person answerable for a Day. In some plannings there is one for the whole
Day; in others one per Track — confirmed against real files, where a row above
the grid carries one name per Track. So it is *not* a fixed part of a Day: it
is the most common example of a **Header field** — declared in the Day
list or the Track list of a planning — of type Responsible rather than
free text, so the same person named here and on an Activity is the same
entry.
_Avoid_: Chief, duty officer, owner

**Header field**:
A column of information shown in the band above the grid — the Day leader,
a note, the camp's place. The planning declares the *definitions* — a name, a
type from a closed set the Board knows how to draw (free text, a
Responsible or a Team), and whether it describes a Day, a Track or the whole
planning. Each field carries its own values: keyed by the Day for a Day
field, by the Day and the Track for a Track field, and a single value for a
planning field. Declaring them once at planning level is what gives the band one stable row per field, with one label, across every
Day — and a field left empty still keeps its row, so the layout doesn't
shift from one Day to the next. Planning-level fields exist too, and are
what the metadata block shows (place, coach, theme…).
_Avoid_: Column, property, custom field, metadata (that's one use of them)

**Team of leaders** (« équipe de responsables », earlier « équipe de chefs »):
a Responsible carrying `isTeam` — the flag decides, not the members, so an
emptied team stays one. It lists people (and may list other teams) as `members`,
and is edited in the Responsables dialog, in its own section. Never a
participant **Team**, below.
_Avoid_: Group, squad, "team" alone (it means the participant Team)

**Team**:
A named group of participants an Activity can be handed to — the Sunday
dishes to "Lynx", Monday's to "Grizzly". A name and nothing else: no people
are attached to it. Distinct from a Responsible that happens to be a team of
leaders (which does list its members), and distinct from a Track, whose
label may also name a patrol.
_Avoid_: Patrol, group, sector, responsible

**Band**:
How a common activity is DRAWN: once, across every column its Day shows, with
the timeline activities sitting inset on top of it. A band is not a separate
kind of thing — it is an Activity with no Track — but it behaves differently
in the editor: it steps Day to Day and not column to column, it is left out of
a shift-click range (a range is a vertical block on one Track), and a lasso
that crosses it takes it.
_Avoid_: Banner, strip (the board's header band above the grid is a different
thing)

**Selection**:
What the reader has picked out on the board: a list of activities, the **head**
(the last one chosen — what a bare arrow collapses to) and the **anchor** (where
a range would start growing from), plus the **cursor**, the column the keyboard
is in. Entirely the reader's: it is never document data, is lost on leaving
edit mode, and changing it is never an undo entry. A selection of several is
acted on as a block.
_Avoid_: Focus, highlight (the ring and glow are how a selection is drawn, not
what it is)

**Gesture**:
One drag from press to release — a move, a copy, a resize, a whole-day extend,
a create or a lasso. It is about a **subject** (several activities, one, a
spot on the grid, or nothing) and is described, at every point, by a preview
the board paints without repainting. It writes nothing until it is let go of,
so abandoning one costs nothing. The hand decides what a press was: a press
that never travels is a click.
_Avoid_: Drag (that is only the commonest gesture), action, operation

**Handle**:
One of the four invisible elements overflowing an activity's box by three
pixels, which take hold of its edge: top and bottom move when it starts and
ends, left and right flip it between a Track and the whole Day. Never drawn —
the cursor is the announcement.
_Avoid_: Grip, resize box, anchor (that is a Selection's)

**Panel** (« panneau »):
One of the four areas around the Board — top, bottom, left, right — that holds
blocs. It has a size the document carries, and it is absent when it holds no
bloc. **Careful:** the ruban design session used « panel » and « bloc » the
other way round for three rounds; the words below are the ones that were
adopted.
_Avoid_: block (for the area), zone, sidebar

**Sheet** (« feuille ») and **Annexe**:
One piece of paper in a printout — the *sheets* of the page grid a camp falls onto,
cut only between Days, and one optional **annexe** sheet at the end where blocs are
placed by hand. **Careful:** a *sheet* is paper, a *panel* is an area of the screen
(or, on paper, the invisible area around the grid a bloc is placed in) and a *bloc*
is content — three words, three things. The annexe holds blocs at a place in whole
millimetres from the margin; a bloc is on the annexe or on the grid sheets, never
both.
_Avoid_: page (for a sheet), second sheet / extra page (for the annexe)

**Bloc**:
What sits in a panel: Légende, Responsables, À propos (the planning fields) or
Notes. It has a place (which panel), an order within it, whether it shows on
screen and whether it prints; the document carries all four. Moved by the
« Modifier la disposition » mode, shown or hidden from the Blocks checklist.
_Avoid_: panel (for the thing inside), widget, box (a box is an Activity's)

**Phone mode**:
A touch-oriented display adaptation of the same document — not a separate
document state or a per-activity flag. For its first version it is view-only;
limited editing is deliberately deferred to a later design round.
_Avoid_: Read-only mode, locked activity

**Identité du document** (« document identity », `docId`):
The uuid a planning is born with and never regenerated. **One `docId` means one
planning means one file**, and three mechanisms rely on that: the autosave
history in this browser, the 21-day question when Édition is entered, and (next
slice) the live-collaboration room. Only two acts mint a new one — duplicating
as a new planning (« Nouveau picasso… », « Éditer une copie… »), and declaring
an opened file to be a planning of its own at the guard. No *save* ever mints
one, which is why « Enregistrer sous… » was removed rather than wired. A minted
identity never inherits the collaboration keys.
_Avoid_: document id (ambiguous with the file's name), file id — the identity
travels inside the file and survives being renamed, moved, or mailed

**Copie** (« copy »):
Two different things, and the difference is the slice's whole subject. A copy
made **by the app** — « Éditer une copie… » — is a new planning: its own
identity, its own history, no collaboration keys, and the file it came from is
untouched. A copy made **outside the app**, by duplicating the file in a file
manager, is the same planning twice: two files claiming one identity, which is
what the guard exists to catch and resolve. The guard's three answers are
exactly the three things a leader can mean by it.
_Avoid_: duplicate / backup (a backup is the rollback file an update leaves
beside yours, named `…v<version>-backup.picasso.html`), version (a version is
an entry in the local history)

**Canal de publication** (« release channel »):
The one address a shipped picasso will ask, forever, whether a newer Picasso
exists: a signed `manifest.json` served by GitHub Pages, beside the shell it
pins by hash, a `changelog.html` and the help pages. It is Pages and not GitHub
Releases because a release asset answers without
`Access-Control-Allow-Origin`, which a file opened from the disk cannot read.
The address is permanent: a file can only be updated by reaching the one it was
born with.
_Avoid_: server, backend (nothing is hosted — it is a static answer to a bare
GET), auto-update (nothing is ever fetched or applied without being asked)
