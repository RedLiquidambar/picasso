// SPDX-License-Identifier: MIT
// The gesture, as arithmetic: a grab, a stream of points, and a description
// of what would happen if the hand let go now.
//
// Pure and DOM-free, like the store that drives it. Everything interesting
// about a drag — the threshold between a click and a drag, the clamp at the
// grid's last hour, a band stepping Day-wise, a modifier flipping half way
// through — is then a node test instead of something only a hand can try
// (notes 17).
//
// Three rules, all three learned at the prototype and all three load-bearing:
//
//  · **the target comes from how far the pointer has TRAVELLED since the
//    grab, never from what sits under it** (notes 69). That is what lets a
//    box be grabbed anywhere: hold one by its right-hand end and what you
//    are aiming is the box, not your finger. It matters most for a common
//    activity, which is wider than a column — asking what is under the
//    pointer mis-targets it every time.
//  · **the board is measured once** (notes 70). Every point arrives already
//    converted into the board's content space, scroll included, so a board
//    that scrolls under a still hand needs no new measurement — which is
//    what makes autoscrolling possible at all.
//  · **the preview is a description, not markup**: a clone at a FREE offset
//    and a dashed outline at the snapped landing. A box that jumped from
//    slot to slot was tried at the prototype and rejected by hand — it feels
//    sticky, and the outline carries the honesty the snapping was supposed
//    to carry (notes 22, reversed by 74).
//
// Shaped for what comes next: `GestureKind` has one value today and the
// resize and whole-day-extend slices add cases to `targetOf` rather than
// restructure anything.

import { minutesOf } from './board/clock.ts'
import { landActivity, snapToStep } from './board/landing.ts'
import type { Landing } from './board/landing.ts'
import type { BoardDay, BoardLayout, BoardMetrics, BoardPoint } from './board/layout.ts'
import type { PlanningDoc } from './model.ts'

/** What the hand is doing. `'resize-start' | 'resize-end' | 'span'` join it
 *  with their own slices; the machine is shaped so that they add a case. */
export type GestureKind = 'move'

/** Read LIVE on every point, because it may flip half way through a drag —
 *  Ctrl, never Alt: on Linux the window manager takes Alt-drag before the
 *  page ever sees it (notes 20, reversed at the prototype). Carried here;
 *  copying itself is a later slice. */
export interface Modifiers {
  copy: boolean
}

/** One gesture in flight. A value the store replaces, like everything else
 *  it holds — nothing here is written into. */
export interface Gesture {
  kind: GestureKind
  activityId: string
  metrics: BoardMetrics
  /** Where the pointer was at the grab, in the board's content space. */
  from: BoardPoint
  /** The activity's placement at the grab: what an abandoned drag goes back
   *  to — which costs nothing, since an abandoned drag wrote nothing. */
  before: Landing
  /** The column it was drawn in at the grab — a band's Day's first — and
   *  how many columns it covered. The step sideways is measured from here. */
  fromColumn: number
  /** True once the hand has travelled far enough for this to be a drag
   *  rather than a click. Sticky: coming back under the threshold does not
   *  turn a drag back into a click. */
  moved: boolean
}

/** What the adapter paints, and the whole of what it knows. */
export interface GesturePreview {
  activityId: string
  kind: GestureKind
  /** False below the threshold: the adapter shows nothing at all yet. */
  crossedThreshold: boolean
  /** Raw, unsnapped, in pixels: the clone that follows the hand. */
  freeOffset: { dx: number; dy: number }
  /** Where it would land if the hand let go now — snapped and clamped. */
  landing: Landing
  /** The same landing as a rectangle to outline, in the board's own units:
   *  columns across, minutes down. */
  outline: {
    column: number
    span: number
    offsetMinutes: number
    heightMinutes: number
  }
  copy: boolean
}

/**
 * Eight CSS pixels decide a click from a drag — confirmed by hand at the
 * prototype against four and twelve (notes 18). Absolute, never scaled with
 * the board's zoom: it is a property of the hand, not of the grid. At a
 * zoom where a slot is six pixels tall, a threshold expressed in slots
 * would turn a tremor into a rescheduled afternoon.
 */
export const DRAG_THRESHOLD_PX = 8

/** Where a gesture on `activityId` starts, or null when the board draws no
 *  box for it — nothing that cannot be seen can be grabbed. */
export function beginGesture(
  doc: PlanningDoc,
  layout: BoardLayout,
  kind: GestureKind,
  activityId: string,
  metrics: BoardMetrics,
  at: BoardPoint,
): Gesture | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  const box = layout.boxes.find((b) => b.activityId === activityId)
  if (activity === undefined || box === undefined) return null
  return {
    kind,
    activityId,
    metrics,
    from: at,
    before: {
      dayId: activity.dayId,
      trackId: activity.trackId ?? null,
      start: activity.start,
      end: activity.end,
    },
    fromColumn: box.column,
    moved: false,
  }
}

/**
 * The gesture after one more point, and what the adapter should show for
 * it. Idempotent: the same point twice describes the same thing, which is
 * what lets an autoscrolling board re-run it every frame with an unchanged
 * pointer (notes 71) without the activity creeping.
 */
export function gestureAt(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  at: BoardPoint,
  mods: Modifiers,
): { gesture: Gesture; preview: GesturePreview } {
  const dx = at.x - gesture.from.x
  const dy = at.y - gesture.from.y
  const moved = gesture.moved || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX
  const next = moved === gesture.moved ? gesture : { ...gesture, moved }
  // Below the threshold this is still a click: the landing is where the
  // activity already is, so an adapter that painted it anyway would paint
  // the truth.
  const landing = moved
    ? targetOf(doc, layout, next, { dx, dy }) ?? next.before
    : next.before
  return {
    gesture: next,
    preview: {
      activityId: next.activityId,
      kind: next.kind,
      crossedThreshold: moved,
      freeOffset: { dx, dy },
      landing,
      outline: outlineOf(layout, landing),
      copy: mods.copy,
    },
  }
}

/**
 * Where the activity would land, from the DISTANCE TRAVELLED. One case
 * today; resizing and the whole-day extend add theirs beside it.
 *
 * A common activity steps from Day to Day rather than column to column,
 * because it belongs to a whole Day and covers every Track of it — so its
 * horizontal step is the width of a DAY, not of a column (notes 72). It
 * will not step onto a Day that shows no column at all: that is a Day where
 * nothing is drawn, and a band there would simply vanish.
 */
function targetOf(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
): Landing | null {
  switch (gesture.kind) {
    case 'move': {
      const { colWidth, pxPerMinute } = gesture.metrics
      const startMinutes = snapToStep(doc, minutesOf(gesture.before.start) + delta.dy / pxPerMinute)
      if (gesture.before.trackId === null) {
        const dayId = dayAcross(layout, gesture.before.dayId, delta.dx, colWidth)
        return landActivity(doc, layout, gesture.activityId, { startMinutes, ...(dayId === null ? {} : { dayId }) })
      }
      const column = gesture.fromColumn + Math.round(delta.dx / colWidth)
      return landActivity(doc, layout, gesture.activityId, { startMinutes, column })
    }
  }
}

/**
 * The Day a band lands on, for a hand that has carried it `dx` from the Day
 * it was grabbed on. Null when no Day shows a column at all, which is a
 * board with nothing on it.
 *
 * Days are NOT all the same width: one that hides a Track is narrower than
 * its neighbours. So the distance travelled cannot be divided by "the width
 * of a Day" — doing that measured every Day crossed with the GRABBED Day's
 * ruler, and a drag across Days of differing widths drifted further out with
 * each one it passed. What travels with the hand is the band's centre, so
 * the Day it lands on is the one whose own centre is nearest to where that
 * centre has arrived. With Days of equal width that is exactly what rounding
 * gave; with unequal ones it is the answer rounding was approximating.
 *
 * A Day showing no column is not a candidate: a band there would be drawn
 * nowhere. It also has no width, so it never displaces the Days after it.
 */
function dayAcross(layout: BoardLayout, fromDayId: string, dx: number, colWidth: number): string | null {
  const centre = (day: BoardDay): number => (day.firstColumn + day.columnCount / 2) * colWidth
  const from = layout.days.find((d) => d.dayId === fromDayId)
  if (from === undefined) return null
  const landed = centre(from) + dx
  let best: BoardDay | null = null
  for (const day of layout.days) {
    if (day.columnCount === 0) continue
    if (best === null || Math.abs(centre(day) - landed) < Math.abs(centre(best) - landed)) best = day
  }
  return best === null ? null : best.dayId
}

/** The landing as a rectangle to draw a dashed line around: its first
 *  column and how many it covers — a band takes the width of the Day it
 *  lands on, which may be narrower than the one it came from — and its
 *  minutes from the top of the grid. */
function outlineOf(layout: BoardLayout, landing: Landing): GesturePreview['outline'] {
  const day = layout.days.find((d) => d.dayId === landing.dayId)
  const column = landing.trackId === null
    ? day?.firstColumn ?? 0
    : layout.columns.findIndex((c) => c.dayId === landing.dayId && c.trackId === landing.trackId)
  return {
    column: Math.max(column, 0),
    span: landing.trackId === null ? day?.columnCount ?? 1 : 1,
    offsetMinutes: minutesOf(landing.start) - minutesOf(layout.startTime),
    heightMinutes: minutesOf(landing.end) - minutesOf(landing.start),
  }
}

// ── Autoscrolling ──
//
// A camp is far wider than a screen, and the grid is taller than most
// windows: a drag from Tuesday to Saturday, or from the morning to the
// evening, reaches the edge with the activity still in hand and the board
// has to come to meet it.
//
// Only the SPEED is here, because only the speed is a decision. The loop
// that applies it belongs to the adapter, which is also the only thing that
// can scroll an element — and what it does with the answer is the one line
// this whole slice exists for: after each scroll it feeds the gesture the
// pointer's UNCHANGED position again. The hand is not moving; the grid is.
// `gestureAt` is a pure function of the grab and the point, so feeding it
// the same point twice says the same thing twice and nothing accumulates —
// which is what keeps an activity from creeping across the board while a
// leader holds perfectly still.

/** The board's visible rectangle, in the same coordinates the pointer
 *  arrives in — the scroller's own `getBoundingClientRect()`. This is NOT
 *  the gesture's metrics and does not touch them: those are measured once
 *  and expressed so that scrolling cannot invalidate them (notes 70). What
 *  is read here is where the WINDOW is, which has nothing to do with where
 *  the board's content is. */
export interface Viewport {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * How far the board is scrolled, and how far it COULD be — the second pair
 * measured once, at the grab, like every other measurement a gesture takes.
 *
 * Measuring the furthest it could be again, each frame, is wrong, and wrong
 * in a way that only shows up at the end of a long camp: the clone that
 * follows the hand is a transformed descendant of the scroller, and a
 * transformed box counts towards the scrollable overflow area. Drag that
 * clone downwards and the board's own scrollable height grows under it,
 * faster than the scroll can eat — so the board scrolls for ever past its
 * last Day, and snaps back the moment the clone is taken away at the drop.
 * Julien saw exactly that. The limits belong to the grab, not to the frame.
 */
export interface ScrollRoom {
  /** Where it is scrolled to now: this one does change, every frame. */
  left: number
  top: number
  /** The furthest it could be scrolled, as measured at the grab. */
  maxLeft: number
  maxTop: number
}

/** How near an edge the pointer has to be for the board to start coming to
 *  meet it, in pixels. Tuned by hand at the prototype. */
export const AUTOSCROLL_EDGE_PX = 40

/** The longest step one frame may take, so that a hand pushed hard into the
 *  corner scrolls fast without the board becoming unreadable. */
export const AUTOSCROLL_MAX_PX = 18

/** How far into the edge zone `at` is, as a signed step: nothing in the
 *  middle, growing with the depth, capped. */
function speed(at: number, low: number, high: number): number {
  if (at < low + AUTOSCROLL_EDGE_PX) return -Math.min(AUTOSCROLL_MAX_PX, (low + AUTOSCROLL_EDGE_PX - at) / 2)
  if (at > high - AUTOSCROLL_EDGE_PX) return Math.min(AUTOSCROLL_MAX_PX, (at - (high - AUTOSCROLL_EDGE_PX)) / 2)
  return 0
}

/**
 * How far the board should scroll this frame for a pointer at `at`: the
 * further into the edge zone, the faster, and zero as soon as the pointer
 * leaves it — which is what stops the loop.
 *
 * Both axes, independently, so a drag into a corner travels diagonally.
 */
export function autoscrollBy(
  viewport: Viewport,
  at: { clientX: number; clientY: number },
  room: ScrollRoom,
): { dx: number; dy: number } {
  return {
    dx: within(speed(at.clientX, viewport.left, viewport.right), room.left, room.maxLeft),
    dy: within(speed(at.clientY, viewport.top, viewport.bottom), room.top, room.maxTop),
  }
}

/** A step cut down to the room actually left: never past the content's end,
 *  never back before its start. Zero is returned as a plain zero and never as
 *  `-0`, which compares equal to it but is not it, and would show up as a
 *  difference in anything comparing two of these objects. */
const within = (by: number, at: number, max: number): number => {
  const room = by < 0 ? Math.max(0, at) : Math.max(0, max - at)
  const step = Math.min(Math.abs(by), room)
  return step === 0 ? 0 : by < 0 ? -step : step
}
