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

**Status:** ready-for-agent

- [ ] Dragging an activity's body moves it in time, to another timeline, and
      to another Day.
- [ ] The dragged box follows the pointer freely; a dashed outline shows the
      snapped landing place; the readout names it in words.
- [ ] A movement under 8 pixels is a click: nothing moves, nothing is pushed
      onto the undo stack.
- [ ] The landing time is always a multiple of the planning's own step.
- [ ] A drag past the grid's last hour lands at the last hour with the
      duration intact.
- [ ] A hidden timeline is never a landing place.
- [ ] A common activity moves Day to Day, and takes the width of the Day it
      lands on.
- [ ] Escape during a drag puts the activity back and writes nothing.
- [ ] Losing the window's focus or the pointer during a drag abandons it the
      same way.
- [ ] A drop that changes nothing pushes nothing onto the undo stack.
- [ ] One drag is one undo entry, and undo restores the selection with it.
- [ ] Nothing repaints between the grab and the drop.
- [ ] The board's measurements are read once per gesture.
- [ ] A test drives a drag and the equivalent `D`+arrow move and asserts they
      produce the same document.
- [ ] Tests go through the editor's store — the point, the measurements and
      the modifiers in, the resulting document out — and not through the
      geometry or the state machine directly.
- [ ] Typecheck, test and build are green, and a drag across Days and
      timelines has been done in a browser.
