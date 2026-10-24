Status: ready-for-agent

# The activity editor, the menu and the clipboard: a picasso you can name

Design log: [notes.md](notes.md) — decisions 140 to 200 from the grilling
session of 2026-10-18 and the two prototype passes that followed. Numbers in
parentheses point at one log: 1–80 are
`.scratch/picasso-editing-foundation/notes.md`, 81–139 are
`.scratch/picasso-create-resize-select/notes.md`, 140–200 are this tree's.
**Read 178–200 before 147–157: they reverse five of them.**

The prototype that settled the feel is `prototype/index.html` — throwaway,
no import from `picasso/src/`, 62 synthetic checks under `#selftest`. It is
not the implementation and must not be copied into one; it is the record of
what was judged by hand, and where this spec says "the prototype found", that
file is the evidence.

## Problem Statement

The board can be built but not filled in. An activity arrives from `N`, from
a drag or from the menu with an empty label, no Category, no Responsible and
no Team — a grey box at the right hour — and there is nowhere in Picasso to
give it any of them. A leader can lay out the *shape* of a camp and must then
open the Excel file to say what any of it **is**.

Three consequences, all visible on a board today:

- **`N` sows unnamed boxes** (82, 89). The flow decision 49 describes —
  "`N`, type, Enter, `N`, type, Enter", which is how a Track is filled from
  morning to evening — is half-built: the half that places, not the half that
  names.
- **The board is colourless.** A Category is only a colour on a box, nothing
  can set one, so every box paints the neutral grey of `--box-plain` and the
  legend, which lists only Categories actually used, is empty.
- **The whole-day extend is undiscoverable** (83). It is reachable only by
  finding a side handle and noticing the cursor change, which is what the
  second slice accepted for one slice.

And there is no pointer route to any verb. Everything the last two slices
shipped is on a key: a leader who has not read a shortcut sheet that does not
exist has a board that answers to clicking and dragging and to nothing else.
There is no right-click. There is no double-click.

## Solution

An **activity editor** — a card that grows out of the selected box — with the
**context menu** that makes it and its neighbours reachable with the mouse,
the **in-document clipboard**, and the **`C`+arrow copy** the second slice
deferred.

- **The card** (144, 190). A fixed ~17 rem card, animated out of the selected
  box's centre: a header in the **Category's colour** carrying the computed
  number, the name, and a ✕; under it three rows — Responsible, Category,
  Team — each with an inert `↗` to its own future editor. `Enter` or a
  double-click opens it; a create opens it by itself.
- **Searching, not browsing** (157, 178). Every row is a search field. The
  list appears **when you type**, floats over the rows below, is capped by the
  room on screen, and is alphabetical. Nothing is ever highlighted on its own
  (150) — except that a search leaving exactly **one** entry is taken by Tab
  or Enter without ceremony (192).
- **A refusal that shows** (191). A search with no result says *aucun
  résultat* instead of vanishing, and `Enter` or `Tab` on a reference field
  whose text names nothing **refuses**: the field shakes, takes an alarm ring,
  and nothing is written. The name field is exempt — free text matching
  nothing is how a new activity gets named.
- **Two-stage keys** (180, 151). `Enter` chooses from the list, then `Enter`
  validates. `Escape` closes the list, then abandons the whole session — and
  on a card opened by a create, abandons the activity with it.
- **Several at once** (162). `Enter` on five boxes opens the same card; a
  field whose values differ shows `—`, a field writes only if it was touched,
  and renaming every meal of the camp is one undo entry.
- **The context menu** (163). `Éditer…`, three submenus that change Category,
  Responsible and Team directly, the clipboard, the two-way whole-day extend,
  `Supprimer`, `Nouvelle activité ici` — which means the point you clicked
  (58, 194) — and an inert `Aide`.
- **The clipboard** (167). Cut, copy and paste inside the document, a block
  keeping its shape across Tracks and Days.
- **`C`+arrow** (169, 48). One copy per held `C`, which then moves.

Underneath:

- **A pure session machine beside the gesture machine.** `editor.ts` is to the
  card what `drag.ts` is to the drag: all the rules, no state of its own, no
  DOM. `store.ts` owns the session and the single undo entry; `main.ts`
  translates physical keys into intentions and paints.
- **`menu.ts` projects the document into menu items**, the way `board/blocks.ts`
  projects it into the legend — data, not markup.
- **`mutations.ts` gains a label setter**, and the three existing field setters
  widen to take a list of ids.

## User Stories

### Naming an activity

1. As a leader, I want to press `Enter` on a selected activity and get an
   editor, so that naming it is one key away from having drawn it.
2. As a leader, I want to double-click an activity and get the same editor,
   so that I never have to know a key to edit something.
3. As a leader, I want every activity I create — by `N`, by dragging out of
   empty grid, or from the menu — to open its editor immediately, so that I
   never leave an unnamed grey box behind me.
4. As a leader, I want a pasted activity *not* to open an editor, so that
   pasting ten activities is not ten dialogs: it already has the name I copied
   it for.
5. As a leader, I want the editor to appear over the activity it edits and
   grow out of it, so that I never wonder which box I am typing into.
6. As a leader, I want the editor's header to carry the activity's name on
   the Category's colour, so that the card is the box, larger — not a form
   about it.
7. As a leader, I want the computed number (`SC 2.1`) shown in grey before
   the name I type, so that I never type a number Picasso is already adding.
8. As a leader, I want that number to change under my eyes when I change the
   Category, so that I can see what the box will read before I validate.
9. As a leader, I want the header's colour to change when I change the
   Category, so that the choice is confirmed where I can see it.
10. As a leader, I want to type a name no activity has ever had, so that the
    camp is not limited to the words already in the file.
11. As a leader, I want an activity I deliberately leave unnamed to be legal,
    so that a placeholder block is a thing I can make (`Enter` on an empty
    name).

### Searching a field

12. As a leader, I want the suggestion list to appear only once I start
    typing, so that opening a field does not throw a menu over the rows I was
    about to read.
13. As a leader, I want the list to disappear again when I clear the field,
    so that it never outlives the search that made it.
14. As a leader, I want to search a Responsible by their initials **or** by
    their name, so that I do not have to remember which the file uses.
15. As a leader, I want to search a Category by its prefix (`SC`), by any
    word of its name (`Sport`), by the acronym of its words (`sdc`) or by a
    fragment (`port`), so that whatever I remember of it is enough.
16. As a leader, I want accents not to matter, so that typing `equipe` finds
    « Équipe Thème ».
17. As a leader, I want `Sorti` *not* to find « Sport de Camp », so that the
    list stays trustworthy.
18. As a leader, I want the list alphabetical, so that I can predict where an
    entry will be before it appears.
19. As a leader, I want the list to float over the rows below rather than push
    them down, so that the card does not jump while I search.
20. As a leader, I want a long list capped and scrollable rather than running
    off the screen, so that the last entries are reachable.
21. As a leader, I want the list to open above the field when there is no room
    below, so that an activity at the bottom of the grid is editable like any
    other.
22. As a leader, I want `↑` and `↓` to move within the list, so that the hand
    that is already typing need not leave the keyboard.
23. As a leader, I want nothing selected in the list until I select it, so
    that a name I typed by hand that happens to match one does not silently
    recolour my box.
24. As a leader, I want `→` to complete with the highlighted entry — or with
    the first one, if I have highlighted none — so that one key finishes what I
    started typing.
25. As a leader, I want a search that leaves exactly one entry to be taken by
    `Tab` or `Enter` without my having highlighted it, so that typing `AC` in
    Category and moving on does what I obviously meant.
26. As a leader, I want that *never* to happen on the name field, so that
    typing `Grande veill` and moving on leaves my text alone rather than
    adopting a name and a Category I did not ask for.

### Being refused

27. As a leader, I want a search with no result to say *aucun résultat*, so
    that I can tell a mistyped Category from a field that is simply not
    searching.
28. As a leader, I want `Enter` on a Category that does not exist to refuse
    visibly — the field shaking and ringed in alarm — so that I am never left
    believing I set something I did not.
29. As a leader, I want `Tab` to refuse in the same way, so that leaving a
    field does not silently throw away what I just typed into it.
30. As a leader, I want a refusal to change nothing — not the value, not my
    text, not the list — so that I can read what I typed and fix one letter.
31. As a leader, I want `Escape` to remain the way out of a field I have made
    a mess of, so that a refusal is never a trap.
32. As a leader, I want the name field never to refuse, so that naming an
    activity something new is not a fight.

### The card's keys

33. As a leader, I want `Tab` and `Shift+Tab` to move between the four fields,
    so that the whole card is reachable without the mouse.
34. As a leader, I want `Tab` from the last field to return to the first, so
    that the card never hands my focus back to the browser mid-edit.
35. As a leader, I want the first `Enter` to choose from the list and the
    second to validate, so that choosing and finishing are not the same
    stroke.
36. As a leader, I want `Escape` to close an open list first and abandon the
    whole card only on the second press, so that getting out of a search is
    not getting out of the edit.
37. As a leader, I want `Escape` on a card that a *create* opened to remove
    the activity, so that a mis-drag plus `Escape` leaves the board as it was
    instead of littering it.
38. As a leader, I want an abandoned card to put back everything it changed,
    including a Responsible I created on the fly during it, so that
    "abandon" means abandon.
39. As a leader, I want `Ctrl+Enter` to validate and open the next activity,
    so that naming a Track I have just laid out is two keys per activity.
40. As a leader, I want `Ctrl+Shift+Enter` — and plain `Shift+Enter` — to go
    back to the previous one, so that a typo two activities ago is reachable
    without the mouse.
41. As a leader, I want the chain to continue past the end of a Track, so that
    it does not dead-end in the middle of a naming pass.
42. As a leader, I want every letter I type to reach the field and nothing
    else, so that typing "Nettoyage" does not create an activity on the `N`
    and delete one on a `Backspace`.
43. As a leader, I want the whole card to cost **one** undo, so that undoing
    a naming is one `Ctrl+Z` and not four.
44. As a leader, I want a card where I changed nothing to cost no undo at all,
    so that opening an activity to look at it does not count as an edit.

### Finishing with the mouse

45. As a leader, I want a ✕ on the card, so that there is a visible way to
    finish that does not require knowing a key.
46. As a leader, I want clicking away from the card to keep what I typed, so
    that a hand that has moved on does not lose work.
47. As a leader, I want clicking another activity to finish the card and
    select that activity **without** opening its editor, so that one stray
    click never re-targets an edit I thought I was still in.
48. As a leader, I want clicking a suggestion to apply it and leave the card
    open, so that the mouse and the keyboard agree about what choosing means.

### Several at once

49. As a leader, I want `Enter` on several selected activities to open one
    card, so that a change I want everywhere is one gesture.
50. As a leader, I want to rename all of them at once, so that twenty meals
    called « Repas » can become « Repas du soir » in one stroke.
51. As a leader, I want a field whose values differ to show `—`, so that I can
    see at a glance where they already agree.
52. As a leader, I want a field I never touched to write nothing, so that
    setting the Category of five activities does not blank their Responsibles.
53. As a leader, I want all of it to be one undo entry, so that a mass change
    is one mistake to take back, not twenty.

### The context menu

54. As a leader, I want a right-click on an activity to open a menu, so that
    the editor and its neighbours are reachable without the keyboard.
55. As a leader, I want a right-click on empty grid to offer to create there,
    so that the mouse can start a planning too.
56. As a leader, I want `Nouvelle activité ici` to put the activity where I
    clicked, so that "ici" means what it says, wherever the board is scrolled.
57. As a leader, I want a right-click inside a selection I have assembled to
    keep it, so that I do not lose five minutes of ctrl-clicking to one press.
58. As a leader, I want a right-click outside the selection to select that
    activity first, so that the menu always acts on what I pointed at.
59. As a leader, I want submenus that set Category, Responsible and Team
    directly, so that the common change is one gesture and not a dialog.
60. As a leader, I want the colour swatches on Categories only, so that
    nothing suggests a Responsible has a colour.
61. As a leader, I want the submenu to open on hover without flickering as my
    pointer crosses the rows on its way down.
62. As a leader, I want `↑↓→←` and `Escape` to work once the menu is open, so
    that a hand already there can finish without going back to the mouse.
63. As a leader, I want the menu to carry the whole-day extend, so that there
    is at last a way to find that gesture.
64. As a leader, I want it to read `Contracter dans la piste` when the
    activity is already a common activity, so that the item describes what it
    will do.
65. As a reader (show mode), I want my browser's own menu back, so that I can
    still copy, print and open a link in a new tab.
66. As a leader, I want the menu to close when I scroll the board, so that it
    never floats over a part of the planning it no longer points at.

### The clipboard

67. As a leader, I want to copy an activity and paste it elsewhere, so that a
    repeated activity is not retyped.
68. As a leader, I want to cut, so that moving something far away does not
    need a drag across four days.
69. As a leader, I want a cut to take effect at once, with undo as the safety,
    so that there is no invisible pending state to track.
70. As a leader, I want to copy a block of activities and have them paste with
    their shape intact, so that a copied morning arrives as a morning and not
    as a stack.
71. As a leader, I want to paste onto another Day, so that Tuesday's routine
    can become Wednesday's.
72. As a leader, I want a paste that would run past the last Day to stop
    there, so that pasting never invents a Day.
73. As a leader, I want a pasted common activity to stay a common activity, so
    that its shape survives the trip.
74. As a leader, I want what I pasted to be selected, so that `Ctrl+V` twice
    walks down a Track and `Enter` edits what just landed.

### Copying with the keyboard

75. As a leader, I want to hold `C` and press an arrow to copy the selection
    one step away, so that duplicating does not require the mouse.
76. As a leader, I want holding `C` and pressing `→` four times to put **one**
    copy four steps away, not four copies, because that is what the hand is
    asking for.
77. As a leader, I want releasing `C` and pressing it again to start a new
    copy, so that I can sow several deliberately.
78. As a leader, I want `C`+arrow on a multi-selection to copy the whole
    block, so that it agrees with Ctrl-drag.

### Under the hood

79. As a maintainer, I want the card's rules in a pure module driven through
    the store, so that every rule above is tested without a DOM.
80. As a maintainer, I want the physical keys mapped to intentions in the
    adapter and nothing else decided there, so that `main.ts` — which has no
    test seam — holds no rule anyone could get wrong.
81. As a maintainer, I want the menu's items to be data computed from the
    document, so that the menu is tested without clicking it.
82. As a maintainer, I want one undo entry per session written by the store,
    so that undo cannot drift from what the card did.

## Implementation Decisions

### Where the session lives (144, 152)

**A new pure module, `picasso/src/editor.ts`**, is to the card what `drag.ts`
is to the drag: the rules, as functions over a session value, with no state
of its own and no DOM. **`store.ts` owns the session**, the snapshot it will
undo to, and the single undo entry. **`main.ts` translates physical keys into
intentions and paints.** This is the layering the foundation already chose
(2026-10-07) and the reason the gesture is testable.

The session's shape, from the prototype — the one part worth stating as a
type because it encodes two decisions prose keeps losing:

```ts
type EditorField = 'label' | 'responsible' | 'category' | 'team'

interface EditorSession {
  activityIds: readonly string[]
  /** Opened by a create: Escape removes the activity too (151). */
  created: boolean
  field: EditorField
  /** The value each field will write. For the three reference fields, an id
   *  or null; for the label, the text. */
  draft: Readonly<Record<EditorField, string | null>>
  /** The selection disagrees about this field: show `—`, write nothing
   *  unless touched (162). */
  mixed: Readonly<Record<EditorField, boolean>>
  touched: ReadonlySet<EditorField>
  /** What is typed in the active field, or null when it is showing its
   *  value rather than a search. */
  query: string | null
  /** null = closed. [] = OPEN AND EMPTY — which is 191's whole point, and
   *  the distinction the prototype found you cannot collapse. */
  suggestions: readonly Suggestion[] | null
  /** -1 = nothing highlighted (150). */
  highlighted: number
  /** The field to shake, cleared by the next keystroke (191). */
  refused: EditorField | null
}
```

`suggestions: null` versus `suggestions: []` is load-bearing: a list that
vanishes on a bad search is indistinguishable from a list that never opened,
which is the exact complaint 191 answers.

### What the store exposes (79, 80)

One opener, one closer, and **one press** carrying an intention:

```ts
type EditorPress =
  | { kind: 'text'; value: string }
  | { kind: 'move'; step: 1 | -1 }        // ↑ ↓
  | { kind: 'complete' }                   // →
  | { kind: 'field'; step: 1 | -1 }        // Tab / Shift+Tab
  | { kind: 'enter'; chain?: 1 | -1 }      // Enter / Ctrl+Enter / Shift+Enter
  | { kind: 'escape' }
```

`openEditor(activityIds, opts?)`, `readonly editor: EditorSession | null`,
`editorPress(press)`, `commitEditor()` (the ✕ and the click-away),
`cancelEditor()`.

**The adapter maps keys to intentions and decides nothing else.** Every rule
of 148–151, 178–180, 191, 192 and 198 — the two-stage Enter, the two-stage
Escape, `→` completing, Tab's wrap, the refusal, the unique match — lives
behind `editorPress` and is therefore tested. `main.ts` holds one switch on
`event.key`, which is the most a module with no test seam should hold.

### The single undo entry (152, 151, 161)

The store takes the document snapshot when the session **opens** — and, when a
create opened it, the snapshot taken *before* the create (so one entry covers
both). `commitEditor` writes the touched fields to every activity in the
session and pushes **one** entry, or none when nothing changed.
`cancelEditor` restores the snapshot, which is also what removes a Responsible
or a Team minted on the fly during the session: **the prototype found that a
revert which only puts fields back leaves the minted entity behind.**

### Suggestions (157, 158, 160, 161, 192)

A pure `suggest(doc, field, query)` in `editor.ts`, returning data the adapter
paints. Rules, all of them already proven by the prototype's checks:

- **The name field is keyed on the (label, Category) pair**, one row per
  distinct pair, each carrying its colour. No heuristic ever chooses a
  Category; two rows for one label is how an inconsistency in the planning
  becomes visible (158).
- **Accepting a name suggestion always overwrites the Category** (159) and
  **never touches the duration**.
- **Matching** (160): fold to NFD, strip combining marks, lowercase; then rank
  0 a prefix of the Category's `prefix` or the Responsible's `abbrev`, rank 1
  a prefix of any **word** of the name, rank 2 the **acronym** of the name's
  words, rank 3 a **substring**; no match otherwise. Sort by rank, then
  alphabetically by display text — which degenerates to plain alphabetical on
  an empty query, as 157 asks. No fuzzy matching.
- **A team of leaders matches on its own `abbrev` and `name` only**, never on
  its members': `types.ts` reads `members` one level deep and so does the
  search.
- **The « aucune … » row appears only on an empty query** (192). It was
  matching `AC` through its own words and stealing the uniqueness that
  rule needs.
- **A « créer … » row** is offered for Responsible and Team only, never for
  Category (161), and **does not count** as the unique entry of 192.
  Accepting it mints `{ abbrev: typed, name: '' }` or `{ name: typed }`.

### Refusing (191, 198)

A reference field whose query yields **zero** suggestions refuses `enter` and
`field` (Tab): the session records `refused`, writes nothing, moves nothing,
and keeps the list and the text exactly as they are. The adapter shakes the
field and rings it in `--alarm`; the next keystroke clears it. **The label
field never refuses.** `escape` is unaffected and remains the deliberate way
out.

### The card's geometry (144, 172, 173, 174, 190)

Fixed width (~17 rem) whatever the box's size — a 30-minute box is ~112×36 px
and a common activity is a Day wide, so the box's own size can never be the
card's. Anchored on the box's **centre**, animated out of it, **clamped** into
the board's visible window, and living inside the board's scrolling content so
it travels with it.

**The suggestion list is capped twice**: by the row count (8) *and* by the room
actually available on screen, taking whichever side of the field has more
room. The prototype shipped the first cap alone and a twelve-item list ran off
the bottom of the board (172). When it opens upward it covers the header
(173) — accepted, with the consequence noted: a clamped card can sit far from
its activity, and the coloured header is then the only thing tying them
together.

**A closing card is no longer the session but is still on screen**: the painter
must keep it alive for the length of the animation (183). The same hazard is
general — a repaint detaches the nodes an event was about (200).

### The keymap guard (154)

While a session is open the board's `window` keymap is **suspended wholesale**:
only the card's own keys act, and every letter types. This is the fix ticket
02 of the previous slice wrote down and left: *"the ticket that lands inline
editing must stop Backspace from reaching `deleteSelection` while a label is
being edited, or renaming an activity will delete it."*

### Chaining's reach (196, 197)

`Ctrl+Enter` validates and opens the next activity; `Ctrl+Shift+Enter` **and
plain `Shift+Enter`** the previous. **The chain continues past the end of a
column** into the next one, in the board's own reading order — Day by Day,
Track by Track, then time — and stops only at the very last activity. The
prototype stopped at the end of a Track and Julien hit it immediately; a chain
that dead-ends loses most of its value.

**The arrows keep their current behaviour** and stop at the end of a column.
This is deliberate and is the one place where the two disagree: `↓` is a
*spatial* move and stopping where the column stops is what a spatial move
does, while `Ctrl+Enter` is a *sequence* move whose whole point is not to
dead-end. If that reads wrong in the hand, the cheaper change is to make the
chain column-bound, not to make the arrows wander.

### The menu (163–166, 187, 193, 194)

**`picasso/src/menu.ts`** projects `(doc, selection, target)` into items as
data — the way `board/blocks.ts` projects the document into the legend — and a
generic component in the adapter takes `(items, anchor)` and paints it. 54's
requirement is served by the component being ignorant of the grid; the header
and time-axis menus (37) are a later slice and must need no change here.

- Items: `Éditer…` · `Catégorie ▸` `Responsable ▸` `Équipe ▸` · — · `Couper`
  `Copier` `Coller` · — · `Étendre à toute la journée` / `Contracter dans la
  piste` · `Supprimer` · — · `Nouvelle activité ici` · `Aide` (inert).
  There is **no "edit name"** item: one `Éditer…`, which opens the card.
- **Colour swatches on the Category submenu only** (193).
- **`Nouvelle activité ici` uses the point under the pointer** (58, 194),
  read through the box when there is one — not the selected activity's end,
  which is `N`'s rule (49) and was the wrong one.
- **Submenus** open on hover after ~120 ms, on click, or on `→`; `←` and
  `Escape` close one level. The delay exists only on the way in: it is what
  stops the flicker as a pointer crosses rows downward (189).
- **No keyboard opening** of the menu (164) — every item is already on a key.
- **Show mode keeps the native browser menu** (165): 54's suppression is
  narrowed to edit mode.
- The menu **closes on scroll** (166) and is positioned in viewport
  coordinates, outside the board's repainting.

### The clipboard (167, 168)

In-memory, same document, payload a **document fragment** from day one (61) so
the cross-file slice is a transport change and not a rewrite. Placement is
63's. A **block** pastes with the earliest-and-leftmost member at the paste
point and the others keeping their relative offsets across Tracks and Days,
**clamped at the last Day and never creating one**; a common activity stays
one. A paste **selects** what it pasted and **does not** open the card. Cut
removes immediately (62).

### `C`+arrow (169, 48)

A held-key **session**: one copy per held `C`, which then keeps moving;
releasing `C` ends it, so pressing it again makes a new copy. Each arrow press
is its own undo entry, as `D`+arrow already is. On a multi-selection it copies
the block. The `held` Set in `main.ts` is stateless today and knows nothing of
a session that has already produced its copy — that is what 81 deferred and
what this ticket adds.

### The model

- **`setActivityLabel(doc, activityIds, label)`** — new.
- **`setActivityCategory`, `setActivityResponsible` and `setActivityTeam`
  widen their first id argument to `readonly string[]`**, following 86's
  convention (a singular name with a plural argument). Their existing callers
  are tests only — `tests/group.test.ts` and `tests/model.test.ts` — and the
  call sites update with the signature.
- Nothing else. **No format change**: the Library stays as it is (141), so
  `doc.library` is neither read nor written by this slice.

### What the documentation owes

- `docs/DECISIONS.md`: the entries for 2026-10-18/22, and in particular the
  five reversals — Team joins the Tab cycle (145 reverses 50); the list opens
  on typing, not on focus (178 reverses 157); Enter is two-stage (180 amends
  148); there is no title row and the coloured header carries the name (181,
  190 reverse 147); the native menu is suppressed in edit mode only (165
  narrows 54).
- `docs/architecture.md` §5: the card beside the gesture, and `editor.ts` and
  `menu.ts` in the module list.
- `CONTEXT.md`: nothing. No new domain word — the card edits an Activity's
  Category, Responsible and Team, all of which the glossary already defines.

## Testing Decisions

A good test here drives **the store** the way the adapter would — open a
session, send presses, commit — and asserts on the **document that comes
out**, the selection, the session the adapter would paint, the dirty flag and
what undo restores. It does not assert on markup, on pixel geometry, or on
`editor.ts`'s internals directly: they are reachable through the store that
uses them, and testing them apart would freeze an API nothing else needs.

**One seam, the store**, unchanged from the foundation — plus `menu.ts`, which
is a pure projection tested directly, exactly as `board/blocks.ts` is. The new
model functions join the model's own suite, where every other mutation is
tested. That is three places, all of them existing in kind; no new kind of
seam is introduced.

Prior art to follow: `tests/editing.test.ts`, `tests/drag.test.ts` and
`tests/create.test.ts` drive the store and assert on documents;
`tests/group.test.ts` builds a document with Categories, Responsibles and
Teams already; `tests/board-blocks.test.ts` drives one pure entry point with
fixtures from `board-fixtures.ts`. Same runner, same `node:test` and
`node:assert/strict`, same DOM-free project.

What gets tested:

- **Opening and closing**: `Enter` on one and on several; a create opening a
  session with `created` set; `openEditor` refused in show mode; commit
  writing only touched fields; commit with nothing touched pushing no undo
  entry; cancel restoring the document, the selection, and a Responsible
  minted during the session; cancel on a created session removing the
  activity, as **one** entry with the create.
- **The list**: closed until the first `text` press; closed again when the
  text empties; `suggestions: []` rather than `null` on a search with no
  result; nothing highlighted on open; `move` wrapping; alphabetical order on
  an empty query; rank order on a query.
- **Matching**, through the list: `Sport`, `SdC`, `sdc`, `port` all finding
  "Sport de Camp" and `Sorti` not; `equipe` finding « Équipe Thème »; a team
  of leaders not matching its members' names; the « aucune … » row present on
  an empty query and absent on a non-empty one.
- **Choosing**: `complete` taking the highlighted entry and, with none, the
  first; `enter` with the list open choosing and not validating, and the next
  `enter` validating; a single remaining entry taken by `field` and by `enter`
  without highlighting; the same single-entry case on the **label** field
  leaving the typed text alone; a « créer … » row not counting as that single
  entry; accepting a name pair setting the Category and leaving `start`/`end`
  untouched.
- **Refusing**: `enter` and `field` on a reference field with an empty list
  setting `refused`, writing nothing, leaving `field`, `query` and
  `suggestions` as they were; the next `text` press clearing it; the label
  field never refusing; `escape` unaffected.
- **Fields and chaining**: `field` wrapping from the last to the first;
  `enter` with `chain: 1` committing and opening the next activity, including
  **across the end of a column** and into the next Day; `chain: -1`
  symmetrical; the chain stopping at the last activity on the board with the
  session committed.
- **Several**: `mixed` set per field; a touched field written to every member;
  an untouched field writing nothing; a name written to all of them with the
  Category side-effect applied to all; one undo entry.
- **The menu** (`menu.ts`, directly): the item list for one activity, for
  several, and for an empty slot; `Étendre`/`Contracter` flipping with the
  target; the Category submenu carrying colours and the other two not; items
  that cannot apply to many hidden or disabled (57).
- **The clipboard**: copy then paste placing after the selection on its Track;
  a block keeping relative offsets across Tracks and Days; a paste clamped at
  the last Day creating none; a common activity staying one; the paste
  selected and no session opened; cut removing at once and undo restoring;
  paste with nothing selected and no click doing nothing.
- **`C`+arrow**: one copy per held `C` and the copy moving on later arrows; a
  new copy after `C` is released and pressed again; a block copied as one;
  each arrow its own undo entry.
- **The model**: `setActivityLabel` over one id, over several, with an unknown
  id, with an empty list, and with an empty label; the three widened setters
  over several ids and with `null`.
- **Still true afterwards**: the mode invariant (`show` and `edit` producing
  identical `columns`, `gridlines`, `headerRows` and `boxes`); dirty tracking
  the stack's position across a session, a menu change, a paste and a
  `C`+arrow.

No test seam for the DOM adapter, the card's markup, the shake, the animation,
the submenu's hover delay, the clamping or the flip, consistent with the
previous two slices' rationale: their failures are visual, and asserting on
their markup would freeze choices phone mode and the print path will want to
make differently. They are verified in a browser, and the slice is not done
until that has happened — CLAUDE.md's bar, and the prototype is the reference
for what "right" looks like.

## Out of Scope

- **The Library** and its own Categories (141). The model's current
  `LibraryEntry` does **not** mean what Julien means by a Library — a bank of
  typical activities shipped with a planning, carrying Categories that stay
  out of the planning's list until an entry pulls one in. That is a format
  change and its own slice. **`doc.library` is not read by this slice.**
- **The dedicated Responsible / Category / Team editors** the `↗` buttons
  point at (156). Placed and inert here — which makes them a named follow-up,
  not an optional extra, since 161 mints Responsibles with no name.
- **Creating a Category on the fly** (161), in any form.
- **Times in the card** (146). The grid owns time.
- **Cross-document paste** (168), and with it 61's "match a Category by name,
  else create it" — the Library will have the same question and the two should
  be answered together.
- **The shortcut sheet** and the top menu (40–53). The menu's `Aide` is inert.
- **The header and time-axis menus** (37), though the component must not need
  changing for them.
- **Autosave and crash recovery** (65), running in parallel in its own session
  (142). This slice must not touch `recovery.ts`, `boot.ts` or the shell
  banner, and that slice must not touch `store.ts`, `drag.ts`, `board/*` or
  `mutations.ts`.
- **Version history**, **phone mode** (36), the **print path**, **live
  collaboration**, the **template flow**.
- A `chrome/` extraction (143). The card and the menu arrive as new modules
  touching `main.ts` in a handful of lines.

## Further Notes

**The thing most likely to go wrong is the keymap guard**, and it fails
silently in the worst direction. `main.ts`'s keydown handler is on `window`
with bare letters and no "the reader is typing" guard; the first keystroke
into an unguarded name field creates an activity on `N` and deletes one on
`Backspace`. The previous slice wrote this down and left it (ticket 02's
comments). It is the **first** thing the card ticket should do and the first
thing to try in a browser.

**The second is the outside-click listener**, where the prototype found two
bugs that the implementation will hit in the same order (186, 199). Accepting
a suggestion **removes the list from the DOM**, after which
`card.contains(event.target)` answers false and the click reads as a click
away — so the card closed whenever a suggestion was clicked. The listener must
run in **capture**. And it must **ignore the right button**, because
`pointerdown` fires before `contextmenu` and a right-click inside a
multi-selection otherwise collapses it before 57 can keep it.

**On the ticket order**: one branch, `editor/activity-editor`, eleven tickets
in `issues/`. 01 is the model prefactor; 02 is the tracer bullet — the card
opening and renaming, with the keymap guard; 03 builds the search list once on
the name field and 04 reuses it for the three reference rows and adds the
refusal; 05 chains, 06 edits several, 07 opens a card on every create; 08 is
the clipboard and 10 is `C`+arrow, both of which gate on nothing and could be
picked up at any time; 09 is the menu; 11 is the documentation.

**Where the browser time goes**: 02 and 04 are the two passes that matter most
and the two whose failures are silent — the keymap guard and the card's
geometry in 02, the whole feel of searching and being refused in 04. 09 is
third: a menu's hover delay, its flip at a screen edge and its length are all
invisible to the runner. 03 and 07 need a shorter look; 06, 08 and 10 are
covered by tests and need only a confirming glance; 01 and 11 need none.

**On the prototype**: keep it. `#selftest` encodes 62 of this spec's
assertions in the only form that could be checked before the implementation
existed, and `#demo`, `#demo-bord`, `#demo-menu` and `#demo-refus` are the
reference for what each state should look like. When the implementation
disagrees with the prototype, the prototype is right about the *feel* and the
spec is right about the *rules* — and if they conflict, that is a decision
that was never made and belongs in `notes.md` before any code moves.

**One deferred thing is worth re-reading before the card is written**: the
Library (141) is the only reason this slice's name field reads existing labels
rather than a bank of presets. The suggestion machinery is deliberately shaped
so that the Library slice adds **rows with a badge** to an existing list,
rather than rethinking how a suggestion is keyed. Breaking that shape to save
a few lines here would make that slice a rewrite.
