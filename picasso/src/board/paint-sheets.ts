// SPDX-License-Identifier: MIT
// The sheets on screen and on paper: ONE painter, fed by the print geometry
// (`print.ts`) and `layoutBoard`'s own data, shown in the aperçu and printed in
// place with `@media print` hiding the chrome (print notes 352). The preview
// cannot drift from the print because they are the same nodes.
//
// Like `paint.ts`, deliberately dumb and without a test seam: every decision —
// the scale, which columns and minutes a sheet carries — was made in
// `print.ts`, and what is left is markup. Nothing of edit mode reaches the
// paper (`show ≡ print`): the layout it is handed is the Lecture one.

import type { ResolvedPaper } from '../model.ts'
import { paperMillimetres } from '../model.ts'
import type { BoardLayout } from './layout.ts'
import { paintBoard } from './paint.ts'
import { pageRule, sliceLayout } from './print.ts'
import type { PrintPlan, Sheet } from './print.ts'

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  return node
}

/** The sheets, in printing order, with the `@page` rule that makes the browser
 *  cut the paper where they end. Each sheet is its paper's size in millimetres
 *  with the margins as its padding. */
export function paintSheets(
  layout: BoardLayout, plan: PrintPlan, paper: ResolvedPaper, furniture: (sheet: Sheet) => Furniture,
  /** In Édition a bloc can be taken by its title and dropped on another sheet's edge or in the tray. */
  movable = false,
): HTMLElement {
  const root = el('div', 'sheets')
  const style = document.createElement('style')
  style.textContent = pageRule(paper)
  root.append(style)
  const { width, height } = paperMillimetres(paper)
  const grid = el('div', 'sheets-grid')
  grid.style.setProperty('--sheet-w', `${width}mm`)
  grid.style.setProperty('--sheet-h', `${height}mm`)
  grid.style.setProperty('--sheet-scale', String(plan.scale))
  grid.style.setProperty('--sheets-across', String(plan.across))
  for (const sheet of plan.sheets) grid.append(paintSheet(layout, sheet, paper, furniture(sheet), movable))
  root.append(grid)
  return root
}

/** What the running bands say on one sheet, or null for a band switched off. */
export interface Furniture {
  header: readonly [string, string, string] | null
  footer: readonly [string, string, string] | null
}

function band(kind: 'head' | 'foot', slots: readonly [string, string, string]): HTMLElement {
  const node = el('div', `sheet-band sheet-band-${kind}`)
  slots.forEach((text, i) => {
    const slot = el('span', `sheet-slot sheet-slot-${i}`)
    slot.textContent = text
    node.append(slot)
  })
  return node
}

function paintSheet(layout: BoardLayout, sheet: Sheet, paper: ResolvedPaper, furniture: Furniture, movable: boolean): HTMLElement {
  const node = el('section', 'sheet')
  node.dataset.sheet = String(sheet.index)
  // on screen the sheets lie in the grid they form: group across, band down.
  // The document order stays the printing order, which is down then over.
  node.style.gridColumn = String(sheet.group + 1)
  node.style.gridRow = String(sheet.band + 1)
  const { top, right, bottom, left } = paper.margins
  node.style.padding = `${top}mm ${right}mm ${bottom}mm ${left}mm`
  // the margins are the padding and the content is exactly what is left, so
  // nothing a sheet carries can be drawn into them
  const content = el('div', 'sheet-content')
  // the blocs have no place on paper yet: they join the sheets with their own
  // ticket, and are not painted until they can be placed
  const slice = sliceLayout(layout, sheet)
  const frame = paintBoard(sheet.axes === 0 ? { ...slice, axisWidth: 0 } : slice, { mode: 'show' })
  dress(frame, sheet)
  if (movable) for (const head of frame.querySelectorAll<HTMLElement>('.board-block-head')) head.draggable = true
  content.append(frame)
  if (furniture.header !== null) node.append(band('head', furniture.header))
  node.append(content)
  if (furniture.footer !== null) node.append(band('foot', furniture.footer))
  return node
}

/** What one sheet wears of the repeats: the board, painted whole, loses its
 *  header band or its axis, or gains a second axis at its right edge. */
function dress(frame: HTMLElement, sheet: Sheet): void {
  const board = frame.querySelector<HTMLElement>('.board')
  if (board === null) return
  if (!sheet.header) board.classList.add('sheet-no-band')
  if (sheet.axes === 0) board.classList.add('sheet-no-axis')
  if (sheet.axes === 2) {
    board.classList.add('sheet-both-axes')
    const corner = board.querySelector('.board-corner')
    const axis = board.querySelector('.board-axis')
    const body = board.querySelector('.board-body')
    const head = board.querySelector('.board-head')
    if (corner && head) {
      const twin = corner.cloneNode(true) as HTMLElement
      twin.classList.add('board-corner-right')
      head.append(twin)
    }
    if (axis && body) {
      const twin = axis.cloneNode(true) as HTMLElement
      twin.classList.add('board-axis-right')
      body.append(twin)
    }
  }
}
