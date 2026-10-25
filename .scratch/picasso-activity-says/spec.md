Status: ready-for-agent

# What an activity says: several Responsibles, several Teams

Design log: [notes.md](notes.md) — decisions 201 to 221 from the grilling
session of 2026-10-24. Numbers in parentheses point at one log: 1–80 are
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221 this tree's.

No prototype, deliberately (see the log's preamble): every interaction here
is a composition of things the card and the context menu already do, and the
one new visual rule is a CSS mechanism whose behaviour is defined rather than
judged by hand.

This is the **first of three slices** from one scoping conversation. The
others are *the grid's shape and the time axis* (per-Track column width, row
height, line density, zoom) and *the header* (fields, Tracks, Days). The
order matters and is decision 201a: this slice changes what a box contains,
and the grid slice exists to tune the board around that content.

## Problem Statement

An Activity can name exactly one Responsible and exactly one Team, and a camp
does not work that way.

- **Two leaders run one Activity all the time.** The grand jeu is run by
  Soline and by Bastien together; the kitchen on Wednesday is Maël with
  Anne-Lise helping. Today a leader must pick one of them and remember the
  other, or mint a Responsible called « Soline + Bastien » — which then
  appears in the responsibles block as a person who does not exist, and which
  no other Activity can reuse without repeating the same invention.
- **Two Teams share one Activity just as often.** « Les Écureuils et les
  Lynx font la vaisselle » has no representation at all. The same workaround
  applies and has the same cost in the printed block.
- **The box has one line for both.** Even with a single Responsible and a
  single Team, a box joins them into one run of text. On a two-hour Activity
  there is room for two lines and the information would read far better
  split; on a thirty-minute one there is room for neither and the text is
  simply cut. Nothing adapts.

The model already has a *near* miss that makes the gap sharper: a
`Responsible` carrying `members` is a named team of leaders, assigned to an
Activity exactly like a person. That covers « Équipe Thème » — a standing
group worth naming and printing — and not « these two, this once », which is
the common case.

## Solution

An Activity holds a **list** of Responsibles and a **list** of Teams, ordered
as they were typed, and every surface that reads or writes one learns the
plural.

- **The board.** A box shows its Responsibles' abbreviations joined by
  commas, and its Teams' names likewise, as two blocks under the title. The
  box's own height chooses their arrangement: stacked when it is tall enough,
  side by side in equal halves when it is not. Each block ellipsizes; the
  whole of it is one hover away, as it is today.
- **The card.** The Responsible and Team rows become vertical lists: one row
  per chosen entry showing the full name, a ✕ on each, and a blank row at the
  end that searches and mints exactly as the field does today. Tab enters a
  field and leaves it; the arrows walk its rows and wrap. Delete removes a
  row, typing on a row replaces it, a click on a row opens its list. Category
  stays a single-value row.
- **The context menu.** The Responsible and Team submenus become toggles with
  a three-state mark, and the menu **stays open** while they are ticked, so
  three leaders can be given to five Activities in one visit. The whole visit
  is one undo entry.

The division that makes a mixed selection workable, and which belongs in the
decision log as much as in the code: **the card says what an Activity IS; the
menu adds and removes.**

## User Stories

1. As a camp leader, I want to name two Responsibles on one Activity, so that
   the grand jeu shows both Soline and Bastien instead of making me choose.
2. As a camp leader, I want to name several Teams on one Activity, so that a
   chore shared by the Écureuils and the Lynx reads as what it is.
3. As a camp leader, I want the Responsibles I typed to stay in the order I
   typed them, so that the leader I named first stays named first.
4. As a camp leader, I want a standing group like « Équipe Thème » to remain
   one named entry, so that it prints once in the responsibles block instead
   of spelling out three abbreviations on every box.
5. As a camp leader, I want to mix a named group and a person on one
   Activity, so that « Équipe Thème with Maël » needs no new invention.
6. As a reader of a printed picasso, I want a tall box to show its
   Responsibles and its Teams on separate lines, so that I can read them at a
   glance instead of parsing one run of text.
7. As a reader, I want a short box to show both anyway, side by side, so that
   a thirty-minute Activity does not silently lose its Team.
8. As a reader, I want each block to end in an ellipsis when it does not fit,
   so that I can see that there is more rather than believing I have it all.
9. As a reader, I want the full list on hover, so that a clipped box is one
   gesture from being readable.
10. As a reader on a zoomed-out board, I want the stacked/side-by-side choice
    to still be right, so that zooming does not make boxes decide wrongly.
11. As a camp leader, I want to open a card and see each Responsible on its
    own row with their full name, so that I can tell Anne-Lise from Anne-Sophie.
12. As a camp leader, I want a blank row at the end of the list, so that
    adding someone needs no button I have to find first.
13. As a camp leader, I want to type into that blank row and see the same
    search list as today, so that nothing I already know changes.
14. As a camp leader, I want to type a name nobody has yet and press Enter to
    mint it, so that filling in a camp does not require setting up a roster
    first.
15. As a camp leader, I want Tab to take me into the Responsible field and
    then on to the Team field, so that the four fields still Tab in a cycle I
    can learn.
16. As a camp leader, I want the up and down arrows to walk the rows of the
    field I am in, and to wrap, so that I can reach the third Responsible
    without the mouse.
17. As a camp leader, I want those same arrows to walk the suggestion list
    when it is open, so that choosing from the list works exactly as it does
    today.
18. As a camp leader, I want Delete on a row to remove that Responsible, so
    that taking someone off is as quick as putting them on.
19. As a camp leader, I want to start typing on a row to replace the person on
    it, so that correcting a mistake is one motion.
20. As a camp leader working with the mouse, I want a ✕ on every row, so that
    removing a Responsible never requires the keyboard.
21. As a camp leader working with the mouse, I want a click on a row to open
    that row's list, so that replacing a person works the way clicking a field
    already does.
22. As a camp leader, I want the list to leave out people already on the
    Activity, so that I am not offered what I can already see.
23. As a camp leader, I want typing the exact name of someone already on the
    Activity to be refused visibly, so that I never end up with two Marions in
    my responsibles list.
24. As a camp leader, I want a whole card session — three Responsibles added,
    one removed, a name changed — to be one Ctrl+Z, so that undoing is
    undoing what I did, not what the app did.
25. As a camp leader, I want Escape on an open list to close the list and
    Escape again to abandon the card, so that the two-stage escape I already
    know still holds.
26. As a camp leader selecting several Activities, I want a field where they
    disagree to show `—` and write nothing unless I touch it, so that editing
    five Activities at once cannot quietly flatten four of them.
27. As a camp leader selecting several Activities, I want a card commit to put
    the same list on all of them, so that « these five are run by Soline and
    Bastien » is one action.
28. As a camp leader, I want the context menu's Responsible submenu to tick
    and untick rather than replace, so that adding Théo does not silently drop
    Marion.
29. As a camp leader, I want that submenu to stay open while I tick, so that
    giving an Activity three leaders is one visit to the menu.
30. As a camp leader, I want a mark that distinguishes « all of the selected
    have this one » from « some do », so that I know what a tick will do
    before I click it.
31. As a camp leader, I want « No responsible » to clear the whole list, so
    that undoing an assignment needs no repeated unticking.
32. As a camp leader, I want the Category submenu to close when I pick, so
    that a choice that is complete behaves as a choice that is complete.
33. As a camp leader, I want a run of ticks in one open menu to be one Ctrl+Z,
    so that undo matches what I think I did.
34. As a camp leader, I want Escape or a click away to close the kept-open
    menu, so that there is always an obvious way out.
35. As a camp leader, I want the menu's marks to update as I tick, so that I
    can see the state I am building.
36. As a leader opening a picasso saved by an older build, I want its single
    Responsible and Team to appear as one-element lists, so that no work is
    lost and nothing has to be re-entered.
37. As a leader, I want a Responsible deleted from the planning to vanish from
    every Activity that named them, so that the document cannot hold a
    dangling reference.
38. As a leader, I want to copy and paste Activities between Tracks and Days
    and keep their Responsibles and Teams, so that the clipboard carries what
    the Activity says.
39. As a leader, I want the Day leader header field to keep holding one
    person, so that a row whose meaning is « who leads today » stays
    unambiguous.
40. As a leader with long Team names, I want the escape hatch to be the column
    width, so that I can make the board fit my camp rather than the other way
    round — delivered by the next slice, and the reason the box does not count
    or abbreviate.

## Implementation Decisions

**The format.** `Activity.responsibleId` and `Activity.teamId` are replaced —
not supplemented — by:

```ts
interface Activity {
  // …
  /** Responsibles leading it, in the order they were added. Absent = none;
   *  never empty, never listing one twice (notes 201, 202). */
  responsibleIds?: string[]
  /** Participant Teams it is handed to, same rules (notes 207). */
  teamIds?: string[]
}
```

(The shape is inlined because it encodes decisions 201, 202 and 207 more
precisely than prose: optional-not-empty, ordered, deduplicated.)

- `doc.version` moves. The old fields disappear from the types, so the
  compiler locates every in-repo call site; there is no compatibility layer
  inside the app to delete later.
- A pure `upgradePlanning` in the model folds a legacy single id into a
  one-element list, and the loader calls it. One place, testable at the
  model's own seam (notes 220). This honours PLATFORM.md §3's additive rule
  where it applies — the file boundary — and is **not** the autosave exception
  of 2026-10-18.
- Validation follows the precedent `Responsible.members` and
  `Day.hiddenTrackIds` already set: an array of known ids, absent rather than
  empty, each listed once, each reported at its own path.
- `removeResponsible` and `removeTeam` filter the lists rather than deleting
  the field, extending the cascade they already perform.
- The clipboard's existing dangling-reference filter becomes a filter over
  each list.
- The two setters widen to take a list of ids, keeping the convention of a
  singular name with a plural argument (notes 86). Two new toggle mutations
  serve the menu: add-if-absent / remove-if-present over a set of Activities.

**What a box says.** The board's layout resolves both lists to arrays of
display strings — the abbreviation, falling back to the name for a
Responsible minted without one — and the painter does nothing but join them
with `", "` (notes 219). `BoardBox` therefore carries two string arrays where
it carried two nullable strings, and the add-only invariant between show and
edit mode is untouched: no field moves, widens or re-lanes.

**The box's arrangement** is a CSS container query on the box's content
element: `container-type: size`, which that element already qualifies for,
and a threshold written in `em` so it is font-relative. Stacked above the
threshold, two equal halves below it (`flex: 1 1 0`, never `1 1 auto`). No
JavaScript, no measurement, no count, no `+N` (notes 204, 212, 213). The `·`
that joined Responsible and Team disappears — two elements have nothing to
join.

**The card.** The session gains, per list field, the chosen ids and a row
index; the press vocabulary gains only `remove`, and `move` serves double
duty — the suggestion list when it is open, the rows when it is closed (notes
221). The refusal path is the one that already exists (shake, alarm ring,
nothing written), now also reached by typing a name already on the Activity
(notes 209). The « aucune … » row is dropped for these two fields and kept
for Category (notes 211). `mixed` generalises from value-equality to
set-equality; a commit writes the whole list (notes 210). One undo entry per
session, unchanged.

**The menu.** Its data gains a three-state mark and a flag saying an entry
leaves the menu open — set by the data, never derived in the component, so
the component stays ignorant of the domain (notes 54, 218). The component's
contract changes: it currently closes and then reports the pick, and it now
needs a way to be handed fresh items while open, preserving which submenu is
open and which row is active. The store grows a **menu session** beside the
editor session, making a run of ticks one undo entry, and reusing the
machinery the editor session already has.

**Vocabulary.** The domain words are unchanged: an Activity has Responsibles
and Teams, a Responsible with members is a team of leaders, a Team is a
participant group. Nothing in CONTEXT.md needs adding — « card », « row » and
« menu » are UI, not domain.

## Testing Decisions

A good test here asserts on **what came out**, never on how: a document, a
`BoardLayout`, a session value, a list of menu items, the selection, dirty,
undo depth. Never on markup — the DOM adapter has no seam by design (no jsdom
in the runner) and asserting on its nodes would freeze choices the print path
and Phone mode must be free to make differently.

Six seams, all of them already in use; no new test module and nothing new in
the runner:

- **The model's public face** — the format, the upgrade fold, validation, the
  cascades, the setters and the toggles. Prior art: the model's own tests and
  the format round-trip test that keeps the documented example honest.
- **The board's layout** — both lists resolved, the abbreviation fallback, a
  common activity, a Responsible on a Track its Day hides. Prior art: the
  board's activity-box tests, which already cover a Responsible and a Team
  reaching a box, and the team-of-leaders case.
- **The store, driven as the shell drives it** — the whole card: rows, the row
  cursor, the arrows' double duty, removal, the filtered list, the duplicate
  refusal, `—` over several Activities, whole-list replacement, one undo
  entry. Prior art: the three existing card test files, which drive
  `editorPress` and assert on the document and the session.
- **The menu as data** — three states, the stay-open flag, which submenus
  carry it. Prior art: the existing menu test, which builds menus without
  clicking anything.
- **The store's menu half** — a toggle over a selection, the session's single
  undo entry, a validating document after each. Prior art: the existing
  menu-store test.
- **A browser pass by hand**, ticket by ticket, for the painter, the card's
  adapter, the menu's component and the stylesheet — the container query at
  three box heights, the ✕, the click-to-open, the kept-open menu's marks
  updating. `npm run dev` serves the sample camp.

The sample camp in `dev/` gains an Activity with two Responsibles and two
Teams. Without it nothing in this slice is visible, and every name in it is
invented, as the repo requires.

Before any ticket is called done: four typecheck projects pass, the tests
pass, the build succeeds, and the feature was tried in a browser. Reading the
code is not trying it.

## Out of Scope

- **Header fields stay single-valued** (notes 206) — one Day leader per Day,
  one per Track. The header is the third slice's whole subject.
- **A lead or principal among an Activity's Responsibles** (notes 201). The
  list is flat; a camp that distinguishes « responsable » from « aide » uses
  `Responsible.role`.
- **Filtering the responsibles block to Responsibles actually used** (notes
  216) — refused on purpose, because the block lists camp staff, some of whom
  run nothing on the grid.
- **The three dedicated editors** the `↗` buttons point at. Still a named
  follow-up, and this slice sharpens the need: minting is now more frequent,
  and a Responsible minted with no name can only be fixed there.
- **Per-Track column width, row height, line density and zoom** — the next
  slice. They are the escape hatch for long lists, which is why this slice
  does not count or abbreviate.
- **Cross-document paste, the shortcut sheet, the Library, Phone mode, the
  print path.** Unchanged and untouched.

## Further Notes

Decision 212 is worth re-reading before anyone proposes a `+2` badge: it was
recommended, then rejected, because a count needs the line height known in
JavaScript, which would make the stylesheet and the painter two sources of
one truth — beside a container query already deciding the same thing. If a
cap is ever wanted, the honest form is one constant pushed from JavaScript
into CSS as a custom property, so there is still one source.

Decision 204's `em` threshold is the piece most likely to be mistaken for a
detail. The next slice's zoom scales a box's height without scaling its font;
a pixel threshold would drift the first time anyone zooms, and the bug would
look like « boxes sometimes choose the wrong layout » rather than like a unit
error.

The reversal to flag for whoever reads the activity-editor log next: notes 192
gave every reference field a « aucune … » row, and decision 211 takes it away
from two of the four.
