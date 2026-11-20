// SPDX-License-Identifier: MIT
// The print geometry — the slice's one new pure seam (print notes 352, 353).
//
// Three questions, one arithmetic: what scale, what sheets. It answers in
// COLUMNS, MINUTES and MILLIMETRES, never in pixels, as `layoutBoard` answers
// in columns and minutes and for the same reason: the sheets' DOM multiplies by
// one font-size multiplier, as the board's does (grid-shape notes 241).
//
// The one thing that is not in the layout is how wide a `ch` is, because that
// is the browser's font: the shell measures it once and hands it in
// (`chInU`, the width of one `ch` in board font-size units), so nothing here
// guesses what the page will draw.

import type { ResolvedPaper } from '../model.ts'
import { paperMillimetres } from '../model.ts'
import type { BoardLayout } from './layout.ts'

/** The board's font-size unit `u` at a scale of 1 is 0.8rem of a 16px root:
 *  12.8px. A CSS inch is 96px. */
export const PX_PER_U = 12.8
export const MM_PER_U = (PX_PER_U * 25.4) / 96

/** The stylesheet's own sizes in `u`, which a layout leaves null when the
 *  document does not choose (style.css, `.board`). */
export const DEFAULT_COLUMN_U = 8.75
export const DEFAULT_AXIS_U = 8.125
export const DEFAULT_ROW_U = 1.40625
/** One header row's height. */
export const HEADER_ROW_U = 1.875
/** A 1px rule, in `u`: each column and each edge carries one. */
const RULE_U = 1 / PX_PER_U

/** One sheet of the plan: which columns and which minutes of the board it
 *  carries — half-open ranges, columns by index, minutes from the grid's top. */
export interface Sheet {
  /** 0-based, in printing order. */
  index: number
  columns: [number, number]
  minutes: [number, number]
}

export interface PrintPlan {
  /** The font-size multiplier: 1 is the board at 100 %. */
  scale: number
  sheets: Sheet[]
  /** The size of what one full sheet carries, in millimetres. */
  content: { widthMm: number; heightMm: number }
}

/** The board's own extent in `u`: the axis, each column, the header and the
 *  body. */
export function extentOf(layout: BoardLayout, chInU: number) {
  const axis = layout.axisWidth === null ? DEFAULT_AXIS_U : layout.axisWidth * chInU
  const columns = layout.columns.map((c) => (c.width === null ? DEFAULT_COLUMN_U : c.width * chInU) + RULE_U)
  const rowU = layout.rowHeight ?? DEFAULT_ROW_U
  const header = Math.max(layout.headerRows.length, 1) * HEADER_ROW_U + RULE_U
  const body = (layout.spanMinutes / layout.slotMinutes) * rowU + RULE_U
  return { axis: axis + RULE_U, columns, header, body, rowU }
}

/** The area a sheet prints on, in millimetres: the paper less its margins. */
export function printableMm(paper: ResolvedPaper): { width: number; height: number } {
  const { width, height } = paperMillimetres(paper)
  return {
    width: Math.max(1, width - paper.margins.left - paper.margins.right),
    height: Math.max(1, height - paper.margins.top - paper.margins.bottom),
  }
}

/** The `@page` rule. A1 and A2 are not CSS keywords — Paged Media defines no
 *  name for them — so they go out as explicit dimensions; if the printer does
 *  not hold that paper the browser silently scales (print notes 367). The
 *  margins are the sheet's own padding, so the preview and the print agree to
 *  the millimetre, and the page has none. */
export function pageRule(paper: ResolvedPaper): string {
  if (paper.size === 'A1' || paper.size === 'A2') {
    const { width, height } = paperMillimetres(paper)
    return `@page { size: ${width}mm ${height}mm; margin: 0 }`
  }
  return `@page { size: ${paper.size} ${paper.orientation}; margin: 0 }`
}

/** One sheet holding the whole camp, at the largest scale it fits. */
export function planSheets(layout: BoardLayout, paper: ResolvedPaper, chInU: number): PrintPlan {
  const e = extentOf(layout, chInU)
  const area = printableMm(paper)
  const widthU = e.axis + e.columns.reduce((sum, c) => sum + c, 0)
  const heightU = e.header + e.body
  const scale = Math.min(area.width / MM_PER_U / widthU, area.height / MM_PER_U / heightU)
  return {
    scale,
    sheets: [{ index: 0, columns: [0, layout.columns.length], minutes: [0, layout.spanMinutes] }],
    content: { widthMm: widthU * scale * MM_PER_U, heightMm: heightU * scale * MM_PER_U },
  }
}
