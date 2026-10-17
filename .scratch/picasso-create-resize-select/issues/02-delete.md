# 02: Delete, and the cursor that survives it

**Status:** ready-for-agent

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

- [ ] `Delete` and `Backspace` both remove the selection, in edit mode only
- [ ] A multi-delete is one undo entry, and undo restores both the
      activities and the selection that was live before it (notes 6, 7)
- [ ] The previous activity in the cursor's column is selected afterwards;
      the next when there is no previous; neither when the column is empty,
      with the cursor intact
- [ ] After a multi-delete the neighbour of the lowest member is selected
- [ ] The new model function is tested in the model's own suite: an unknown
      id, an empty list, and every id in the document
- [ ] Delete does nothing in show mode
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Pruning a Track with repeated `Delete`, and clearing three selected
      activities at once, were tried in a browser
