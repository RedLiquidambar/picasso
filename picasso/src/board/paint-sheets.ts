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
import { pageRule } from './print.ts'
import type { PrintPlan, Sheet } from './print.ts'

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  return node
}

/** The sheets, in printing order, with the `@page` rule that makes the browser
 *  cut the paper where they end. Each sheet is its paper's size in millimetres
 *  with the margins as its padding. */
export function paintSheets(layout: BoardLayout, plan: PrintPlan, paper: ResolvedPaper): HTMLElement {
  const root = el('div', 'sheets')
  const style = document.createElement('style')
  style.textContent = pageRule(paper)
  root.append(style)
  const { width, height } = paperMillimetres(paper)
  const grid = el('div', 'sheets-grid')
  grid.style.setProperty('--sheet-w', `${width}mm`)
  grid.style.setProperty('--sheet-h', `${height}mm`)
  grid.style.setProperty('--sheet-scale', String(plan.scale))
  for (const sheet of plan.sheets) grid.append(paintSheet(layout, sheet, paper))
  root.append(grid)
  return root
}

function paintSheet(layout: BoardLayout, sheet: Sheet, paper: ResolvedPaper): HTMLElement {
  const node = el('section', 'sheet')
  node.dataset.sheet = String(sheet.index)
  const { top, right, bottom, left } = paper.margins
  node.style.padding = `${top}mm ${right}mm ${bottom}mm ${left}mm`
  // the blocs have no place on paper yet: they join the sheets with their own
  // ticket, and are not painted until they can be placed
  node.append(paintBoard({ ...layout, blocks: [] }, { mode: 'show' }))
  return node
}
