# 02: Delete, and the cursor that survives it

**Status:** done

**Blocked by:** 01

**What to build:** a leader presses `Delete` or `Backspace` and the selected
activity leaves the board. With several selected, they all leave, and one
undo brings them all back. Afterwards the selection is the previous
activity in the cursor's column — the next one when there is no previous,
and nothing at all when the column is now empty, though the cursor stays
where it was so an arrow key still has somewhere to walk from (notes 99).
Nothing asks for confirmation: undo is the safety, as it is for cut
(notes 52, 62).

This is the slice's tracer bullet. It is the only feature needing new model
code, it exercises the group path — one undo entry for N removals — and the
selection-after rule, and it carries no new geometry at all.

The model gains one function: a removal taking a *list* of activity ids and
doing one pass. Nothing in the document holds an activity's id — not the
view, not the Library, not a header field — so there is no referential work
to do. A singular name with a plural argument is this repo's convention for
an operation over several objects; the alternative is a loop in the store
building a list for a loop inside the mutation (notes 86).

- [x] `Delete` and `Backspace` both remove the selection, in edit mode only
- [x] A multi-delete is one undo entry, and undo restores both the
      activities and the selection that was live before it (notes 6, 7)
- [x] The previous activity in the cursor's column is selected afterwards;
      the next when there is no previous; neither when the column is empty,
      with the cursor intact
- [x] After a multi-delete the neighbour of the lowest member is selected
- [x] The new model function is tested in the model's own suite: an unknown
      id, an empty list, and every id in the document
- [x] Delete does nothing in show mode
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Pruning a Track with repeated `Delete`, and clearing three selected
      activities at once, were tried in a browser

## Comments

**2026-10-17 — built, one box left: the browser.** On branch `editor/delete`,
cut from `ee522ac` (ticket 01). `npm run typecheck` (four projects), `npm test`
(309 pass, 300 before: eight store tests and one model test) and
`npm run build` are green. No browser was available in the session that wrote
this, so the last box is untouched and the claim is not made.

What landed: `removeActivity(doc, activityIds)` in `model/mutations.ts` — one
`Set`, one `filter`, no referential work; `columnPath(layout, cursor)`
exported from `board/navigate.ts`; `deleteSelection()` on the store with a
`neighbourOf` helper beside `cursorAfter`; and in `main.ts` one `deleting(event)`
predicate plus four lines in the existing keydown handler.

Four things the ticket left open, decided here:

- **"The neighbour of the lowest member" is read as the neighbour of the
  activity that comes FIRST in the column's walk order** (topmost on the
  board), with the survivor sought above it and then below it, skipping the
  rest of the doomed. For a contiguous block — the case the rule exists for,
  a cleared afternoon — both readings of "lowest" give the same answer: the
  activity above the whole block. They differ only for a scattered
  multi-selection, where this reading leaves the ring above the topmost of
  them rather than in a gap between two of them.
- **Nothing is deleted in the cursor's column, nothing is selected.** When no
  removed activity is on the cursor's column path (an activity on a Track its
  Day hides, a cursor somewhere else entirely) the selection goes empty with
  the cursor intact, rather than ringing the nearest activity in a column the
  deletion never touched.
- **`deleteSelection` returns false when nothing it could delete is selected**,
  so the shell does not `preventDefault` — consistent with the arrows, where
  an untaken key belongs to the browser.
- **Ctrl, ⌘ and Alt spellings are refused; Shift is not, and key repeat is
  allowed.** Alt+Backspace is the browser's Back and Ctrl+Backspace is a
  word deletion; Shift is left through because a hand that has just
  shift-clicked a range may still be holding it. A held Delete prunes a
  column the way a held Backspace eats words, and each repeat is its own undo
  entry.

**Found outside this ticket, not fixed** (PARALLEL-WORK §6): the keydown
handler is on `window` and has no "the reader is typing" guard. Harmless
today — the shell has no text input — but the ticket that lands inline
editing (06) must stop Backspace from reaching `deleteSelection` while a
label is being edited, or renaming an activity will delete it.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
