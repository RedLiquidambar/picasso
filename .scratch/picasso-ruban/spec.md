Status: ready-for-agent

# The ruban and the shell

Design log: [notes.md](notes.md) — decisions **271 to 325** from the grilling
session of 2026-11-08 to 2026-11-13. Numbers point at one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245
`.scratch/picasso-grid-shape/notes.md`, 246–270
`.scratch/picasso-header/notes.md`, 271–325 this tree's.

The first slice of the scoping session of 2026-11-08, which named four things:
the ruban, the app's general appearance, the panels, and the three dedicated
editors. Julien merged the first three with the notes panel into **this**
slice; the editors are the slice after it.

No prototype. The one mechanism with a feel to judge — the drag mode over the
blocs — is the activity drag's language applied to four boxes, and Julien has
said he will judge it, and the double-click that enters Édition, by hand.

## Problem Statement

Picasso edits a planning well and **cannot be driven**. Six slices built the
board, the card, the menus and the header, and every one of them put its
controls where it was working: a right-click on the hours, a right-click on
the band, a grip on a column edge. Nothing says those exist. A leader opening
a picasso for the first time sees a grid, a padlock and a Save button.

Concretely, today:

- **There is no surface that shows what the app can do.** Every setting of the
  grid's shape, every header verb, the whole clipboard and the Tracks dialog
  are reachable only by right-clicking the right pixel. The context menus are
  the right *expert* path and a hopeless *first* path.
- **The shell is one `picasso-bar` with eight controls** and no shape. Notes 39
  said a `chrome/` module would be extracted when the second control arrived.
- **The camp's hours cannot be changed.** `grid.startTime` / `endTime` are
  written once by `createPlanning` (07:00–23:00) and never again — no
  mutation, no menu, no control. A camp that starts at 06:30 cannot say so.
- **The planning's own fields cannot be filled in.** `PlanningField` exists,
  `addHeaderField` takes a `'planning'` scope, the « À propos » bloc paints
  them — and nothing can declare one or type a value. The camp's start date
  has the same problem from the other side: it exists, it is derived from, and
  it is not editable anywhere.
- **The blocs cannot be moved, hidden or shown.** `view.blocks` carries
  `show`, `place` and `printOn` per bloc and the painter honours all three. The
  only way to change any of them is to edit the JSON by hand.
- **There is nowhere to think.** A planning in progress has a dozen things a
  leader needs to remember — « demander le matériel », « confirmer avec les
  aînés » — and no place to put them that is not an activity.
- **Entering edit mode is a ceremony.** The mode toggle must be found and
  pressed before a single box can be moved, every time a file is opened.
- **Undo and redo have no button**, and the shortcut sheet does not exist —
  the context menu's « Aide » is inert.

## Solution

A shell a leader can read, and the controls to reach what six slices built.

- **Two rows at the top.** Row one: the planning's title (typed in place), a
  « Lecture ⇄ Édition » slider, the saved state in two words, Annuler /
  Rétablir, Enregistrer, a dead Imprimer. Row two: **the ruban** — six groups
  (Fichier, Général, Activité, Affichage, Impression, Aide), each with its name
  centred above two rows of small labelled buttons and one big button, all six
  visible at once when the window allows and **folding from the right** when it
  does not.
- **Édition is entered by double-clicking the planning**, not by finding a
  toggle. A file still opens in Lecture; the slider says which mode is on and
  switches it. The first time this computer edits a document — or the first
  time in 21 days — a dialog offers « Modifier ce fichier », « Modifier une
  copie » (which asks for a title and mints a new `docId` at the next save) or
  « Annuler ».
- **The blocs become drivable.** A checklist in Affichage shows or hides each
  of the four; **« Modifier la disposition »** arms a drag mode where the blocs
  shrink, gain a ✕ and are dragged between the four panels with the same
  snap-and-phantom language as an activity; a grip resizes a panel. All of it
  is document data, so a co-leader opens the picasso arranged as designed.
- **Général reaches the planning itself**: the start date (clearable, which
  returns the board to « day N »), the **limite horaire** (the camp's hours,
  also on the hours' context menu, refusing a narrowing that would exclude an
  activity), the number of days at the ends, and the planning's own fields.
- **A Notes bloc**, hidden until asked for, holding one free note per planning
  in a small markdown subset: raw text while you type in it, rendered when you
  leave it. It is not printed unless you say so.
- **One message channel**: a floating area at the top right, fading after five
  seconds, or persistent with a ✕ when it must be read.
- **Aide**, with a generated shortcut sheet that cannot drift from the
  bindings, and an « À propos » that links to the project.

## User Stories

1. As a camp leader opening Picasso for the first time, I want a ruban naming
   what the app can do, so that I don't have to right-click at random to find
   out.
2. As a leader, I want each ruban group titled above its buttons, so that I
   can find « où règle-t-on l'échelle de temps » by reading, not by hunting.
3. As a leader, I want the buttons labelled and not only drawn, so that an
   uncommon function (« limite horaire », « champs d'en-tête ») tells me what
   it is before I press it.
4. As a leader on a 1366px laptop, I want the groups I am not using to fold to
   their title rather than disappear or overflow, so that the ruban always fits
   and I always know what is there.
5. As a leader, I want a folded group to open where it stands when I click its
   title, so that the button I am reaching for does not move to another place.
6. As a leader, I want to fold a group myself by clicking its open title, so
   that I can give the planning more room when I know what I am doing.
7. As a leader, I want the ruban to open the same way every day, so that my
   hand learns where things are.
8. As a leader, I want the group I have not used in a while to be the one that
   gives way when room is needed, so that folding never takes the button I am
   about to press.
9. As someone opening a picasso sent by a co-leader, I want it to open in
   Lecture, so that a stray drag cannot change a planning I only meant to read.
10. As a leader, I want to double-click the planning to start editing, so that
    I don't have to find and press a mode button every time I open my own camp.
11. As a leader, I want a slider that says « Lecture » or « Édition », so that
    I can see which mode I am in and change it deliberately.
12. As a leader double-clicking to start editing, I want nothing else to
    happen — no selection, no card — so that the gesture has one meaning.
13. As a leader opening last year's picasso to copy from it, I want to be asked
    whether I am editing that file or a copy, so that I don't overwrite the
    record of a camp that is over.
14. As a leader who has not touched this planning in three weeks, I want the
    same question, so that an old file gets the same protection as a new one.
15. As a leader choosing « Modifier une copie », I want to name the copy
    immediately, so that I can see which document I am working in.
16. As a leader choosing « Modifier une copie », I want to start working at
    once and name the *file* only when I first save, so that I am not made to
    fill in a file picker before I know whether I will keep the change.
17. As a leader, I want a copy to keep its own version history, separate from
    the original's, so that restoring an old version never reaches across two
    different camps.
18. As a leader, I want the planning's title editable by clicking it, so that
    « Planning sans titre » does not survive to the printout.
19. As a leader, I want « enregistré » or « non enregistré » visible without
    opening anything, so that I know whether closing this costs me something.
20. As a leader, I want Annuler and Rétablir as buttons beside Enregistrer, so
    that I can undo without knowing a keyboard shortcut.
21. As a leader, I want those buttons greyed when there is nothing to undo, and
    naming the step when there is, so that I know what pressing them will do.
22. As a leader, I want the app to tell me when it refuses something, in one
    place I learn to look, so that a refusal is never silent.
23. As a leader, I want a message that matters to stay until I dismiss it, so
    that a failed save cannot evaporate while I am looking at the grid.
24. As a leader, I want routine confirmations to fade on their own, so that I
    am not clicking messages away all afternoon.
25. As a leader, I want to set the camp's hours, so that a camp that starts at
    06:30 and ends at 23:30 fits on its own grid.
26. As a leader narrowing the hours, I want to be told how many activities
    would fall outside *while I type*, so that I find out before I commit.
27. As a leader, I want a narrowing that would exclude an activity refused
    outright, so that nothing of my planning is hidden behind the grid's edge.
28. As a leader, I want the hours reachable by right-clicking the time axis,
    which is where I already go for the row height, so that one kind of thing
    has one home.
29. As a leader, I want my hours kept when I change the row resolution, so that
    a 15-to-30-minute change does not silently re-round the camp's day.
30. As a leader, I want the camp's start date in one labelled control, so that
    a camp moved by a week is one edit and not twelve.
31. As a leader, I want to clear the start date, so that an undated draft
    planning reads « Jour 1 », « Jour 2 ».
32. As a leader, I want to add or remove a day at either end from the ruban as
    well as the band, so that I don't have to know the band has a menu.
33. As a leader removing a day, I want to be told which day goes and how many
    activities with it, so that I don't lose Thursday by miscounting.
34. As a leader, I want to declare the planning's own fields (lieu, thème,
    aumônier), so that the picasso says whose camp it is.
35. As a leader, I want to type those values straight into the « À propos »
    bloc, so that I fill them in where I read them.
36. As a leader, I want Tab to carry me from one planning field to the next, as
    it does along a header row, so that filling them in is one pass.
37. As a leader, I want to show and hide each bloc from a checklist that stays
    open, so that I can arrange the picasso in one visit.
38. As a leader, I want a hidden bloc to keep its place, so that showing it
    again puts it back where it was.
39. As a leader, I want hiding a bloc on screen to leave it on the printout, so
    that I can clear my working view without changing what I hand out.
40. As a leader, I want a bloc I can write in to show even when it is empty, so
    that there is somewhere to type the first word.
41. As a leader, I want a bloc that fills itself — the legend, the
    responsibles — to appear when it has something to say, so that a fresh
    planning is not surrounded by empty boxes.
42. As a leader, I want a panel to disappear when its last bloc leaves, so that
    the board takes the room back.
43. As a leader, I want « Modifier la disposition » to let me drag the blocs
    around the planning, so that I can put the legend where I want it without
    learning a form.
44. As a leader in that mode, I want the blocs to shrink and show a ✕, so that
    I can see at a glance that this is the mode where they move.
45. As a leader dragging a bloc, I want the same snapping and the same phantom
    I know from dragging an activity, so that one gesture is one gesture.
46. As a leader, I want to drop two blocs into the same panel and decide which
    is first, so that « légende puis responsables » is my choice.
47. As a leader, I want each drop undoable on its own, so that a mistake at the
    end of a long rearrangement does not cost the whole arrangement.
48. As a leader, I want to resize a panel by its edge, so that the notes panel
    can be as wide as my notes.
49. As a co-leader opening the file, I want the arrangement the author chose,
    so that we are looking at the same picasso.
50. As a leader, I want a panel that is too small for its contents to wrap and
    then scroll, so that nothing is silently cut off.
51. As a leader, I want the board to stay in the middle always, so that there
    is one fixed thing to arrange around.
52. As a leader, I want a notes panel, so that I can write « demander le
    matériel aux aînés » next to the planning instead of inventing an activity
    for it.
53. As a leader, I want my notes to stay out of the printout by default, so
    that a working note is not handed to the parents.
54. As a leader, I want to print my notes when I choose to, so that the panel
    can also be a briefing sheet.
55. As a leader writing a note, I want plain text while I type and formatted
    text when I leave, so that the panel is readable without being a word
    processor.
56. As a leader, I want headings, bold, lists and checkboxes in a note, so that
    a to-do list looks like one.
57. As a co-leader opening a planning someone else wrote, I want their notes
    rendered safely, so that a file from outside cannot run code on my machine.
58. As a leader, I want the theme switch in the ruban with the other display
    settings, so that settings are in one place.
59. As a leader, I want the zoom strip where it has always been, so that what I
    use constantly does not move into a menu.
60. As a leader, I want the gesture readout near the zoom, so that the top of
    the window is identity and the bottom is status.
61. As a leader, I want a shortcut sheet, so that I can learn the keyboard
    without reading the source.
62. As a leader, I want that sheet generated from the app's own bindings, so
    that it cannot be out of date.
63. As a leader, I want an « À propos » with a link to the project, so that I
    can find out what this is and report a problem.
64. As a leader at a camp with no signal, I want everything except that one
    link to work offline, so that the app is the file and nothing else.
65. As a leader, I want the dedicated editors' buttons visible but clearly not
    ready, so that I know they are coming and don't look for them elsewhere.
66. As a leader, I want the band's text sized like the rest of the app, so that
    the header does not shout.

## Implementation Decisions

### The seams — confirm these before any code

The repo's discipline: the pure parts are black-box tested, the DOM adapter in
`main.ts` is not and never will be. This slice adds **four** pure seams and
reuses the existing ones. The ideal is one; four is what this honestly needs,
and each is the highest point its question can be asked from.

- **The command table (new).** One module projecting *document + editor state*
  into **groups of commands** — label, icon name, enabled, kind, the action
  the shell runs, the binding that triggers it — exactly as `menu.ts` projects
  the document into menu items. Data, never markup. It is the single source
  for the ruban, for the context menus' overlapping entries, and for the
  shortcut sheet (notes 278). Tested black-box: what a group holds, what is
  disabled when nothing is selected, what is absent in Lecture.
- **The ruban's arithmetic (new, same module).** Which groups fold, given the
  available width, each group's natural width, the fixed opening priority and
  the within-session use order (notes 275, 276). Pure: widths in, a fold set
  out. This is the part of the accordion that can be wrong in a way reading
  cannot catch.
- **The bloc landing (new).** Where a dragged bloc lands: a point and the
  panels' measured rectangles in, a panel and an index out — the same shape as
  `board/landing.ts`, and for the same reason (snapping and clamping live
  once). The drag mode's DOM is `main.ts`'s business; where a drop goes is not.
- **The markdown renderer (new).** Text in, a **tree of plain data** out —
  never DOM nodes, so it compiles under the model's no-DOM project and is
  tested in node like `layoutBoard`. `main.ts` paints that tree with
  `createElement` and `textContent` only, which is also what makes « no raw
  HTML, ever » (notes 320) structurally true rather than a promise.
- **Reused, unchanged in shape**: `model/view.ts` (the `view` block's defaults
  and validation), `model/mutations.ts`, `model/fields.ts`, `store.ts` (the
  new actions and their undo granularity), `mode.ts` (the gate), `menu.ts`.

### The model

- **`view.blocks` gains `order?: number`** per bloc, additive and optional,
  with `VIEW_BLOCKS` order as the tie-break (notes 303). **`view` gains a size
  per panel** — the four panels' width or height, document-owned like
  `axisWidth`, absent meaning the stylesheet's (notes 304).
- **`VIEW_BLOCKS` gains `'notes'`**, and the planning gains `notes?: string`.
  Both additive and optional, so **no format version bump** (PLATFORM §2).
- **`DEFAULT_BLOCKS` changes**: `metadata` → `top`, `responsibles` → `right`,
  `legend` → `bottom`, `notes` → `{ show: false, place: 'right', printOn:
  'none' }` (notes 300).
- **`boardBlocks`'s empty rule splits** (notes 298, 299): on screen, a shown
  bloc is emitted whether or not it has entries, **except** `legend` and
  `responsibles`, which are derived and stay dropped while empty; a panel with
  no bloc is not emitted at all. For paper, every empty bloc is dropped — the
  print surface asks for that filter explicitly, so the rule lives in one
  function with a flag rather than in two places.
- **A `setGridHours` mutation** with the range rules: span ≥ 60 min, ≤ 24 h,
  start within the day, and a **refusal** (throw, as the model's other
  guards do) when an existing activity would fall outside. The store catches
  it and raises the message; the control counts the offenders while typing by
  asking the model, not by reimplementing the test.
- **`field-add` gains the `'planning'` scope** in the menu action union; the
  model already takes it.
- **`mode.ts` stops storing a mode and stores a timestamp**: when this computer
  last edited this `docId`. `openingMode` becomes « always Lecture », and the
  gate is a pure function of (timestamp, now, 21 days) → ask or don't (notes
  281, 284). The storage shape stays a `ModeMemory`, still passed in, still
  drivable by a plain `Map` in tests.

### The shell

- **`chrome/` is extracted** (notes 39, overdue): the ruban, the first row, the
  message area, the dialogs and the panels' chrome leave `main.ts`, which keeps
  the board's DOM adapter and the gesture. The ruban's DOM is a renderer of the
  command table and holds no knowledge of the document.
- **Icons** are one module of inline SVG path data, ~20 glyphs, monochrome on
  `currentColor`, no dependency (notes 277).
- **The message area** replaces the `role="status"` line (notes 294). Two
  kinds: transient (5s, `role="status"`) and persistent with a ✕
  (`role="alert"`). A save outcome that succeeded is transient; one that failed
  or produced a download is persistent.
- **The ruban is not drawn in Lecture** for Général and Activité; Fichier,
  Affichage, Impression and Aide are (notes: Q2 settled as « only the areas
  that can act »). Nothing is drawn greyed for want of a mode.
- **The accordion's memory is per machine, per window width, within the
  session only.**

### The commands

| Groupe | Commandes (**[big]**, *dead in this slice*) |
|---|---|
| **Fichier** | Nouveau picasso · **[Enregistrer]** · Enregistrer sous… · Historique… |
| **Général** | **[Champs du planning…]** · Date de début · Limite horaire · Nombre de jours |
| **Activité** | **[Nouvelle activité]** · *Responsables…* · *Catégories…* · *Teams…* · Pistes… · Champs d'en-tête… |
| **Affichage** | **[Modifier la disposition]** · Blocs ▾ · Échelle de temps · Hauteur de ligne · Largeur de l'axe · Format de date · Thème |
| **Impression** | ***[Aperçu et impression…]*** · *Mise en page…* |
| **Aide** | ***[Aide]*** · Raccourcis · À propos |

Not in the ruban, by decision (notes 324): the clipboard and the activity card.
Not in the ruban until the Picasso signing key exists (notes 323): the updater.

### Interactions

- **Entering Édition**: a double-click anywhere on the planning, or the slider.
  Both pass the gate. The double-click selects nothing and opens nothing.
- **« Modifier la disposition »**: a mode, not a dialog. Escape or the button
  leaves it. One undo entry per drop, toggle or resize; no Cancel (notes 306).
- **À propos's fields** are typed in place with `cell.ts`'s session rules — a
  value replaced, nothing written until the session closes, one undo entry, Tab
  to the next (notes 310).
- **The Notes bloc** is a `textarea` while focused and a rendered tree when
  blurred; the blur is what commits, as one undo entry.
- **Légende and Responsables** carry a small button beside their title which is
  dead here and lit by the next slice, at the same moment as the card's three
  `↗` (notes 309).

## Testing Decisions

A good test here drives the **data**, never the markup: it asks what the
command table holds, where a bloc lands, what the model refuses — the questions
whose wrong answers are invisible on screen until a leader loses work. Nothing
asserts a class name or a node shape; `main.ts` and the new `chrome/` are
judged in a browser, as every slice since the first has been.

- **The command table** — what each group holds, what is disabled with an empty
  selection, what is absent in Lecture, and that **every binding in the table
  appears in the shortcut sheet** (the assertion that makes notes 278 true
  rather than aspirational). Prior art: `tests/menu.test.ts`.
- **The fold arithmetic** — six groups at a width that fits all, at one that
  fits four, at one that fits none; the opening priority; the use order moving
  which group gives way; and that the row's order never changes. Prior art:
  the sizes and shape tests, which drive pure arithmetic with fixtures.
- **The bloc landing** — a point in each panel, a point between two blocs, a
  point over the board (no landing), and a fourth bloc into a full panel
  (refused). Prior art: `tests/board-rect.test.ts` and the landing tests.
- **The markdown renderer** — each construct of the subset, nesting, and the
  three refusals that matter: a raw `<script>` stays text, a raw `<b>` stays
  text, a `javascript:` link is not a link. Prior art: the model tests.
- **The model** — `order` resolving with its tie-break, the new defaults, the
  split empty rule on screen and on paper, `setGridHours` accepting and
  refusing each boundary (59 minutes, 24 h 1 min, an activity outside), the
  `'planning'` scope reaching `addHeaderField`, and `notes` surviving a
  round-trip through validation. Prior art: `tests/view.test.ts`,
  `tests/shape.test.ts`, `tests/model.test.ts`.
- **The gate** — never edited, edited yesterday, edited 20 days ago, edited 22
  days ago, no storage at all. A plain `Map` and an injected clock, as
  `history.test.ts` already does. Prior art: `tests/boot.test.ts`, `mode.ts`'s
  existing tests.
- **The store** — showing and hiding a bloc as one undo entry, a drop as one, a
  resize as one, a planning-field session, the hours refused leaving the
  document untouched, and the copy-armed flag surviving until the save. Prior
  art: `tests/menu-store.test.ts`, `tests/cell.test.ts`.
- **A browser pass by hand**, ticket by ticket: the accordion at 1920, 1366 and
  900; the double-click entering Édition on a box, on empty grid and on the
  band; the gate's three buttons; the drag mode at 100% and at 300% zoom; a
  panel resized to its minimum; the notes panel's focus/blur round trip; the
  message area's two kinds; both themes.

The sample camp in `dev/` gains planning fields (lieu, thème, aumônier — names
invented), a note of a few lines, and blocs in three different panels.

Before any ticket is done: four typecheck projects, the tests, the build, and
the browser. Reading the code is not trying it.

## Out of Scope

- **The three dedicated editors** (Responsable, Catégorie, Team). Their buttons
  exist and are dead, here and on the card. Next slice.
- **Past-midnight limits** — an end up to 03:00 (notes 317). Its own slice: a
  format bump, a reversal of the 2026-09-09 midnight decision, and a change to
  how every time in the app is read.
- **Print, the print preview, and the blocs' placement on paper** (notes 302).
  Julien will call for that slice himself.
- **Floating blocs** (notes 308) — designed, then dropped.
- **Per-bloc live markdown preview, tables, footnotes, images** (notes 320,
  321).
- **Help prose in the file** (notes 322). The button is dead; its destination
  is an external page.
- **The updater** (notes 323) until a Picasso keypair exists.
- **A read-only document flag** (notes 288).
- **The activity library, cross-document paste, phone mode, collaboration.**
- **A visual redesign** (notes 325). This slice tightens: one type and density
  scale, the band's font corrected, one icon-button component.

## Further Notes

**The one cross-slice hazard is the mode.** `tests/mode.test.ts` exists to hold
a single invariant — Édition's layout is a superset of Lecture's — and this
slice changes when Édition is *entered* without touching what it adds. If a
ticket finds itself editing that test, something has gone wrong: the invariant
is not in scope, only the ceremony around it. Note 281 is the whole of the
reversal, and it is one function.

**Two decisions reverse earlier ones and must be logged as such** in
`docs/DECISIONS.md`: the empty-bloc rule on screen (298, against the
2026-09-26 reasoning that an empty legend explains nothing) and the blocs'
default places (300). A third — `place` implying the orientation — was
*proposed* for reversal and **survived** (296); that is worth recording too,
so the next slice does not reopen it.

**The vocabulary changed during the session and the glossary must follow**: a
**panel** is an area around the board, a **bloc** is what sits in it. Three
rounds of the grilling used them the other way round. `CONTEXT.md` gains both.

**The slice's cost is concentrated in two tickets**: the drag mode (ticket 08)
and the ruban's chrome (ticket 03). If the slice has to be cut, ticket 08 has a
costed fallback in the log — a dialog with place selectors, about a third —
and Julien chose against it with that number in front of him.
