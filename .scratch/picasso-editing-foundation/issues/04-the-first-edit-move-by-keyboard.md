# 04: The first edit — move an activity with the keyboard

**What to build:** A leader selects an activity, holds `D` and presses an
arrow: the activity moves one step later or earlier, or one column left or
right — to another timeline, and on past the edge of a Day to the next Day.
Then ⌘Z puts it back. The bar says there is unsaved work, and closing the tab
asks first. ⌘S saves exactly as it did before any of this existed.

This is the first thing in Picasso that changes a planning, and it is
deliberately the keyboard rather than a drag: it exercises the entire spine —
select, compute a target, mutate, repaint, mark dirty, undo, save — with no
pointer machinery at all, so when the drag arrives the only new thing in it is
the pointer.

The arithmetic it brings is the arithmetic the drag will share: snap to the
planning's own step, clamp to the grid's hours with the duration preserved,
never land on a hidden timeline. Written once here, used by both, so the two
can never disagree about where the grid ends.

Undo is a stack of document snapshots held for this session only — it is not
written to the file, and it does not reach back past the moment you opened it.
One press is one entry, carrying the selection as it was, so undoing puts you
back looking at the thing that changed back. Dirty is **a position in that
stack compared with the position at the last save**, not a flag someone sets
and clears: undo your way back to what you saved and the document is honestly
clean again. It cannot be done by comparing documents, because saving stamps a
modification time and the saved document is therefore never the same object as
the one on screen.

Every change goes through the model's existing pure mutations. The store
sequences calls and remembers what comes back; it never assigns into a
document. A convenience that writes to the activity list directly is the one
thing most likely to go wrong here, and it would bypass every invariant the
model enforces.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] Holding `D` and pressing up or down moves the selected activity by one
      step of the planning's own grid; left or right moves it one column,
      crossing into the neighbouring Day where that is the next column.
- [ ] A move keeps the activity's duration, its identifier and everything it
      references.
- [ ] A move that would pass the grid's last hour stops there with the
      duration intact; one that would pass the first hour likewise.
- [ ] An activity never lands on a hidden timeline.
- [ ] ⌘Z undoes, ⌘⇧Z and Ctrl+Y redo; one keypress is one entry.
- [ ] Undo restores the selection as it was at the time of the change.
- [ ] A new edit after an undo discards the redo branch.
- [ ] The undo stack is capped, holds only this session, and nothing about it
      is written to the file.
- [ ] The bar shows unsaved work after an edit and stops showing it after a
      save.
- [ ] Undoing back to the last saved state makes the document clean again.
- [ ] Leaving the page with unsaved work warns first; with no unsaved work it
      does not.
- [ ] ⌘S saves, and a saved document contains no selection, cursor, undo or
      mode.
- [ ] The document is changed only through the model's existing mutations;
      nothing assigns into it.
- [ ] The model's and the board's existing tests pass untouched.
- [ ] Typecheck, test and build are green, and a keyboard move, an undo and a
      save have been done in a browser.
