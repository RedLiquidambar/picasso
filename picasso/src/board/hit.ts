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
// point back as a column and a time. They are deliberately each other's
// shape — `boxRect` answers in COLUMNS across and pixels down, and
// `hitBoard` is asked in pixels and answers with a column, because that is
// the unit the grid itself is laid out in.
//
// Pure and DOM-free, like `layout.ts` beside it: the scale arrives as a
// number its caller owns — 1.2px per minute on screen, another in print —
// and is never read off an element.

import { minutesOf } from './clock.ts'
import type { BoardBox, BoardLayout } from './layout.ts'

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
export function boxRect(box: BoardBox, pxPerMinute: number): BoxRect {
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
  colWidth: number
  pxPerMinute: number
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
  const index = Math.floor(point.x / metrics.colWidth)
  const column = layout.columns[Math.min(Math.max(index, 0), layout.columns.length - 1)]
  const top = minutesOf(layout.startTime)
  const minutes = Math.min(Math.max(top + point.y / metrics.pxPerMinute, top), top + layout.spanMinutes)
  return { column: column.index, dayId: column.dayId, trackId: column.trackId, minutes }
}
