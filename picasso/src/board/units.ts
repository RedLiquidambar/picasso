// SPDX-License-Identifier: MIT
// The row height's two units: what the document stores and what a leader
// reads (notes 242). The file holds `em` of the board's font, so that zoom
// carries it; the menu shows POINTS, the row's printed size at 100%, which is
// what a point is for — and which does not change as the reader zooms,
// because the board's base font does not.

/** The board's base font is 0.8rem of a 16px root: 12.8px, or 9.6pt. */
export const POINTS_PER_EM = 0.8 * 16 * 0.75

/** What a leader reads, to a tenth of a point. */
export function pointsOfEm(em: number): number {
  return Math.round(em * POINTS_PER_EM * 10) / 10
}

/** What the file stores, to four decimals: enough that a point typed comes
 *  back as the same point, and few enough that no float noise is written. */
export function emOfPoints(points: number): number {
  return Math.round((points / POINTS_PER_EM) * 10000) / 10000
}

/** The row height the stylesheet gives a planning that sets none, in `em`:
 *  18px of a 12.8px font. Only the menu's number for an unset height. */
export const DEFAULT_ROW_HEIGHT_EM = 1.40625
