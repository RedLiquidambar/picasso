# 05: Drag an activity to another time, timeline or Day

**What to build:** The gesture the whole product is about. A leader takes hold
of an activity and drags it: the box follows the hand freely, with no snapping
at all, while a dashed outline shows the snapped place it will actually land.
Release and it lands there. The readout says where in words — the Day, the
timeline, the hours — because a drop at the far edge of a wide board is not
always something you can see.

The free box with a snapped outline is a decision taken by hand at the
prototype, against the obvious alternative of a box that jumps from slot to
slot. Both arguments were sound and only the hand could settle it: a snapped
box feels sticky under the fingers, and the outline carries the honesty the
snapping was supposed to carry.

A movement of less than 8 pixels is a click, not a drag, and changes nothing —
that threshold is about the steadiness of a hand and is measured in pixels on
screen, never in slots, so that it does not change meaning when the board is
zoomed. What gets created is at least one slot long whatever the pixels said.

The target is computed from **how far the pointer has travelled since you
grabbed**, never from what sits underneath it. That is what makes grabbing a
box anywhere work: hold a box by its right-hand end and the thing you are
aiming is the box, not the pointer. It matters most for a common activity,
which is wider than a column — asking what is under the pointer would
mis-target it every time.

Escape puts it back. So does anything else that interrupts: the window losing
focus, the system taking the pointer. An abandoned drag leaves the document,
the selection and the undo stack exactly as they were — it writes nothing, so
there is nothing to reverse.

A common activity moves from Day to Day rather than column to column, since it
belongs to a whole Day; landing on a Day that hides a timeline it simply takes
that Day's width. Hidden timelines are never a drop target.

Two constraints discovered at the prototype that the implementation must
respect. **Nothing may repaint while a gesture is in flight** — the element
being dragged holds the pointer capture, and replacing it kills the drag at the
next movement; so the preview is applied to the live element and only the drop
repaints. And the board's measurements are read **once**, when the gesture
begins; every later point is converted by adding the scroll offset, so that
scrolling during a drag cannot invalidate them.

What the editor exposes is a description, not markup — the adapter paints a
clone at the free offset and an outline at the snapped landing, and nothing
else. From the prototype, trimmed to the parts that encode decisions:

```ts
interface GesturePreview {
  crossedThreshold: boolean                 // false below 8px: show nothing yet
  freeOffset: { dx: number; dy: number }    // raw, for the clone that follows the hand
  landing: { dayId: string; trackId: string | null; start: TimeOfDay; end: TimeOfDay }
  outline: { column: number; span: number; offsetMinutes: number; heightMinutes: number }
}
```

The inverse geometry arrives here, as a pure function from a point and the
board's measurements to a Day, a timeline and a time — the counterpart of the
rectangle function from ticket 01, and the thing phone mode and a future touch
gesture will reuse with their own numbers. The gesture itself is a pure state
machine, shaped from the start to carry resizing and the whole-day extension
that come in later slices, so that those add cases rather than restructure it.

**Blocked by:** 04 (the snapping, clamping, undo and dirty it reuses).

**Status:** done

- [x] Dragging an activity's body moves it in time, to another timeline, and
      to another Day.
- [x] The dragged box follows the pointer freely; a dashed outline shows the
      snapped landing place; the readout names it in words.
- [x] A movement under 8 pixels is a click: nothing moves, nothing is pushed
      onto the undo stack.
- [x] The landing time is always a multiple of the planning's own step.
- [x] A drag past the grid's last hour lands at the last hour with the
      duration intact.
- [x] A hidden timeline is never a landing place.
- [x] A common activity moves Day to Day, and takes the width of the Day it
      lands on.
- [x] Escape during a drag puts the activity back and writes nothing.
- [x] Losing the window's focus or the pointer during a drag abandons it the
      same way.
- [x] A drop that changes nothing pushes nothing onto the undo stack.
- [x] One drag is one undo entry, and undo restores the selection with it.
- [x] Nothing repaints between the grab and the drop.
- [x] The board's measurements are read once per gesture.
- [x] A test drives a drag and the equivalent `D`+arrow move and asserts they
      produce the same document.
- [x] Tests go through the editor's store — the point, the measurements and
      the modifiers in, the resulting document out — and not through the
      geometry or the state machine directly.
- [x] Typecheck, test and build are green, and a drag across Days and
      timelines has been done in a browser.

## Comments

**2026-10-07** — Built: `hitBoard` in `src/board/hit.ts` (the inverse geometry,
beside `boxRect` where ticket 01 marked the spot), `src/drag.ts` (the pure
gesture machine), the gesture API in `src/store.ts`, the pointer adapter with
its floating clone, dashed outline and readout in `src/main.ts`, and
`tests/drag.test.ts` (17 tests). 282 tests pass (265 before); four typechecks
and the build are green.

**The target comes from the distance travelled, never from what is under the
pointer.** `Gesture` keeps where the hand took hold and what the activity's
placement and column were at that moment; every point is a delta from there,
turned into whole columns (`round(dx / colWidth)`) and minutes
(`dy / pxPerMinute`, snapped by `snapToStep` and clamped by `landActivity`).
That is what lets a box be grabbed anywhere, and it is the only reading that
works for a common activity, which is wider than a column — its horizontal
step is the width of its own DAY, so dragging a meal one column sideways is
not yet another Day (notes 69, 72). It will not step onto a Day that shows no
column: that is a Day where nothing is drawn, and a band there would vanish.

**Nothing repaints between the grab and the drop**, and it is enforced twice
rather than hoped for. In the store, a gesture in flight refuses
`clickBoard`, `walk`, `moveSelection`, `undo`, `redo`, `setMode` and a second
`beginGesture`, and `pointerAt` never announces — a test subscribes and counts
zero notifications across ten points and exactly one at the drop. In the
shell, `render()` returns early while a grab is live. The selection at the
grab is the one state change that does happen, and it goes through
`markSelection`, which touches classes on boxes already on screen.

**The board is measured once.** `BoardMetrics` lives in `hit.ts` and its
origins are deliberately scroll-independent (`rect.left + scrollLeft`), so a
point is `clientX + scrollLeft - originX` and a board scrolling under a still
hand is absorbed arithmetically. The API has nowhere to pass metrics a second
time — `pointerAt` takes a point and modifiers, nothing else — which is the
shape ticket 06 needs: autoscroll re-runs `pointerAt` with an UNCHANGED point
every frame, and a test holds that doing so describes exactly the same thing
(notes 71).

**`hitBoard` does not snap**, which is a deliberate departure from the one
line in the spec that said it would. Only the document knows the planning's
step, and snapping already lives once, in `board/landing.ts`, composed with
the clamping it has to be composed with (ticket 04). A second copy inside the
inverse geometry is exactly what `hit.ts` exists to prevent. What `hitBoard`
answers is where a point IS — a column, a Day, a Track, and minutes clamped to
the grid's hours — and it has a second caller already: the click's column,
which ticket 03 had to compute by hand in the shell, is now this function's
answer.

**The two halves meet.** `boxRect` is columns across and pixels down because
CSS grid resolves a column's `7rem`; `hitBoard` is asked in pixels and answers
with a column index, so the round trip closes. The preview is the same pair of
units: `outline` is `{ column, span, offsetMinutes, heightMinutes }` and the
adapter multiplies by the two numbers it measured.

**One acceptance criterion deserves naming: the drag and `D`+arrow produce
the same document.** The test does one step down and one column right both
ways and compares `doc.activities` and the selection — and again at the grid's
wall, where the clamping is the arithmetic most likely to be written twice.
They agree because they call the same `landActivity`; `commitGesture` and
`moveSelection` differ only in where the wanted start and column came from.

**Decisions the ticket left open.** A drop is torn down in the DOM *before* the
commit, because the commit repaints and tearing down afterwards would be
tearing down nodes that are already gone. `.board-editing` is put on the frame
in edit mode so the stylesheet can offer a `grab` cursor — markup, not
geometry, so the add-only invariant (which is about `BoardLayout`) is
untouched. The readout is its own element in the bar rather than the save
status: the two speak at different moments about different things. And
`samePlace` was widened to compare an activity with a placement, since a
common activity has no `trackId` key where a landing spells it `null`.

**Verification in a browser** (headless Firefox, real `PointerEvent`s on the
built sample): grabbing a box sets no clone at all; a 3-pixel move still shows
nothing; a real move produces the floating clone, a dashed outline one column
wide at the snapped place, a faded source, and the readout "Jour 1 · 3B ·
08:15–08:30"; **the board element is identically the same node throughout the
drag**, and only the drop replaces it; after the drop the box is in the next
column, one slot lower, and the bar says there is unsaved work; a second drag
interrupted by Escape leaves everything exactly where it was, clone and
outline removed; Ctrl+Z puts the first drag back and the bar goes quiet.

**Still wanting a human's hand and eye:** the feel of the free clone against
the outline at a real frame rate (the decision it encodes was made by hand,
and only a hand can confirm the implementation honours it); a drag with a real
mouse across several Days, where the board has to be scrolled by hand because
autoscroll is ticket 06; the dark theme's outline; and a touch device, which
is phone mode's problem but which this code will meet first.

**Deliberately not done:** autoscroll (ticket 06 — `pointerAt` is idempotent
precisely so that it can be added without touching anything here); copying,
whose `Modifiers { copy }` is carried through the preview and read live but
changes nothing; resizing and the whole-day extend (`GestureKind` names where
they plug into `targetOf`, and `drag.ts` is a switch with one case so they add
one); creating by dragging on empty grid; and multi-selection moves.

**For ticket 06's author:** everything you need is already arithmetic.
Autoscroll is a loop that calls `store.pointerAt(lastPoint, mods)` with the
point unchanged after each `scrollBy` — the metrics stay valid by
construction, and the clone and outline are positioned in the board's content
space, so they travel with the grid rather than freezing on it. `grab` in
`main.ts` is where the last point belongs, and `letGo()` is where the loop
must be stopped.
