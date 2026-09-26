// SPDX-License-Identifier: MIT
// The Board on screen: a thin pass over layoutBoard's data.
//
// Deliberately dumb. Every geometric decision was already made in layout.ts
// in minutes and column indices; the only arithmetic here is minutes ×
// pixels-per-minute. Phone mode and the print path will paint the SAME
// layout with their own scale and their own markup, which is why this has no
// test seam: its failures are visual, and asserting on its markup would
// freeze choices those surfaces will want to make differently (spec:
// .scratch/picasso-board-render/).
//
// HTML, never canvas — the PDF comes from the browser's print dialog, and a
// canvas prints as a bitmap (docs/adr/0001).
//
// Why the two sticky parts are NOT cells of one CSS grid: a sticky grid item
// is confined to its own grid area, so a header cell could never follow the
// scroll past its row, nor the time axis past its column. The header band
// and the body are therefore two siblings sharing one column template, each
// with a sticky piece whose containing block spans the whole board.

import { t } from '../i18n.ts'
import type { BoardLayout } from './layout.ts'

/** The on-screen scale: 18px for a fifteen-minute step, the height of a
 *  spreadsheet row the reader already knows. */
const PX_PER_MINUTE = 1.2

const px = (minutes: number) => `${minutes * PX_PER_MINUTE}px`

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** The Board for `layout`, as one scrollable element. */
export function paintBoard(layout: BoardLayout): HTMLElement {
  const board = el('div', 'board')
  // one column template for header and body, so they can never disagree;
  // `repeat(0, …)` is invalid CSS, hence the guard
  const count = layout.columns.length
  board.style.setProperty('--board-columns', count > 0 ? `repeat(${count}, var(--board-col-width))` : 'none')

  // ── header band ──
  const head = el('div', 'board-head')
  const headCols = el('div', 'board-head-cols')
  for (const day of layout.days) {
    if (day.columnCount === 0) continue
    const cell = el('div', 'board-day', t('Day {n}', { n: day.ordinal }))
    cell.style.gridArea = `1 / ${day.firstColumn + 1} / 2 / span ${day.columnCount}`
    cell.classList.add('board-day-start')
    headCols.append(cell)
  }
  for (const column of layout.columns) {
    const cell = el('div', 'board-track', column.trackLabel)
    cell.style.gridArea = `2 / ${column.index + 1}`
    if (column.dayStart) cell.classList.add('board-day-start')
    headCols.append(cell)
  }
  head.append(el('div', 'board-corner'), headCols)

  // ── body: time axis + columns ──
  const body = el('div', 'board-body')
  body.style.height = px(layout.spanMinutes)

  const axis = el('div', 'board-axis')
  const lines = el('div', 'board-lines')
  for (const line of layout.gridlines) {
    const rule = el('div', line.hour ? 'board-line board-line-hour' : 'board-line')
    rule.style.top = px(line.offset)
    lines.append(rule)
    if (line.hour) {
      const label = el('div', 'board-time', line.time)
      label.style.top = px(line.offset)
      axis.append(label)
    }
  }

  const cols = el('div', 'board-cols')
  for (const column of layout.columns) {
    const col = el('div', 'board-col')
    col.style.gridColumn = `${column.index + 1}`
    if (column.dayStart) col.classList.add('board-day-start')
    // alternate Days tinted, so twelve Days read as twelve blocks
    if (column.dayOrdinal % 2 === 0) col.classList.add('board-day-even')
    cols.append(col)
  }
  cols.append(lines)
  body.append(axis, cols)

  board.append(head, body)
  return board
}
