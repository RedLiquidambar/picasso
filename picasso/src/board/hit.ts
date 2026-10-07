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
// THE INVERSE IS NOT HERE YET. `hitBoard` — a point back to
// `{ dayId, trackId, minutes }`, snapped to the grid's step — arrives with
// the drag that exercises it, where a test can assert that a gesture lands
// where this function would have drawn it. Written now it would have no
// caller and no way to be proven.
//
// Pure and DOM-free, like `layout.ts` beside it: the scale arrives as a
// number its caller owns — 1.2px per minute on screen, another in print —
// and is never read off an element.

import type { BoardBox } from './layout.ts'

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
