Status: ready-for-agent

# The three dedicated editors — Responsables, Catégories, Teams

Design log: [notes.md](notes.md) — decisions **326 to 351** from the grilling
session of 2026-11-14. Numbers point at one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245
`.scratch/picasso-grid-shape/notes.md`, 246–270
`.scratch/picasso-header/notes.md`, 271–325 `.scratch/picasso-ruban/notes.md`,
326–351 this tree's.

The second slice of the scoping session of 2026-11-08. The ruban shipped
before it and hands it the shared modal scaffolding, the message area, the
command table — which already carries `responsibles`, `categories` and `teams`
as **dead** entries with icons — and the glyph set.

No prototype. The one mechanism with a feel to judge is the drag that means
two things, and Julien has said he will judge the dwell by hand.

## Problem Statement

**The app mints people nobody can correct.** Three slices made a Responsible
creatable by typing: the activity card's rows, the context menu's submenus, and
a header cell. Each treats three letters or fewer as initials and more as a
name, so typing « MG » produces `{ abbrev: "MG", name: "" }` and typing
« Marion Gasser » produces `{ abbrev: "", name: "Marion Gasser" }`. Both are
legal. Neither can be edited, completed, deleted or recognised as the same
person, from anywhere in the app.

What follows from that, today:

- **A typo is permanent and printed.** The responsibles bloc lists every
  Responsible, used or not — deliberately, because a camp's staff list includes
  people who run nothing on the grid. Notes 216 accepted that typos print
  alongside them « until the dedicated Responsible editor gives a way to delete
  one ». There is still no way.
- **An entry with no name and no abbrev renders as nothing.** A box shows the
  abbrev and falls back to the name; a header cell does the same. Both empty is
  a blank on the grid and a blank line in the printed staff list. The defect is
  invisible, which is the worst kind.
- **Two entries for one person cannot be reconciled.** Nothing detects it and
  nothing merges them. The « 14 activités » a leader is running are split
  across two rows of the staff list.
- **A team of leaders cannot be created.** `Responsible.members` is a real,
  printed feature — « Équipe Thème » appears once in the bloc with its members
  expanded one level, and once per box as a single abbreviation. The mutation
  exists and is tested. No interface reaches it.
- **A Category's numbering cannot be set.** Four strategies, two scopes and an
  anchor Day are read by the painter on every repaint and reachable from
  nothing. A camp that wants « AC 6.2 » edits the JSON by hand.
- **A Category cannot be deleted at all** — `removeCategory` does not exist —
  and its colour and prefix can only be changed by hand.
- **A Team cannot be renamed or deleted** from any surface, though both
  mutations exist.
- **The ruban advertises all three** as « bientôt » (`dead` commands), and the
  card's three `↗` buttons point at them. Six dead controls.

## Solution

Three dialogs, each the camp's list of one kind of thing, each reached from the
three places that already point at it.

- **Responsables** — two sections in one dialog: the **people** above, the
  **équipes de chefs** below. A row carries the abbrev, the name, the role, and
  how many activities it appears on; a row minted without a name is marked as
  such. A team's row carries its members, each removable by a ✕, and a person
  is **dragged onto a team** to join it. A checkbox at the foot of the dialog
  puts those counts on the printed bloc.
- **Catégories** — name, a colour from a palette (or any colour behind one more
  click), a prefix, and the numbering: strategy, scope, and the Day to count
  from. Deleting one says how many activities lose their colour first.
- **Teams** — a name, a usage count, and nothing else, because that is all a
  Team is.

Across all three: the document's order is kept and reorderable by dragging, a
one-shot alphabetical sort reorders the document itself, and **a drag that rests
half a second on another row merges into it** — which is how « MG » and
« Marion Gasser » become one person with one count and one row.

Each dialog is modal, writes as you go, repaints the board once when it closes,
and costs **one** undo entry for the whole visit.

## User Stories

1. As a camp leader, I want to correct a Responsible's name, so that a typo
   does not print on the staff list I hand to my co-leaders.
2. As a leader, I want to delete a Responsible I created by mistake, so that
   the camp's staff list is the camp's staff list.
3. As a leader, I want to be told how many activities a Responsible appears on
   before I delete them, so that I do not quietly strip fourteen boxes.
4. As a leader, I want to give an initials-only entry a full name, so that the
   printed bloc says who it is.
5. As a leader, I want an entry that has no name at all to be marked in the
   list, so that I can find the ones the app minted badly.
6. As a leader, I want to add a Responsible from this dialog, so that I can
   enter the camp's staff before building the planning.
7. As a leader, I want to set a Responsible's role, so that « Intendance »
   prints beside their name.
8. As a leader who typed « MG » once and « Marion Gasser » another time, I want
   to merge the two, so that one person is one row with one count.
9. As a leader merging two entries, I want the complete one to come out of it —
   the surviving row filled in from the other where it was empty — so that I do
   not have to retype what was already there.
10. As a leader, I want a merge to re-point every activity, every team of
    leaders and every header cell, so that nothing is left referring to the
    entry that went.
11. As a leader, I want to be told a merge happened, so that I notice it when
    I meant to reorder.
12. As a leader, I want to undo a merge with one keystroke, so that a mistake
    costs nothing.
13. As a leader, I want to drag a row to reorder the list, so that the printed
    staff list reads in the order I want.
14. As a leader, I want to reorder with the keyboard too, so that I am not
    forced into a drag.
15. As a leader, I want to sort the list alphabetically in one action, so that
    a long staff list is readable — and I want that sort to be what prints.
16. As a leader, I want to create a team of leaders, so that « Équipe Thème »
    is one abbreviation on a box rather than three.
17. As a leader, I want teams of leaders listed apart from the people, so that
    I can see the camp's structure at a glance.
18. As a leader, I want to drag a person onto a team to make them a member, so
    that building a team is one gesture.
19. As a leader, I want that person to stay in the people list, so that they
    are still a person who can lead an activity alone.
20. As a leader, I want dropping someone into a team they are already in to do
    nothing, so that a repeated gesture is not an error.
21. As a leader, I want a team to keep existing when I remove its last member,
    so that I can empty it and refill it without losing it.
22. As a leader, I want to remove a member with a ✕ on their row, so that the
    pointer can do what the keyboard does.
23. As a leader, I want to give a team of leaders a role, so that it prints
    like any other entry in the bloc.
24. As a leader deleting a person who is a team's last member, I want the team
    to survive, so that the structure I built is not dismantled behind my back.
25. As a chef de camp, I want each Responsible's activity count on the printed
    bloc, so that I can see who is carrying the camp before it starts.
26. As a leader, I want that count off by default, so that a picasso does not
    gain numbers I did not ask for.
27. As a leader, I want to switch the counts on from the Responsible editor, so
    that the switch is where the counts are.
28. As a leader, I want a count written in full (« 14 activités »), so that it
    reads as a sentence and not as a code.
29. As a leader, I want a Responsible on no activity to read « 0 activité », so
    that an unused entry is visibly unused rather than looking broken.
30. As a leader, I want a team of leaders' count to be its own activities only,
    so that the number matches what the grid shows.
31. As a leader, I want to rename a Category, so that « Grand jue » becomes
    « Grand jeu » everywhere at once.
32. As a leader, I want to pick a Category's colour from a palette, so that the
    picasso looks designed rather than assembled.
33. As a leader, I want any colour available behind one more click, so that the
    camp's own colour code is possible.
34. As a leader, I want to see a Category's text as it will appear on the
    coloured box, so that I do not choose a colour that cannot be read.
35. As a leader, I want a new Category to come with a colour already, so that
    creating one is one step.
36. As a leader, I want to set a Category's prefix, so that its boxes carry
    « AC ».
37. As a leader, I want the prefix to show even with no numbering, so that a
    kind of activity can be tagged without being counted.
38. As a leader, I want a number without a prefix, so that « 6.2 » stands alone
    when that is what the camp uses.
39. As a leader, I want to choose how a Category counts — per Day or across the
    camp, in digits or in letters — so that the numbering matches the camp's
    habit.
40. As a leader, I want to choose whether the count restarts on each Track, so
    that two patrols can each have their own « AC 6.1 ».
41. As a leader with a pre-camp day, I want to say which Day the count starts
    from, so that the first real day is day 1.
42. As a leader, I want the numbering controls hidden until numbering is on, so
    that the form is not full of settings that do nothing.
43. As a leader, I want to delete a Category, so that one I created by mistake
    does not stay in the legend forever.
44. As a leader deleting a Category, I want to be told how many activities lose
    their colour and their number, so that I know what I am doing.
45. As a leader, I want to rename a Team, so that « Les Lynxs » becomes « Les
    Lynx » on every box.
46. As a leader, I want to delete a Team, so that a mistyped one does not
    survive the camp.
47. As a leader, I want to merge two Teams, so that the same patrol entered
    twice becomes one.
48. As a leader, I want an exact duplicate name refused, so that I do not
    create the very thing I would then have to merge.
49. As a leader, I want these dialogs reachable from the ruban, so that I can
    find them without having an activity selected.
50. As a leader, I want the Légende and Responsables blocs to carry a button to
    their editor, so that I can fix what I am looking at.
51. As a leader in the activity card, I want the `↗` to take me to the right
    editor, so that « this person has no name » is fixable where I noticed it.
52. As a leader, I want the card to commit and close when I do that, so that I
    do not lose what I had typed.
53. As a leader, I want my whole visit to one of these dialogs to cost one
    undo, so that stepping back does not take twenty presses.
54. As a leader, I want Cancel to undo the whole visit, so that I can fiddle
    without consequence.
55. As a leader, I want the board to repaint once when the dialog closes, so
    that a twelve-day board does not reflow while I type.
56. As a leader, I want the file marked unsaved from my first change, so that
    autosave protects the work in the dialog too.
57. As a co-leader opening the file, I want one list of people with one entry
    each, so that the picasso is readable by someone who was not there when it
    was typed.

## Implementation Decisions

### The seams — confirm these before any code

This slice adds **one** new pure seam and extends four existing ones. The
ideal is one; one is what it needs, because the three dialogs' *rules* are
model rules and the three dialogs' *shape* is DOM.

- **The drag's arithmetic (new).** One pure function answering what a drop
  would do: the grabbed row, the pointer, the rows' measured rectangles and
  how long the pointer has rested, in — and out, one of *reorder before index
  n*, *merge into row r*, *add as member of r*, *refused*, or *nothing*. The
  same shape as `board/landing.ts` and the ruban slice's bloc landing, and for
  the same reason: a gesture that means three things by position and dwell is
  exactly the thing reading cannot verify. The dwell threshold and the « fast
  drag is a reorder » rule live here, not in a timer in the DOM.
- **`model/mutations.ts`** (existing) — `removeCategory`, `mergeResponsible`,
  `mergeTeam`, and the usage counts. Tested as the model always is.
- **`model/upgrade.ts`** (existing) — `isTeam` folded in at the file boundary,
  exactly as the v1→v2 responsible/team fold was (notes 220).
- **`board/blocks.ts`** (existing) — the counts on the responsibles bloc and
  the prefix rule's four cells. Its test already pins what the bloc says.
- **`commands.ts`** (existing) — three `dead` commands become live. Its test
  already asserts what each group holds.
- **`store.ts`** (existing) — the dialog session is `beginMenu` / `endMenu`,
  already built and tested for the Tracks dialog.

Not tested, by the standing decision: the three dialogs' DOM, which goes in
`chrome/` beside the others and is judged in a browser.

### The model

- **`Responsible.isTeam?: boolean`**, additive and optional, **no format
  version bump**. **The flag decides, not the members** — which reverses the
  2026-09-26 rule and is what lets an empty team stay a team. `upgradePlanning`
  sets `isTeam = (members?.length ?? 0) > 0` when the flag is absent.
  `withMembers` keeps deleting an empty list so the JSON stays clean.
- **`removeCategory`** cascades: every activity's `categoryId` cleared, every
  `LibraryEntry` naming it deleted (its `categoryId` is required), and the
  caller can count both before calling — the pattern `removeResponsible`'s
  docstring already describes.
- **`mergeResponsible(doc, loserId, winnerId)`** and **`mergeTeam`**: every
  activity, member list and header field value holding the loser holds the
  winner instead; **any empty field of the winner is filled from the loser**;
  the loser is removed. Refuses across the person/team divide — merging a person
  into a team is not a merge but a mistake. Refuses merging an entry into
  itself.
- **Usage counts**: one function per kind answering « how many activities
  reference this id », direct references only. The bloc and the delete warnings
  read the same function, so there is one definition.
- **`view.responsibleCounts?: boolean`**, beside `dateFormat` — document data,
  default off.

### The board

- **The responsibles bloc** gains the count per entry, present only when the
  flag is on, written in full and never blank (« 0 activité »).
- **The prefix rule changes** in `blocks.ts` and in the box's label
  composition: prefix and numbering become independent, per the four-cell table
  in the log. This is a **reversal** and the bloc's and board's tests both pin
  the old behaviour today.

### The dialogs

- **Three dialogs on `chrome/dialogs.ts`**, each modal, writing immediately,
  deferring the board's repaint to closure, one undo entry per visit, Cancel
  undoing it, undo and redo inert while open.
- **Responsables** holds two sections over one list — people where `isTeam` is
  false, teams where it is true. No crossing between them. A team's last member
  may be removed; the team stays.
- **A row is marked** when it has no name. A name is required to *commit* a new
  row; an existing nameless entry is marked, never blocked — the dialog has to
  be able to close over the defect it exists to fix.
- **Reorder and sort**: drag, « Monter » / « Descendre », and a one-shot
  alphabetical sort that reorders the document.
- **The colour control**: a palette of ~12 plus « autre… », the swatch drawn
  with `inkOn`'s computed ink. A new Category takes the next unused palette
  colour.
- **The numbering sub-form** appears only when a strategy is chosen: strategy,
  scope, and « compter à partir du » defaulted to the first Day.

### The gesture

Within a list: between two rows, a line and a **reorder**; centred on a row for
**0.5 s**, the line gone and the target ringed, a **merge**. A release before
the dwell reorders to the nearest gap. Across the lists: a person onto a team
row adds a member — **no dwell**, the ring alone — they stay in the people
list, an existing member is a **no-op**, and a team onto a team is allowed.
A refused target takes the alarm ring and the shake.

**A merge does not confirm.** The risk is accepted in the log (decision 341); a
transient message announces it afterwards, which is what makes undo reachable
by someone who did not mean it.

### The entry points

Three `dead` commands in the ruban's Activité group become live; the Légende
and Responsables blocs' title buttons become live; the card's three `↗` become
live. All six light in one ticket. The card **commits and closes** first, and
does not reopen.

## Testing Decisions

A good test here drives the model and the gesture's arithmetic, never the
dialogs' markup: what a merge leaves behind, what a delete cascades to, what a
drop at a given point and dwell would do. Nothing asserts a node shape; the
three dialogs are judged in a browser, as every `chrome/` module is.

- **The model** — `removeCategory` clearing activities and deleting library
  entries; `mergeResponsible` re-pointing activities, member lists and header
  cells, filling the winner's empty fields, refusing across the divide and
  refusing itself; `mergeTeam` likewise; the usage counts with direct
  references only (a team's six, a member's eight, not fourteen); `isTeam`
  surviving validation and an empty team staying a team. Prior art:
  `model.test.ts`, `activity-lists.test.ts`.
- **The upgrade** — a file with `members` and no flag reads as a team; one with
  neither reads as a person; one with the flag keeps it. Prior art: the v1→v2
  fold's own test.
- **The bloc and the board** — the counts present and absent, singular, plural
  and zero; and the **four cells** of the prefix/numbering table, on a box and
  in the legend. Prior art: `board-blocks.test.ts`, `board-activities.test.ts`,
  both of which pin the current behaviour and must be *changed*, deliberately,
  with the reversal named in the test's own words.
- **The drag's arithmetic** — a point between two rows; the same point with the
  dwell elapsed (still a reorder: it is not centred); a centred point before
  and after the dwell; a centred point on the grabbed row itself; a person onto
  a team; a person onto a team they are in; a team onto a team; a person onto
  the people list from the teams list (refused). Prior art: the ruban slice's
  bloc landing and `board-rect.test.ts`.
- **The command table** — the three commands live, and the shortcut sheet
  unchanged by it. Prior art: `commands` tests.
- **The store** — a dialog visit as one undo entry, Cancel restoring the
  pre-visit snapshot and the saved state, undo/redo inert during the visit.
  Prior art: `tracks-dialog.test.ts`, `menu-store.test.ts`.
- **A browser pass by hand** — each dialog opened from each of its entry
  points; a merge by drag and the message that follows; a reorder at speed; the
  dwell's ring appearing; a refused drop's shake; the palette and the custom
  picker; the numbering sub-form appearing and disappearing; a nameless entry's
  mark; the counts on the bloc with the checkbox; both themes, 100% and 300%.

The sample camp in `dev/` gains a team of leaders with two members, a
Responsible with only an abbrev and a Responsible with only a name (the minting
defect, reproduced on purpose), and a numbered Category with a prefix — every
name invented, as the repo requires.

Before any ticket is done: four typecheck projects, the tests, the build, and
the browser.

## Out of Scope

- **A rolled-up usage count** (« 8 (+6) », a person's own plus their teams').
  Noted as wanted-later: it needs a legend of its own on a printed bloc.
- **Detecting probable duplicates.** Merge is manual; a similarity rule is not
  invented here.
- **« Réaffecter à » when deleting a Category.** Dropped: the cascade plus
  merge-by-drag covers it.
- **Crossing between people and teams of leaders** (« transformer en équipe »).
  No conversion in either direction.
- **The activity library.** This slice only *deletes* library entries whose
  Category goes; the library's own editor and Categories are its own work.
- **Nesting deeper than one level.** A team inside a team is allowed and shown
  by name, as the model has always said; nothing expands two levels.
- **Print and PDF**, where both the counts and the prefix table will have to be
  honoured again on paper.
- **Past-midnight limits, phone mode, cross-document paste, collaboration.**

## Further Notes

**Three reversals, and they must be logged as reversals.** `isTeam` overturns
« having any members is what makes this entry a team of leaders » (2026-09-26);
the prefix rule overturns `blocks.ts`'s suppression; and decision 102 —
« no operation is pointer-only » — is **scoped** rather than broken, by Julien's
ruling that it governs planning editing and not these dialogs. The third is the
one a later reader will trip over, because it reads as drift unless the scope is
written down.

**The one accepted risk** is decision 341: a merge is the only destructive act
in the app that nothing asks about, armed by resting half a second while
reordering. It was offered a confirmation and declined. The transient message
is the whole mitigation, which makes it load-bearing rather than decorative —
if the message is dropped as « noise » by a later slice, the risk changes
character.

**Two tests must be deliberately broken.** `board-blocks.test.ts` and
`board-activities.test.ts` pin the prefix suppression that decision 347
reverses. Changing a test to make a change pass is normally the smell; here it
is the point, so the new assertions should name the reversal in their own
titles.

**What this slice does not need**, worth saying because it looks like it might:
no new search widget (the dialogs list, they do not search — `suggestReferences`
stays the card's and the cell's), no new modal machinery, and no change to the
activity card beyond making three buttons live.
