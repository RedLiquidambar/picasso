Status: ready-for-agent

# Annotations — free text on the board, no longer a Category

## Problem Statement

A leader who wants a loose line of text on the picasso (« Réveil chefs + prière », a title across three Tracks, a reminder beside an activity) has to fake it today: create an Activity, give it the transparent « Texte » Category, and live with what an Activity is. That fake drags in everything an Activity owns — lanes (the text shrinks the activities beside it and is shrunk by them), a Category, Responsibles and Teams that mean nothing for it, a one-line name field in its card, and a box that takes room. Text can't be aligned, can't grow with what it says, can't sit on top of an activity without displacing it, and « Texte » pollutes the Category list and the legend.

## Solution

A new object, the **Annotation**: text placed on the board, with no box and no background, always painted **on top of** the planning and never changing how the Activities under it are drawn. It moves, resizes, copies, cuts, pastes, deletes, is selected (click, Ctrl/Shift-click, arrows, lasso) and undone exactly like an Activity, anchored like one (a Track, or the whole Day). It has its own card — a large multi-line text field and a Left / Centre / Right alignment (vertical alignment is always top) — and it grows on its own when its text is too long.

It is made by `T` (from the selected Activity), by dragging **from right to left** on empty grid (left-to-right still makes an Activity), or from the context menu. The old « Texte » Category becomes a fixed **alias**: choosing it in a Category menu turns the Activity into an Annotation, and old files are converted when opened.

## User Stories

1. As a leader, I want to put a line of text anywhere on the board, so that I can write reminders that are not activities.
2. As a leader, I want an annotation to have no box and no background, so that it reads as a note written on the planning.
3. As a leader, I want annotations painted above the activities, so that a note placed over an activity is always readable.
4. As a leader, I want the activities under an annotation to keep their exact size and position, so that writing a note never rearranges my planning.
5. As a leader, I want to press `T` with an activity selected, so that a note is created next to it without reaching for the mouse.
6. As a leader, I want the note made by `T` to be one slot high, centred on the middle of the selected activity, so that it lands where I am looking.
7. As a leader, I want the annotation card to open right after `T`, so that I type the text straight away.
8. As a leader, I want `T` to do nothing and say why when several items are selected, so that I never get a pile of empty notes.
9. As a leader, I want `T` on a selected annotation to place a new one at the same spot, one slot lower, so that I can write a series of notes.
10. As a leader, I want to drag on empty grid from right to left to make an annotation, so that I can draw a note exactly the size I want.
11. As a leader, I want the outline to turn dotted as soon as the pointer passes to the left of where I pressed, so that I know what the release will create before I release.
12. As a leader, I want to cross back to the right and get an activity outline again, so that I can change my mind during the gesture.
13. As a leader, I want left-to-right dragging on empty grid to keep making an activity, so that nothing I know changes.
14. As a leader, I want a press with no travel to create nothing, so that the rule « a press commits nothing the hand has not confirmed » still holds.
15. As a leader, I want a « Nouvelle annotation ici » entry in the context menu of empty grid, so that I can create one without learning the gesture.
16. As a leader, I want the annotation card to open after a drag-create, so that the text follows the gesture.
17. As a leader, I want to move an annotation by dragging it, with the same snapped outline as an activity, so that placing it is familiar.
18. As a leader, I want to move an annotation with `D` + arrow, so that the keyboard works as for activities.
19. As a leader, I want to copy an annotation with Ctrl-drag or `C` + arrow, so that I can repeat a note on several days.
20. As a leader, I want to resize an annotation from its top and bottom edges, so that I choose its height.
21. As a leader, I want a side edge to flip an annotation between its Track and the whole Day, so that a title can span the Day.
22. As a leader, I want an annotation anchored to one Track or to the whole Day only, so that reordering Tracks never leaves it in an odd place.
23. As a leader, I want an annotation never to cross from one Day to another, so that the rule « one Day per item » holds.
24. As a leader, I want the annotation to keep its place when a Track is moved or hidden, so that it follows the same rules as activities.
25. As a leader, I want to type as much text as I like in a large multi-line field, so that a note is not limited to a line.
26. As a leader, I want text to wrap to the width of the annotation, so that I don't break lines by hand.
27. As a leader, I want to align the text left, centre or right with three buttons, so that a title can be centred over its Tracks.
28. As a leader, I want the text always aligned to the top, so that notes line up predictably.
29. As a leader, I want the annotation to grow in height when its text overflows, so that no text is cut off.
30. As a leader, I want the growth written when I close the card, rounded up to the next slot, so that the saved file and the screen agree.
31. As a leader, I want an annotation never to shrink by itself, so that a height I chose is respected.
32. As a leader, I want `Enter` to validate the card, `Ctrl+Enter` to validate and open the next item, `Ctrl+Shift+Enter` to validate and open the previous one, and `Shift+Enter` to insert a line break, so that each key has one meaning.
33. As a leader, I want `Escape` to abandon the card, so that I can back out of a note.
34. As a leader, I want an annotation left empty to be deleted when the card closes, so that I never keep an invisible item.
35. As a leader, I want the whole card (a create included) to be one undo entry, so that Ctrl+Z undoes what I just did.
36. As a leader, I want the activity card's `Shift+Enter` shortcut removed, so that every key means the same in both cards (`Ctrl+Enter` next, `Ctrl+Shift+Enter` previous).
37. As a leader, I want annotations to take part in arrow navigation along with activities, so that the keyboard reaches everything on the board.
38. As a leader, I want arrows to visit a column by start time, an activity before an annotation at equal start, so that the order is predictable.
39. As a leader, I want a whole-Day annotation to sit in the Day column of the path, as a common activity does.
40. As a leader, I want to select an annotation by clicking anywhere in its rectangle, so that I don't have to aim at the letters.
41. As a leader, I want a selection frame around a selected annotation, so that I see what I hold, drawn slightly narrower where it covers an activity so that both stay visible.
42. As a leader, I want the lasso (Shift-drag) to pick annotations as well as activities, so that I can move a mixed group.
43. As a leader, I want Ctrl-click and Shift-click to build a mixed selection, so that I can mix both kinds.
44. As a leader, I want move, copy, cut, paste and delete to work on a mixed selection, so that I never have to split it.
45. As a leader, I want cut, copy and paste of annotations inside the document, so that I can reuse a note across days.
46. As a leader, I want the Category, Responsible and Team entries to touch only the activities of a mixed selection, so that a mixed group is never an error.
47. As a leader, I want these entries greyed out when only annotations are selected, so that I see they do not apply.
48. As a leader, I want `Enter` on a selection of annotations only to open the annotation card on all of them, so that I can set them together.
49. As a leader, I want that card to write only what I touched (e.g. alignment right on twenty notes), so that untouched settings stay as they are.
50. As a leader, I want the alignment buttons to show lit when all selected annotations agree and none lit when they differ, so that I read the current state.
51. As a leader, I want the text field to stay editable on several annotations, so that I can write the same note at several places (« Réveil chefs »).
52. As a leader, I want that card to be one undo entry and to offer no `Ctrl+Enter` chain, so that it behaves as a single act on the selection.
53. As a leader, I want `Enter` on a mixed selection to open the activity card for its activities, so that the existing behaviour is kept.
54. As a leader, I want an annotation context menu with Modifier, Alignment (left / centre / right, direct), « Transformer en activité », Cut, Copy, Paste, Extend to the whole Day, Delete, so that everything is one right-click away.
55. As a leader, I want « Transformer en activité » to keep the text as the activity's name, so that I lose nothing.
56. As a leader, I want a fixed « Texte → annotation » entry in the Category lists (card, menu), so that I can turn an activity into a note from where I set categories.
57. As a leader, I want that conversion to drop the activity's Responsibles, Teams and Category and to be undoable, so that the loss is explicit and reversible.
58. As a leader, I want the « Texte » Category gone from the Categories editor and the legend, so that a note does not appear as a category of the camp.
59. As a leader opening an old file, I want activities that carried the « Texte » Category converted to annotations, so that my planning looks the same.
60. As a leader, I want that file to open and upgrade silently, with no loss of the rest, so that no saved file is bricked.
61. As a leader, I want annotations in the printout, cut at sheet boundaries and present on both sheets of a cut like activities, so that paper matches the screen.
62. As a leader, I want printed annotations to be black ink on the sheet, so that they are legible on a black-and-white machine.
63. As a leader, I want the thumbnails of the aperçu's page carousel to stay as they are, activities only, so that they remain schematic (decided: annotations do not appear there).
64. As a leader, I want annotations to follow the zoom like everything on the board, so that nothing is left behind at 20% or 300%.
65. As a leader, I want undo and redo to cover every annotation action, so that the editor stays safe.
66. As a leader, I want autosave and history to carry annotations, so that a crash costs no notes.
67. As a leader, I want annotations hidden in Lecture mode no differently from activities (shown, not editable), so that a read-only file shows them.
68. As a leader, I want the shortcut sheet (Aide) to list `T` and the annotation card's keys, so that I can find them.

## Implementation Decisions

- **Model.** A new `annotations` list sits beside `activities` in the planning document. An Annotation holds an opaque id, a Day, an optional Track (absent = the whole Day, exactly as for an Activity), a start and an end, the text, and an alignment (left, centre or right; absent = left). It has no Category, Responsible, Team or colour. Items stay inside one Day; start and end snap to the grid's `slotMinutes`.
- **Format.** The format version moves to **3**. `upgradePlanning` (the pure function that already folds version 1 into 2, at the file boundary and on history restore) also: converts every Activity whose Category is the old « Texte » (named so, transparent colour) into an Annotation, with its label as text, and removes that Category. A version-3 file is an invariant to be recorded in `PLATFORM.md`; no version-2 file may fail to open. The generated example in `format.md` and its test follow.
- **Mutations.** Create, move, copy, resize, flip Track/whole-Day, delete, set text, set alignment, convert activity → annotation, convert annotation → activity, cut/paste. Each is one pure mutation producing one undo entry; the card's whole visit is one entry, a create folded into it. Multi-selection edits write only the touched properties.
- **Board layout.** `layoutBoard` emits annotation boxes with a kind, in the same data (minutes and column indices) as Activity boxes, in a layer **after** the activities. Annotations are **excluded from the lane computation**: they never take or give room to an Activity. Selection, hit-testing, landing and navigation read the one box list, so they gain annotations with no second code path.
- **Geometry rules reused.** Landing, snapping, the whole-day flip threshold, clamping, column-edge measurement and the drag « subject box centre » rule apply unchanged. A click anywhere in an annotation's rectangle selects it (it wins over the activity beneath); the activity beneath stays reachable by arrows.
- **Painting.** No box, no background; text wraps to the box width, top-aligned, aligned per the annotation, in the theme's ink on screen and black on paper. A selected annotation shows the existing selection frame; where it overlaps an Activity the frame is drawn a little narrower so both stay visible. The painter keeps emitting rows and no pixels (the zoom is one font-size multiplier).
- **Auto-grow.** The stored end is authoritative. While the card is open the box may grow on screen to fit the text; on close the end is written, rounded **up** to the next slot, and never decreased automatically.
- **Navigation.** Annotations enter the column path with Activities. Order: start, then duration, then id, **Activities before Annotations at an equal start**. A whole-Day annotation sits in the Day column.
- **Lasso and mixed selection.** The lasso picks Activities and Annotations with the existing threshold and the existing hidden-Track rule. Move, copy, cut, paste and delete act on both kinds. Category/Responsible/Team edits and the « Texte » alias act on the Activities of the selection only, and are disabled when it holds none.
- **Creation.** `T`: with exactly one selected Activity, creates a one-slot annotation vertically centred on the middle of that Activity, in its column, and opens the card at once; with one selected Annotation, creates one at the same place one slot lower; with several items or none, does nothing and shows a transient message. Dragging on empty grid: the direction is decided **live** on the horizontal axis — right-to-left gives an Annotation (dotted outline), left-to-right an Activity; crossing back switches; a press without travel creates nothing; the card opens on release. The context menu of empty grid gains « Nouvelle annotation ici ».
- **Annotation card.** A large multi-line text field and three alignment buttons (vertical alignment fixed to top). `Enter` validates; `Ctrl+Enter` validates and opens the next item on the whole board in reading order; `Ctrl+Shift+Enter` validates and opens the previous; `Shift+Enter` inserts a line break; `Escape` abandons. Empty text on validation deletes the annotation. On several annotations (selection of annotations only) the card is one undo entry, its text field stays editable (it writes the same text to all if touched), the alignment buttons are lit only when all agree, no chain is offered. Chaining from an annotation card can land on an Activity (its own card opens) and vice versa.
- **Activity card.** `Shift+Enter` no longer chains to the previous activity; `Ctrl+Enter` (next) and `Ctrl+Shift+Enter` (previous) remain. This is a deliberate reversal of the fourth slice's shortcut, to be logged.
- **Context menu.** On an annotation: Modifier, Alignment (three direct entries), « Transformer en activité », Cut, Copy, Paste, whole-Day extend, Delete. The Category submenu and the card's Category list carry a fixed « Texte → annotation » entry that is not a Category of the document.
- **Clipboard.** The document-internal clipboard holds Activities and Annotations mixed.
- **Print.** Annotations are sliced by `planSheets`/`sliceLayout` like Activities (present on both sheets of a cut), painted above, in black. The thumbnails of the page carousel keep their « activities and nothing else » rule unless the ticket decides otherwise (story 63).
- **Autosave/history/recovery.** Annotations are part of the document the history stores; restore goes through `upgradePlanning`.
- **Modules touched (by role, no paths).** The document model (types, mutations, validation, upgrade), the board geometry (layout, hit, landing, navigate, lanes, print), the store and the gesture (pure), the editor/card state, the menu description, the keymap and the generated help, the painter and the DOM adapter, the sample camp.
- **Decisions to log in DECISIONS.md.** The new object and format 3; the alias and the removal of the « Texte » Category; the right-to-left rule; the card's keys and the `Shift+Enter` reversal; excluded from lanes; Activities-before-Annotations order; grow-on-close.

## Testing Decisions

- **Seam.** One seam, the highest existing one: the pure store, driven black-box with documents and key/pointer descriptions, plus `layoutBoard`'s data for geometry, as the repo does today. The painter and the DOM adapter in the shell have no test seam (no jsdom) and are checked **by hand in a browser** (`npm run dev`).
- **What makes a good test.** It asserts external behaviour — the document after a mutation, the layout data, the selection and card state after a key — never the module's internals or call order.
- **To cover.** Upgrade 2 → 3 (a « Texte » Activity becomes an Annotation, the Category is removed, nothing else changes, a version-3 file round-trips); each mutation and its single undo entry; `T` in each selection state; right-to-left versus left-to-right creation and the live switch; the no-travel press; whole-Day flip and Track anchoring; auto-grow rounded up on close and never shrinking; exclusion from lanes (an Activity under an Annotation keeps its width); arrow order with ties; lasso on mixed content; mixed-selection operations and the disabled entries; multi-annotation card (only touched properties written, lit/unlit alignment, one undo entry); keys of both cards, including the removal of the activity card's `Shift+Enter`; clipboard with both kinds; print slicing across a cut; the generated help lists the new keys.
- **Prior art.** `create.test.ts`, `create-card.test.ts`, `card*.test.ts`, `chain.test.ts`, `lasso.test.ts`, `multi-selection.test.ts`, `clipboard.test.ts`, `keymap.test.ts`, `menu*.test.ts`, `board-lanes.test.ts`, `format-doc.test.ts`, `print.test.ts` (and the model tests for `upgradePlanning`).
- **By hand, in a browser.** Drag-create with the dotted outline, the narrower selection frame over an Activity, the grow on close, the card, the context menus, the print and aperçu, at 100% and 300%.

## Out of Scope

- Text styling (bold, colour, font size, markdown) in annotations.
- Vertical alignment other than top; free pixel positioning.
- Annotations spanning several Days or several (non-whole-Day) Tracks.
- Cross-document paste of annotations.
- Phone mode behaviour for annotations.
- Live collaboration of annotations (the sync engine is not wired to the app).
- The activity library.
- A confirmation or an « undo toast » for the alias conversion beyond the ordinary undo.

## Further Notes

- The seam proposed above (the store plus `layoutBoard`'s data) was not confirmed with Julien before this was written; if he wants another, the Testing Decisions change, not the rest.
- Open detail left to the ticket author: whether the carousel thumbnails draw annotations (story 63).
- The test directory has no triage-label vocabulary file (`docs/agents/triage-labels.md` is absent), so the `ready-for-agent` label is recorded as the spec's `Status:` line.
- CONTEXT.md needs a new glossary entry « Annotation » (and the words to avoid: « text box », « label »), written with the first ticket.
