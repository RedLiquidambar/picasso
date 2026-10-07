# 03: Selection — clicking, and walking the board with the arrows

**What to build:** In edit mode, a leader clicks an activity and it announces
itself: a coloured ring and a soft glow, blue on a light board and white on a
dark one. Not a heavy dark border — on the soft colours a Category uses, that
reads as a mourning band and muddies the colour underneath. It is the glow that
carries the emphasis; the box's own fill barely changes, so you can still see
what Category it is while you work on it.

Then the arrows walk the board without touching the mouse. Up and down move
through the activities of the column you are in, in time order, **including the
Day's common activities** — a meal covers every timeline, and it would
otherwise be unreachable by keyboard. Left and right move to the next column at
a comparable time, skipping columns with nothing in them and continuing into
the next Day, so you can walk from Monday to Thursday.

The piece that makes this work is not obvious and is the reason this ticket
exists on its own: **the keyboard carries a column, not just a selected
activity**. After ↓ lands on a common activity — which belongs to every
timeline at once — the next ↓ must come back to the timeline you came FROM.
With only a selected activity there is nothing left to say which that was. So
what the editor remembers is a selection plus a cursor on a Day and a
timeline; a click sets that cursor to the column you clicked IN, which is also
what lets the same meal be selected from any of the timelines it covers. Left
and right move the cursor; up and down never do.

This ticket brings the editor's store into existence: the document, the
selection, the cursor. It holds the document as a **value it replaces**, never
one it mutates — the model's mutations are already pure and return new
documents, and that is what will make undo a stack of snapshots rather than a
diary of reversals. Nothing mutates it yet.

Show mode stays inert: no ring, no arrows, nothing selectable.

**Blocked by:** 01 (the boxes must carry their identifier), 02 (there must be a
mode to be inert in).

**Status:** ready-for-agent

- [ ] Clicking an activity in edit mode selects it; clicking empty grid
      deselects.
- [ ] A selected activity shows a ring and a glow, blue in the light theme and
      white in the dark one, with the Category colour still legible beneath.
- [ ] Up and down move through the activities of the cursor's column in time
      order, common activities included.
- [ ] After selecting a common activity, the next up or down continues on the
      timeline the cursor was on, not another.
- [ ] The same common activity can be reached from each of the timelines it
      covers.
- [ ] Left and right select the activity in the next column at the nearest
      time, skip empty columns and cross into the next Day; at the end of the
      board the selection stays where it is.
- [ ] A click sets the cursor to the column clicked in, including when the
      thing clicked is a common activity spanning several columns.
- [ ] The selection survives a repaint of the board.
- [ ] Nothing is selectable and no arrow key does anything in show mode.
- [ ] The editor's store is compiled under the DOM-free project and its tests
      run under node.
- [ ] The selection is stored as a list of identifiers plus the cursor, even
      though only one is ever selected here.
- [ ] Typecheck, test and build are green, and selection has been used in a
      browser in both themes.
