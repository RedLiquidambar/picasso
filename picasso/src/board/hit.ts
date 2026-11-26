// SPDX-License-Identifier: MIT
// Where an activity is drawn — the arithmetic that turns `layoutBoard`'s
// minutes and column indices into the rectangle a surface paints.
//
// It lives here rather than in each painter because editing needs the SAME
// arithmetic read backwards: a pointer at (x, y) is a Day, a Track and a
// time. Two copies of geometry that must agree do not stay agreeing, so the
// two directions are written side by side, against each other (decisions
// 30-33 of .scratch/picasso-editing-foundation/notes.md).
//
// Both directions now live here: `boxRect` draws a box, `hitBoard` reads a
// point back as a column and a time, and `hitRect` reads a whole rectangle
// back as the activities it touches. They are deliberately each other's
// shape — `boxRect` answers in COLUMNS across and pixels down, and
// `hitBoard` is asked in pixels and answers with a column, because that is
// the unit the grid itself is laid out in.
//
// Pure and DOM-free, like `layout.ts` beside it: the scale arrives as a
// number its caller owns — 1.2px per minute on screen, another in print —
// and is never read off an element.

import { minutesOf } from './clock.ts'
import type { BoardBox, BoardLayout } from './layout.ts'

/** What a gesture needs of any item drawn on the grid — an activity's box or
 *  an annotation: where it is, across how many columns, in which lane. An
 *  annotation takes no lane. */
export type Footprint = Pick<BoardBox, 'column' | 'span' | 'common' | 'lane' | 'lanes' | 'offset' | 'height' | 'labelColumn'>

/** The footprint of the item `id` names, activity or annotation, or undefined
 *  when the board draws none for it (a Track its Day hides). */
export function footprintOf(layout: BoardLayout, id: string): Footprint | undefined {
  const box = layout.boxes.find((b) => b.activityId === id)
  if (box !== undefined) return box
  const note = layout.annotations.find((a) => a.annotationId === id)
  return note === undefined ? undefined
    : { column: note.column, span: note.span, common: note.common, lane: 0, lanes: 1, offset: note.offset, height: note.height, labelColumn: 0 }
}

/**
 * One activity box's rectangle, in the space every surface's grid gives it:
 * COLUMNS across and PIXELS down.
 *
 * Mixed on purpose. A column's width is the surface's own — the stylesheet's
 * on screen, the paper's in print — and only a pointer ever needs it as a
 * number, so putting it here would force every painter to measure what its
 * own grid already knows. The vertical is the opposite: minutes mean nothing
 * to a layout engine, and the multiplication by the scale is the one no
 * surface can avoid.
 */
export interface BoxRect {
  /** Its first column, from 0 — a `BoardColumn.index`, not a CSS line. */
  column: number
  /** How many columns it spans: 1 on a timeline, its Day's width for a
   *  band. */
  span: number
  /** Its lane within that span, from 0 at the left… */
  lane: number
  /** …out of this many: it starts `lane / lanes` of the way across the span
   *  and is `1 / lanes` of it wide. */
  lanes: number
  /** Pixels from the top of the grid to its top edge… */
  top: number
  /** …and how tall it is, in pixels. */
  height: number
  /** Not the rectangle but the same arithmetic: how far right its text
   *  starts, as a fraction of the box's OWN width — a band's name moved
   *  past the timeline boxes sitting on it. 0 when it starts at the left,
   *  which is every box but a covered band. */
  labelShift: number
}

/**
 * The rectangle `box` occupies at `pxPerMinute`. Pure, and the only place
 * minutes become pixels for an activity: a surface that wants its boxes
 * elsewhere changes the scale, never the arithmetic.
 */
export function boxRect(box: Footprint, pxPerMinute: number): BoxRect {
  return {
    column: box.column,
    span: box.span,
    lane: box.lane,
    lanes: box.lanes,
    top: box.offset * pxPerMinute,
    height: box.height * pxPerMinute,
    // the shift is `labelColumn` columns of a box `span / lanes` columns
    // wide; a box starting at the left is the ordinary case and says so
    // without dividing
    labelShift: box.labelColumn === 0 ? 0 : box.labelColumn * box.lanes / box.span,
  }
}

/**
 * A box's place down the grid in ROWS of `slotMinutes`, fractional where an
 * activity sits off the grid (15:45 on a half-hour grid is row 17.5). What
 * the painter hands the stylesheet, which owns the one multiplication by the
 * row height: the painter holds no pixels and no zoom (notes 240). Pinned
 * to `boxRect` by a test, since the two are the same minutes in two units.
 */
export function boxRows(box: BoardBox, slotMinutes: number): { top: number; height: number } {
  return { top: box.offset / slotMinutes, height: box.height / slotMinutes }
}

/**
 * What a surface measured off its own board, ONCE, at the start of a
 * gesture (notes 70). Plain numbers, so a test supplies them and phone mode
 * and the print path supply their own.
 *
 * The origins are the columns' content origin and are SCROLL-INDEPENDENT:
 * `rect.left + scrollLeft`. That is the whole trick — a point is converted
 * with `clientX + scrollLeft - originX`, so a board that scrolls under a
 * still hand changes `scrollLeft` and the arithmetic absorbs it, and
 * nothing has to be measured again sixty times a second (which is also what
 * makes autoscrolling possible at all).
 */
export interface BoardMetrics {
  originX: number
  originY: number
  /**
   * Where each column starts, in the board's content space, and where the
   * last one ends: one more edge than there are columns, none at all on a
   * board with no column. READ OFF THE RENDERED BOARD, never computed from
   * the document (notes 236): the layout engine decides the widths, and a
   * second opinion from JavaScript would disagree over rounding, a loading
   * font or a browser zoom. Columns need not be the same width.
   */
  columnEdges: readonly number[]
  /** The vertical scale, likewise measured: the body's height over its span. */
  pxPerMinute: number
}

/** The width of the column at `index`, or of the nearest one past either
 *  end — a hand that leaves the board is measured by the ruler it left on. */
function widthAt(edges: readonly number[], index: number): number {
  const last = edges.length - 2
  if (last < 0) return 1
  const at = Math.min(Math.max(index, 0), last)
  // a column measured at nothing (not laid out yet) must not divide by zero
  return edges[at + 1] - edges[at] || 1
}

/**
 * A point's place on the columns, as a column index plus the fraction of that
 * column it has crossed: 2.5 is the middle of the third. Past either edge it
 * keeps going at the width of the column it left, so that a distance
 * travelled is still measurable out there. Inverse of `edgeOf`.
 */
export function columnPosition(metrics: BoardMetrics, x: number): number {
  const edges = metrics.columnEdges
  if (edges.length < 2) return x
  if (x < edges[0]) return (x - edges[0]) / widthAt(edges, 0)
  const last = edges.length - 1
  if (x >= edges[last]) return last + (x - edges[last]) / widthAt(edges, last - 1)
  let index = 0
  while (edges[index + 1] <= x) index++
  return index + (x - edges[index]) / (edges[index + 1] - edges[index])
}

/** Where a column position falls, in pixels: `columnPosition` the other way
 *  round. A whole number is a column's left edge, a half its centre. */
export function edgeOf(metrics: BoardMetrics, position: number): number {
  const edges = metrics.columnEdges
  if (edges.length < 2) return position
  const index = Math.floor(position)
  const last = edges.length - 1
  if (index < 0) return edges[0] + position * widthAt(edges, 0)
  if (index >= last) return edges[last] + (position - last) * widthAt(edges, last - 1)
  return edges[index] + (position - index) * (edges[index + 1] - edges[index])
}

/** A point in the board's own content space — what the conversion above
 *  produces, not what a pointer event carries. */
export interface BoardPoint {
  x: number
  y: number
}

/** Where a point falls: the column it is over, what that column is, and the
 *  time at that height. */
export interface BoardSpot {
  /** A `BoardColumn.index`, clamped to the board: past the last column is
   *  the last column, which is what makes the board's edge a wall. */
  column: number
  dayId: string
  trackId: string
  /** Minutes from midnight, clamped to the grid's hours — the same space
   *  `minutesOf` speaks, so no caller has to remember an origin. */
  minutes: number
}

/**
 * The inverse of `boxRect`: a point back to a Day, a Track and a time.
 *
 * Null when the board has no column at all, which is the one case where
 * there is no honest answer. Being a column of the LAYOUT, what comes back
 * can never name a Track its Day hides.
 *
 * It does NOT snap to the planning's step: only the document knows that
 * step, and snapping it lives once, in `board/landing.ts`, with the
 * clamping it has to be composed with. Two copies of that arithmetic is
 * exactly what this file exists to prevent.
 */
export function hitBoard(layout: BoardLayout, metrics: BoardMetrics, point: BoardPoint): BoardSpot | null {
  if (layout.columns.length === 0) return null
  const index = Math.floor(columnPosition(metrics, point.x))
  const column = layout.columns[Math.min(Math.max(index, 0), layout.columns.length - 1)]
  const top = minutesOf(layout.startTime)
  const minutes = Math.min(Math.max(top + point.y / metrics.pxPerMinute, top), top + layout.spanMinutes)
  return { column: column.index, dayId: column.dayId, trackId: column.trackId, minutes }
}

/** A rectangle in the board's content space, as a lasso sweeps one out. */
export interface BoardRect {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * A box as pixels in the board's content space — `boxRect`'s answer, with
 * its columns turned into the surface's own column width. The very rectangle
 * the painter draws from (less the few pixels of gutter its stylesheet trims
 * off every side, which no hand can aim at), so that what a lasso touches and
 * what is on screen agree by construction.
 */
function boundsOf(box: Footprint, metrics: BoardMetrics): BoardRect {
  const rect = boxRect(box, metrics.pxPerMinute)
  const first = rect.column + (rect.span * rect.lane) / rect.lanes
  const left = edgeOf(metrics, first)
  return {
    left,
    right: edgeOf(metrics, first + rect.span / rect.lanes),
    top: rect.top,
    bottom: rect.top + rect.height,
  }
}

/**
 * The activities whose boxes `rect` TOUCHES, in the board's own order.
 *
 * Touches, not encloses (notes 92): enclosure fails on exactly the
 * activities a lasso is for — the long ones nobody can get a rectangle
 * around on a scrolled board. A rectangle that only clips a corner is in, a
 * band it crosses is in (a lasso is spatial, and a band is spatially there),
 * and a box sharing only an edge with it is in too.
 *
 * Being boxes of the LAYOUT, nothing here can name an activity the board
 * does not draw: an activity on a Track its Day hides cannot be lassoed.
 */
export function hitRect(layout: BoardLayout, metrics: BoardMetrics, rect: BoardRect): string[] {
  const touched = (box: Footprint): boolean => {
    const at = boundsOf(box, metrics)
    return at.left <= rect.right && at.right >= rect.left && at.top <= rect.bottom && at.bottom >= rect.top
  }
  // the annotations after the activities: they are drawn above them
  return [
    ...layout.boxes.filter(touched).map((box) => box.activityId),
    ...layout.annotations.flatMap((note) => (touched(footprintOf(layout, note.annotationId)!) ? [note.annotationId] : [])),
  ]
}

/**
 * Which of `ids` is drawn nearest to `point`: the distance to the box's
 * rectangle, so that a point inside one is at distance zero. The first of two
 * equally near, in the board's own order. Null when `ids` names nothing the
 * board draws.
 */
export function nearestBox(
  layout: BoardLayout,
  metrics: BoardMetrics,
  ids: readonly string[],
  point: BoardPoint,
): string | null {
  let best: string | null = null
  let bestDistance = Infinity
  for (const box of layout.boxes) {
    if (!ids.includes(box.activityId)) continue
    const at = boundsOf(box, metrics)
    const distance = Math.hypot(
      Math.max(at.left - point.x, 0, point.x - at.right),
      Math.max(at.top - point.y, 0, point.y - at.bottom),
    )
    if (distance < bestDistance) { best = box.activityId; bestDistance = distance }
  }
  return best
}
