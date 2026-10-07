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

**Status:** done

- [x] Dragging an activity near the board's left or right edge scrolls it
      horizontally; near the top or bottom, vertically.
- [x] The scroll speed grows with how far into the edge zone the pointer is,
      and stops when it leaves.
- [x] The preview keeps following while the board scrolls under a stationary
      pointer, and the outline keeps showing the true landing place.
- [x] Holding still at the edge until the board stops scrolling leaves the
      activity where the outline says, with no creep.
- [x] Feeding the gesture the same pointer position twice produces the same
      result as feeding it once — asserted in a test.
- [x] Scrolling during a drag does not cause the board's measurements to be
      re-read.
- [x] The scrolling stops when the drag ends, including when it is abandoned.
- [x] Typecheck, test and build are green, and a drag from one end of a long
      camp to the other has been done in a browser.

## Comments

**2026-10-07** — Built: `autoscrollBy` and its two constants in `src/drag.ts`,
the frame loop in `src/main.ts`, and `tests/autoscroll.test.ts` (7 tests). 289
tests pass (282 before); four typechecks and the build are green.

**Only the speed is arithmetic; the loop is the adapter's.** `autoscrollBy
(viewport, pointer)` answers how far the board should move this frame — zero
in the middle, growing with the depth into the edge zone, capped — on both
axes independently, so a drag into a corner travels diagonally. The constants
are the prototype's, tuned by hand: 40 pixels of edge zone, 18 pixels at most
in a frame, the speed being half the depth. Everything else is the shell's,
because only the shell can scroll an element.

**The one line this slice exists for** is in the loop: after each `scrollBy`
it calls `follow()`, which re-states the pointer's position — not a movement.
What is kept in `Grab` is the pointer in CLIENT coordinates, which does not
change while the board scrolls under a still hand; it is converted afresh each
frame by `clientX + scrollLeft - originX`, so the same hand means a different
place on the grid as the grid moves. Because `gestureAt` is a pure function of
the grab and the point, re-stating a point says the same thing twice and
nothing accumulates. That is the difference between a landing that follows the
scroll and an activity that creeps away from under a motionless hand.

**The test that proves it is labelled as load-bearing**, at the top of
`tests/autoscroll.test.ts` and again in its own comment, naming the bug it
exists to catch and the refactor that would introduce it (making `pointerAt`
stateful, or accumulating a delta instead of recomputing one from the grab).
Two more tests close the same door from other sides: the same drag delivered
in one jump and in a hundred intermediate positions produces identical
documents, and what is committed is asserted to equal the landing the preview
last promised, to the minute and the column.

**What is read each frame is the WINDOW, not the measurements.** The loop
reads the scroller's `getBoundingClientRect()` to know where its edges are;
that is where the viewport is, which has nothing to do with where the board's
content is. The gesture's own metrics are handed over once, at the grab — the
API has nowhere to pass them again — and a test freezes the object it lent to
prove nothing writes into it and that a scrolled board needs no new reading.
This is the pay-off of expressing the origins scroll-independently in ticket
05.

**Stopping is in one place.** `letGo()` cancels the pending frame, and every
ending comes through it: the drop, Escape, a pointer the system takes back,
and the window losing focus. A loop that outlived its gesture would keep
scrolling a board nobody is dragging on.

**Verification in a browser.** Headless Firefox produces no frames, so the
probe became the clock: `requestAnimationFrame` was replaced with a queue the
probe pumps, which drives the application's own loop one frame at a time with
everything else real. On the twelve-Day sample: a hand taken to the right edge
and then held perfectly still scrolled the board from 0 to 350 pixels over 25
frames while the readout walked from Day 1 to "Jour 6 · 2B · 09:30–09:45";
bringing the hand back to the middle stopped the scrolling dead; returning to
the edge, holding, and letting go without moving again landed the activity in
column 15, which is exactly the column the outline was showing — no creep; the
scrolling stopped at the drop; a second drag abandoned with Escape mid-scroll
left the activity where it was, stopped the loop and removed the outline; and
a hand held at the BOTTOM edge scrolled the grid from 0 to 300 and walked the
landing to "Jour 7 · 1B · 16:15–16:30".

**Still wanting a human's hand and eye:** the feel of the acceleration curve
at a real sixty frames a second — half the depth, capped at 18 pixels, is the
prototype's tuning and the only thing that can judge it is a hand; and a
trackpad, where a flick near an edge behaves differently from a held mouse.

**Deliberately not done:** autoscrolling for anything but a drag (a keyboard
move does not scroll the selection into view — nothing asked for it, and it
belongs with the roving-tabindex work of notes 53); an edge zone or a speed
that changes with the board's zoom; and any easing beyond the linear ramp.
