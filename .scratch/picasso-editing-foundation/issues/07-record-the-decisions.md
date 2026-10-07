# 07: Record the decisions

**What to build:** No code. The documents that a later session will read before
re-opening something already settled.

`docs/DECISIONS.md` gains entries for what this tree decided, each with its
reasoning rather than just its conclusion — especially the reversals, which are
the ones a later reader will otherwise undo in good faith:

- **Gestures are hand-rolled on pointer events, not Moveable + Selecto.** A
  reversal of `architecture.md` §5, which plans the two libraries and then
  spends itself describing how to turn almost all of the first one off.
  Timeline columns are categorical, not continuous — you snap to a timeline,
  you do not slide between two — and the file's promise is to be
  self-contained.
- **The editor holds a succession of document snapshots, never one it
  mutates.** The mutations were already pure; this is what makes undo a stack
  and dirty a position in it.
- **The mode invariant is graded**: show and print strictly identical, edit
  additive only, phone exempt because it is a different arrangement for a
  different use.
- **Phone mode will be its own entry point, not a fourth mode** of the board's
  layout.
- **Held letters rather than modifier keys**, because every natural
  modifier-plus-arrow is already taken by browser navigation or the window
  manager.
- **A file always opens in show mode.**
- **The drag preview is a free clone with a snapped outline** — reversed at the
  prototype against a snapped box.
- **The snap step is the planning's own step; the gridline density is a
  separate display setting.**

`docs/architecture.md` §4's runtime map is corrected: its one-line `store.ts`
understates what the editor's store owns, and the inverse geometry and the
gesture machine are missing from it. §5 is rewritten around the hand-rolled
gesture, keeping what is still true — resize on the vertical edges only,
snapping to the grid's step and not to other activities' edges, the library
drag left open.

The design log and the spec in this tree stay as they are: they are the
reasoning, and `DECISIONS.md` is the conclusion.

**Blocked by:** 06.

**Status:** ready-for-agent

- [ ] `docs/DECISIONS.md` carries an entry for each decision listed above,
      dated, in the file's existing language and format, each saying why and
      not only what.
- [ ] Every entry that reverses an earlier position says so explicitly and
      names what it reverses.
- [ ] `docs/architecture.md` §4 names the editor's store, the inverse geometry
      and the gesture machine, and describes what each owns.
- [ ] `docs/architecture.md` §5 no longer plans Moveable or Selecto and
      describes the gesture actually built.
- [ ] No claim in either document describes something that does not exist;
      anything still unbuilt says so.
- [ ] `CLAUDE.md`'s "next step is the editor" paragraph reflects where the work
      now stands.
