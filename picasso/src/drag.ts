// SPDX-License-Identifier: MIT
// The gesture, as arithmetic: a grab, a stream of points, and a description
// of what would happen if the hand let go now.
//
// Pure and DOM-free, like the store that drives it. Everything interesting
// about a gesture — the threshold between a click and a drag, the clamp at
// the grid's last hour, a band stepping Day-wise, a modifier flipping half
// way through — is then a node test instead of something only a hand can
// try (notes 17).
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
// A gesture is about a SUBJECT, and that is what lets five gestures share
// one machine (notes 85): a move is about SEVERAL activities, an edge is
// about one, a create is about a place on the grid where no activity exists
// yet, and a lasso is about no activity at all. Written as three entry
// points instead, each would carry its own copy of the threshold, the
// once-per-gesture metrics and autoscroll's idempotent re-entry, and the
// copies would drift apart.
//
// Every kind is answered for today. Each was turned on by an entry added to
// the `ANSWERS` table here — never a restructuring.

import { minutesOf } from './board/clock.ts'
import { columnPosition, edgeOf, hitRect } from './board/hit.ts'
import type { BoardRect } from './board/hit.ts'
import { landBetween, landEdge, landGroup, landOnTrack, landWholeDay, snapToStep } from './board/landing.ts'
import type { Landing } from './board/landing.ts'
import { footprintOf } from './board/layout.ts'
import type { BoardDay, BoardLayout, BoardMetrics, BoardPoint, BoardSpot } from './board/layout.ts'
import { WIDTH_RANGE, placedItem } from './model.ts'
import type { PlanningDoc } from './model.ts'

/**
 * What a gesture is ABOUT.
 *
 * `'span'` is the whole-day extend, named for what it changes rather than
 * for the edge it is dragged from: both side edges do the same thing, and
 * one of them does it in reverse. It carries the `side` grabbed, because
 * "outward" is leftward from the left edge and rightward from the right. `'create'` carries the spot the hand
 * pressed on — the one absolute position a create needs (notes 100), after
 * which it is deltas like everything else. A lasso carries nothing at all:
 * its rectangle is the grab and the current point.
 */
export type GestureSubject =
  | { kind: 'move'; ids: readonly string[] }
  | { kind: 'resize-start' | 'resize-end'; id: string }
  | { kind: 'span'; id: string; side: 'left' | 'right' }
  | { kind: 'create'; spot: BoardSpot }
  | { kind: 'lasso' }
  /**
   * A column's edge dragged: a Track's (`trackId`), or the time axis's (null).
   * It carries what the adapter measured at the grab, as `create` carries its
   * spot — the edge's place on the board (`edgeX`, in content space), the
   * width it has now in pixels, and the pixels of one character width — so
   * that this stays arithmetic and no unit is guessed here (notes 236, 237).
   */
  | { kind: 'width'; trackId: string | null; edgeX: number; widthPx: number; chPx: number }

/** What the hand is doing: the subject's own tag, so that the two can never
 *  name different sets. */
export type GestureKind = GestureSubject['kind']

/** Read LIVE on every point, because it may flip half way through a drag —
 *  Ctrl, never Alt: on Linux the window manager takes Alt-drag before the
 *  page ever sees it (notes 20, reversed at the prototype). It means
 *  something for a move and nothing for an edge: there is no such thing as
 *  resizing a copy. */
export interface Modifiers {
  copy: boolean
}

/** One activity in hand: where it was at the grab, and the column it was
 *  drawn in. A move holds several, an edge gesture holds one, a create and
 *  a lasso hold none. */
export interface Held {
  activityId: string
  /** The placement at the grab: what an abandoned gesture goes back to —
   *  which costs nothing, since an abandoned gesture wrote nothing. */
  before: Landing
}

/** One gesture in flight. A value the store replaces, like everything else
 *  it holds — nothing here is written into. */
export interface Gesture {
  subject: GestureSubject
  metrics: BoardMetrics
  /** Where the pointer was at the grab, in the board's content space. */
  from: BoardPoint
  held: readonly Held[]
  /** True once the hand has travelled far enough for this to be a drag
   *  rather than a click. Sticky: coming back under the threshold does not
   *  turn a drag back into a click. */
  moved: boolean
}

/** A landing as a rectangle to draw a dashed line around, in the board's
 *  own units: columns across, minutes down. */
export interface Outline {
  column: number
  span: number
  offsetMinutes: number
  heightMinutes: number
}

/** Where one activity in hand would land, and the outline that says so. */
export interface PreviewLanding {
  activityId: string
  landing: Landing
  outline: Outline
}

/** The rectangle a lasso has swept, in the board's content space. */
export type LassoRect = BoardRect

/**
 * What the adapter paints, and the whole of what it knows — a union on the
 * subject's tag.
 *
 * All five share the threshold and nothing else, because that is all they
 * genuinely have in common: a move drags a clone and an edge does not, a
 * create has no activity to clone, and a lasso paints a rectangle rather
 * than a landing. Sharing more would mean a field that means nothing for
 * three of the five, which is the shape where a reader has to work out
 * which fields this kind honours.
 */
export type GesturePreview =
  | {
      kind: 'move'
      crossedThreshold: boolean
      /** Raw, unsnapped, in pixels: the clone that follows the hand. */
      freeOffset: { dx: number; dy: number }
      /** One per activity in hand, the grabbed one first. They land as a
       *  BLOCK — one time, one number of columns, clamped as a whole (notes
       *  24) — so the adapter outlines them all and nothing else. */
      landings: readonly PreviewLanding[]
      /** Ctrl is held: the drop makes copies at these landings and the
       *  originals stay where they are. Live — it may flip mid-drag. */
      copy: boolean
    }
  | {
      kind: 'resize-start' | 'resize-end' | 'span'
      crossedThreshold: boolean
      /** Exactly one: an edge belongs to a single activity, and a group is
       *  never resized (notes 11). */
      landings: readonly PreviewLanding[]
    }
  | {
      kind: 'create'
      crossedThreshold: boolean
      /** Where the new activity would be. There is no clone and no free
       *  offset: nothing exists yet to follow the hand. */
      landing: Landing
      outline: Outline
      /** The pointer is LEFT of where it was pressed: the release makes an
       *  annotation, and the adapter outlines it dotted. Live — crossing back
       *  to the right makes an activity again. */
      note: boolean
    }
  | {
      kind: 'width'
      crossedThreshold: boolean
      trackId: string | null
      /** Where the guide line is, in the board's content space: the edge as
       *  the hand would leave it, floor and ceiling included. Nothing reflows
       *  until the release (notes 232). */
      guideX: number
      /** The width that release would write, in character widths. */
      width: number
    }
  | {
      kind: 'lasso'
      crossedThreshold: boolean
      rect: LassoRect
      /** Where the hand is: the release point, if it lets go now. */
      to: BoardPoint
      /** What it would take hold of, so that the store can ring them and
       *  the adapter needs to know nothing about what it swept. */
      ids: readonly string[]
    }

/**
 * Eight CSS pixels decide a click from a drag — confirmed by hand at the
 * prototype against four and twelve (notes 18). Absolute, never scaled with
 * the board's zoom: it is a property of the hand, not of the grid. At a
 * zoom where a slot is six pixels tall, a threshold expressed in slots
 * would turn a tremor into a rescheduled afternoon.
 */
export const DRAG_THRESHOLD_PX = 8

/** Where a gesture on `subject` starts, or null when it cannot start at
 *  all: a kind not yet answered for, or an activity the board draws no box
 *  for — nothing that cannot be seen can be grabbed. */
export function beginGesture(
  doc: PlanningDoc,
  layout: BoardLayout,
  subject: GestureSubject,
  metrics: BoardMetrics,
  at: BoardPoint,
): Gesture | null {
  if (ANSWERS[subject.kind] === undefined) return null
  const held = holdOf(doc, layout, subject)
  if (held === null) return null
  return { subject, metrics, from: at, held, moved: false }
}

/** The activities a subject takes hold of, or null when one it names is not
 *  on the board. A move of nothing is not a move; a create and a lasso hold
 *  nothing and that is not the same as failing. */
function holdOf(doc: PlanningDoc, layout: BoardLayout, subject: GestureSubject): readonly Held[] | null {
  switch (subject.kind) {
    case 'move': {
      const held = subject.ids.map((id) => holdOne(doc, layout, id)).filter(isHeld)
      return held.length === subject.ids.length && held.length > 0 ? held : null
    }
    case 'resize-start':
    case 'resize-end':
    case 'span': {
      const one = holdOne(doc, layout, subject.id)
      return one === null ? null : [one]
    }
    case 'create':
    case 'lasso':
    case 'width':
      return []
  }
}

const isHeld = (held: Held | null): held is Held => held !== null

function holdOne(doc: PlanningDoc, layout: BoardLayout, activityId: string): Held | null {
  const activity = placedItem(doc, activityId)
  // nothing that cannot be seen can be grabbed
  if (activity === undefined || footprintOf(layout, activityId) === undefined) return null
  return {
    activityId,
    before: {
      dayId: activity.dayId,
      trackId: activity.trackId ?? null,
      start: activity.start,
      end: activity.end,
    },
  }
}

/**
 * The gesture after one more point, and what the adapter should show for
 * it. Idempotent: the same point twice describes the same thing, which is
 * what lets an autoscrolling board re-run it every frame with an unchanged
 * pointer (notes 71) without the activity creeping.
 *
 * The preview is null for a kind nothing answers for — which `beginGesture`
 * has already refused, so in practice it is null only for a gesture that was
 * never allowed to start.
 */
export function gestureAt(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  at: BoardPoint,
  mods: Modifiers,
): { gesture: Gesture; preview: GesturePreview | null } {
  const dx = at.x - gesture.from.x
  const dy = at.y - gesture.from.y
  const moved = gesture.moved || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX
  const next = moved === gesture.moved ? gesture : { ...gesture, moved }
  const answer = ANSWERS[next.subject.kind]
  return {
    gesture: next,
    preview: answer === undefined ? null : answer(doc, layout, next, { dx, dy }, mods),
  }
}

/** What one kind of gesture describes, given how far the hand has come. */
type Answer = (
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
  mods: Modifiers,
) => GesturePreview

/**
 * The kinds this machine answers for, and what each one says.
 *
 * ONE table, deliberately, and not a list of allowed kinds beside a switch
 * that implements them: a gate the compiler cannot relate to its own
 * implementation is a gate that goes stale, and the failure it produces is
 * the worst one available. A kind let through with nothing to describe still
 * STARTS a gesture — so the adapter takes the pointer capture and calls
 * `preventDefault`, the box sticks to the hand, nothing is painted, and the
 * drop is thrown away. Here, turning a kind on IS writing its answer, and
 * there is nowhere left to forget.
 *
 */
const ANSWERS: Partial<Record<GestureKind, Answer>> = {
  move: movePreview,
  create: createPreview,
  // The two vertical edges are ONE answer, given which edge it is about:
  // the arithmetic is the same and only the edge that moves differs, and
  // the kind is where that is already written down. `'span'` shares the
  // preview's shape and none of this arithmetic: it reads the horizontal
  // travel, and flips an activity between a Track and the whole Day.
  'resize-start': (doc, layout, gesture, delta) => edgePreview(doc, layout, gesture, delta, 'start'),
  'resize-end': (doc, layout, gesture, delta) => edgePreview(doc, layout, gesture, delta, 'end'),
  span: spanPreview,
  lasso: lassoPreview,
  width: widthPreview,
}

/**
 * A lasso: the rectangle between the grab and the hand, and the activities
 * it touches — none below the threshold, where this is still a click and a
 * click selects nothing (notes 92).
 *
 * Nothing here reads a modifier: that it is shift's is the adapter's
 * business, and this is the same arithmetic however it was asked for.
 */
function lassoPreview(
  _doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
): GesturePreview {
  const to = { x: gesture.from.x + delta.dx, y: gesture.from.y + delta.dy }
  const rect = {
    left: Math.min(gesture.from.x, to.x),
    top: Math.min(gesture.from.y, to.y),
    right: Math.max(gesture.from.x, to.x),
    bottom: Math.max(gesture.from.y, to.y),
  }
  const ids = gesture.moved ? hitRect(layout, gesture.metrics, rect) : []
  return { kind: 'lasso', crossedThreshold: gesture.moved, rect, to, ids }
}

/**
 * A column's edge pulled: the width the release would write and the guide
 * line that shows it. The width is the one the hand has dragged the edge to,
 * to a tenth of a character, held to the floor and the ceiling a column can
 * have — a drag past the floor stops there, it neither refuses nor inverts
 * the column (a zero-width column would leave « which column is at this x »
 * with no answer). Only the horizontal travel is read.
 */
function widthPreview(
  _doc: PlanningDoc,
  _layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
): GesturePreview {
  const { subject } = gesture
  if (subject.kind !== 'width') return { kind: 'width', crossedThreshold: false, trackId: null, guideX: 0, width: 0 }
  const { chPx, widthPx } = subject
  const wanted = Math.round(((widthPx + delta.dx) / chPx) * 10) / 10
  const width = Math.min(Math.max(wanted, WIDTH_RANGE.min), WIDTH_RANGE.max)
  return {
    kind: 'width',
    crossedThreshold: gesture.moved,
    trackId: subject.trackId,
    guideX: subject.edgeX + width * chPx - widthPx,
    width,
  }
}

/** How far, in pixels, the hand must travel along the axis before the
 *  whole-day extend decides — at or past it, and not below (notes 96). Pixels,
 *  like the click threshold above it and for the same reason: a threshold is
 *  a property of the hand, not of the grid, and under zoom and unequal
 *  columns a fraction of a column means a different movement each time
 *  (notes 226). 34px is the 0.3 of a column confirmed by hand. */
export const SPAN_FLIP_PX = 34

/**
 * The whole-day extend: a side edge pulled outward makes the activity common
 * across its Day, and pulled inward turns a common one back onto a Track.
 *
 * Both read the pointer's TRAVEL in column widths, like every gesture (notes
 * 69, 96), so the handle can be grabbed anywhere. Below 0.3 of a column the
 * landing is the activity as it stands — the gesture is honest about not
 * having decided — and a pull the wrong way for the activity (inward on a
 * Track one, outward on a common one) never decides at all.
 *
 * The demote is the one place the absolute position is the question, because
 * the leader is choosing WHICH patrol gets the activity: it lands on the
 * column under the pointer, live. The Day is the activity's own, so a hand
 * outside its columns lands on the nearest visible Track.
 */
function spanPreview(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
): GesturePreview {
  const kind = 'span'
  const [held] = gesture.held
  if (held === undefined || gesture.subject.kind !== 'span') {
    return { kind, crossedThreshold: gesture.moved, landings: [] }
  }
  const { metrics } = gesture
  const outward = gesture.subject.side === 'left' ? -delta.dx : delta.dx
  let landing = held.before
  if (gesture.moved) {
    if (held.before.trackId !== null && outward >= SPAN_FLIP_PX) {
      landing = landWholeDay(doc, held.activityId) ?? landing
    } else if (held.before.trackId === null && -outward >= SPAN_FLIP_PX) {
      const column = Math.floor(columnPosition(metrics, gesture.from.x + delta.dx))
      landing = landOnTrack(doc, layout, held.activityId, { column }) ?? landing
    }
  }
  return {
    kind,
    crossedThreshold: gesture.moved,
    landings: [{ activityId: held.activityId, landing, outline: outlineOf(layout, landing) }],
  }
}

/**
 * A resize: the one activity in hand, with `edge` where the hand has carried
 * it and the other edge exactly where it was.
 *
 * Only the vertical travel is read. An edge moves in time and in nothing
 * else — a hand that drifts sideways while pulling a workshop's end down is
 * not asking for another Track — and `landEdge` is what keeps the floor and
 * the walls the same here as under `E` (notes 91).
 *
 * There is no clone and no free offset: what follows the hand is the box's
 * own border, which is already on screen. The outline carries the snapped
 * answer, as it does for a move.
 */
function edgePreview(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
  edge: 'start' | 'end',
): GesturePreview {
  const kind = edge === 'start' ? 'resize-start' : 'resize-end'
  const [held] = gesture.held
  // an edge gesture holds exactly one activity, or it was never allowed to
  // start: `holdOf` takes hold of the activity the subject names or fails
  if (held === undefined) return { kind, crossedThreshold: gesture.moved, landings: [] }
  const was = minutesOf(edge === 'start' ? held.before.start : held.before.end)
  // Below the threshold this is still a click, and the landing is the
  // activity as it stands — which is what makes a press on a handle that
  // never travels a plain selection and nothing else (notes 93).
  const landing = gesture.moved
    ? landEdge(doc, held.activityId, edge, snapToStep(doc, was + delta.dy / gesture.metrics.pxPerMinute))
      ?? held.before
    : held.before
  return {
    kind,
    crossedThreshold: gesture.moved,
    landings: [{ activityId: held.activityId, landing, outline: outlineOf(layout, landing) }],
  }
}

/**
 * A move: a clone at the hand's own raw offset, and where the block in hand
 * would land.
 *
 * The first activity held is the one the hand is on, and the time it
 * snaps to is what the whole block moves by — so a block keeps its shape
 * however its members sit on the grid. Sideways, a Track activity steps
 * columns and a common one steps Days (notes 72); both are read from how far
 * the hand has TRAVELLED, never from what is under it (notes 69).
 */
function movePreview(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
  mods: Modifiers,
): GesturePreview {
  const { metrics } = gesture
  const { pxPerMinute } = metrics
  const [lead] = gesture.held
  // Below the threshold this is still a click: the landing is where each
  // activity already is, so an adapter that painted it anyway would paint
  // the truth.
  const landings = !gesture.moved || lead === undefined
    ? gesture.held.map((held) => ({ activityId: held.activityId, landing: held.before }))
    : landGroup(doc, layout, gesture.held.map((held) => held.activityId), {
      minutes: snapToStep(doc, minutesOf(lead.before.start) + delta.dy / pxPerMinute) - minutesOf(lead.before.start),
      columns: columnsOf(layout, metrics, lead, delta.dx),
      dayOf: (dayId) => dayAcross(layout, metrics, dayId, delta.dx),
    })
  return {
    kind: 'move',
    crossedThreshold: gesture.moved,
    freeOffset: { dx: delta.dx, dy: delta.dy },
    landings: landings.map(({ activityId, landing }) => ({ activityId, landing, outline: outlineOf(layout, landing) })),
    copy: mods.copy,
  }
}

/**
 * How many columns a move carries every member of its block by, decided by
 * its SUBJECT (notes 225, 229): the column the subject box's centre is over
 * once the hand has carried it `dx`, less the column it was in. More than half
 * the box drawn over another column makes that the destination, whatever the
 * widths — which is the rule a band already follows between Days, by their
 * centres. One number for the whole block, so reading the subject alone is
 * what keeps the block's shape.
 *
 * A band leads by the centre of its Day's columns and rounds the travel in
 * columns, as it always has: it has no single column of its own, and what
 * its Day does is `dayAcross`'s business.
 */
function columnsOf(layout: BoardLayout, metrics: BoardMetrics, lead: Held, dx: number): number {
  const box = footprintOf(layout, lead.activityId)
  if (box === undefined) return 0
  if (box.common) {
    const centre = edgeOf(metrics, box.column + box.span / 2)
    return Math.round(columnPosition(metrics, centre + dx) - (box.column + box.span / 2))
  }
  // the box as drawn: its lane of its column
  const first = box.column + (box.span * box.lane) / box.lanes
  const centre = edgeOf(metrics, first + box.span / box.lanes / 2)
  const over = Math.floor(columnPosition(metrics, centre + dx))
  // the board's edge is a wall: past either end is the last column there
  return Math.min(Math.max(over, 0), layout.columns.length - 1) - box.column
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
function dayAcross(layout: BoardLayout, metrics: BoardMetrics, fromDayId: string, dx: number): string | null {
  const centre = (day: BoardDay): number => edgeOf(metrics, day.firstColumn + day.columnCount / 2)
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

/**
 * A create: the span the hand has pulled out of empty grid, on the column
 * it PRESSED on.
 *
 * The column is the press's and the release's is never read (notes 100): a
 * hand pulling downward over three hundred pixels drifts sideways whether it
 * means to or not, and reading the release would silently put the new
 * activity on the patrol next door. So the only absolute position a create
 * needs is the spot it started on, carried by the subject, after which this
 * is deltas like every other gesture (notes 69).
 *
 * The one exception, and the only place a create reads the horizontal axis
 * at all: a drag that has reached across its Day makes a common activity
 * instead of a Track one (notes 103). It chooses between two shapes of the
 * same create; it never chooses a different Track.
 */
function createPreview(
  doc: PlanningDoc,
  layout: BoardLayout,
  gesture: Gesture,
  delta: { dx: number; dy: number },
): GesturePreview {
  // the table is keyed by the subject's own tag, so a create is what this
  // always has in hand; the test is what lets the compiler see the spot
  const spot = gesture.subject.kind === 'create' ? gesture.subject.spot : null
  const from = spot?.minutes ?? minutesOf(layout.startTime)
  const span = landBetween(doc, from, from + delta.dy / gesture.metrics.pxPerMinute)
  const across = spot !== null
    && spansDay(layout, spot.dayId, gesture.from.x, gesture.from.x + delta.dx, gesture.metrics)
  const landing: Landing = {
    dayId: spot?.dayId ?? layout.days[0]?.dayId ?? '',
    // across the whole Day = a common activity, which has no Track at all
    trackId: across ? null : spot?.trackId ?? null,
    ...span,
  }
  return { kind: 'create', crossedThreshold: gesture.moved, landing, outline: outlineOf(layout, landing), note: delta.dx < 0 }
}

/**
 * True when a drag from `fromX` to `toX` has reached the CENTRES of both the
 * first and the last column its Day shows.
 *
 * Centres, not edges: it reuses the rule the board already settled for what
 * a band covers, and edge-to-edge would ask the hand to reach a boundary it
 * cannot see.
 *
 * A Day showing ONE column never answers true (notes 103). There the whole
 * Day's width *is* that one column, so every create on it would be common —
 * and worse, a band and a Track activity are drawn identically on such a
 * Day, so the gesture's effect could not be seen. The create lands on the
 * Track, and the side handle or `E`+→ promotes it visibly later.
 */
function spansDay(layout: BoardLayout, dayId: string, fromX: number, toX: number, metrics: BoardMetrics): boolean {
  const day = layout.days.find((d) => d.dayId === dayId)
  if (day === undefined || day.columnCount < 2) return false
  const first = edgeOf(metrics, day.firstColumn + 0.5)
  const last = edgeOf(metrics, day.firstColumn + day.columnCount - 0.5)
  return Math.min(fromX, toX) <= first && Math.max(fromX, toX) >= last
}

/** The landing as a rectangle to draw a dashed line around: its first
 *  column and how many it covers — a band takes the width of the Day it
 *  lands on, which may be narrower than the one it came from — and its
 *  minutes from the top of the grid. */
function outlineOf(layout: BoardLayout, landing: Landing): Outline {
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
