# 06: The board scrolls while you drag

**What to build:** A camp is far wider than a screen. A leader dragging an
activity from Tuesday to Saturday reaches the edge of the window with the
activity still in hand, and the board scrolls to meet them — faster the further
into the edge they push — until they let go.

The subtlety worth building this alone for: while the board scrolls, **the hand
is not moving**. Every frame the grid slides beneath a stationary pointer, so
the landing place changes with nothing to signal it. The gesture must therefore
be re-evaluated each frame with the same point it already has, which means
feeding it the same position twice must be safe and must not accumulate. An
implementation that treats each call as a new pointer position produces an
activity that creeps across the board while the leader holds still.

This is also why the measurements taken once at the start of the gesture are
expressed so that the scroll is absorbed arithmetically rather than by
re-measuring: scrolling does not invalidate them, so there is nothing to
re-read at sixty frames a second.

Vertical as well as horizontal: the grid is taller than most windows too, and a
drag from the morning to the evening needs the same help.

**Blocked by:** 05.

**Status:** ready-for-agent

- [ ] Dragging an activity near the board's left or right edge scrolls it
      horizontally; near the top or bottom, vertically.
- [ ] The scroll speed grows with how far into the edge zone the pointer is,
      and stops when it leaves.
- [ ] The preview keeps following while the board scrolls under a stationary
      pointer, and the outline keeps showing the true landing place.
- [ ] Holding still at the edge until the board stops scrolling leaves the
      activity where the outline says, with no creep.
- [ ] Feeding the gesture the same pointer position twice produces the same
      result as feeding it once — asserted in a test.
- [ ] Scrolling during a drag does not cause the board's measurements to be
      re-read.
- [ ] The scrolling stops when the drag ends, including when it is abandoned.
- [ ] Typecheck, test and build are green, and a drag from one end of a long
      camp to the other has been done in a browser.
