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

import type { BlockPlace, FontFamily, ResolvedPaper, ResolvedPrint, Slots } from '../model.ts'
import { t } from '../i18n.ts'
import { paperMillimetres } from '../model.ts'
import type { BoardLayout } from './layout.ts'
import { paintBlock, paintBoard } from './paint.ts'
import { PX_PER_U, bandMm, pageRule, panelSizeU, sliceLayout } from './print.ts'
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
  print: ResolvedPrint,
  /** In Édition a bloc can be taken by its title and dropped on another sheet's
   *  edge or in the tray, and a panel pulled by its inner edge. */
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
  // the annexe stands in a column of its own, after the grid's
  grid.style.setProperty('--sheets-across', String(plan.across + (plan.sheets.some((s) => s.annexe === true) ? 1 : 0)))
  for (const sheet of plan.sheets) grid.append(paintSheet(layout, sheet, paper, furniture(sheet), print, movable))
  root.append(grid)
  return root
}

/** What the running bands say on one sheet, or null for a band switched off. */
export interface Furniture {
  header: Slots | null
  footer: Slots | null
}

/** The CSS stack of each family the model offers. */
export const FAMILIES: Record<FontFamily, string> = {
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
  arial: 'Arial, Helvetica, sans-serif',
  georgia: 'Georgia, serif',
  times: '"Times New Roman", Times, serif',
  verdana: 'Verdana, Geneva, sans-serif',
  courier: '"Courier New", Courier, monospace',
}

/** One band: three slots, each drawn in its own type. In Édition a slot can be
 *  clicked to be edited where it stands, and shows it is editable on hover. */
function band(kind: 'head' | 'foot', slots: Slots, print: ResolvedPrint, movable: boolean): HTMLElement {
  const node = el('div', `sheet-band sheet-band-${kind}`)
  const real = kind === 'head' ? 'header' : 'footer'
  node.style.height = `${bandMm(slots)}mm`
  // the air between the band and the planning
  node.style[kind === 'head' ? 'marginBottom' : 'marginTop'] = `${print[`${real}Gap`]}mm`
  slots.forEach((slot, i) => {
    const node2 = el('span', `sheet-slot sheet-slot-${i}`)
    node2.textContent = slot.text
    node2.style.fontFamily = FAMILIES[slot.family]
    node2.style.fontSize = `${slot.size}pt`
    node2.style.fontWeight = slot.bold ? '700' : '400'
    node2.style.fontStyle = slot.italic ? 'italic' : 'normal'
    node2.style.textDecoration = slot.underline ? 'underline' : 'none'
    node2.style.color = slot.color
    if (movable) {
      node2.classList.add('sheet-slot-editable')
      node2.dataset.band = real
      node2.dataset.slot = String(i)
      node2.title = t('Click to edit')
    }
    node.append(node2)
  })
  return node
}

function paintSheet(
  layout: BoardLayout, sheet: Sheet, paper: ResolvedPaper, furniture: Furniture, print: ResolvedPrint, movable: boolean,
): HTMLElement {
  const node = el('section', 'sheet')
  node.dataset.sheet = String(sheet.index)
  if (sheet.annexe === true) return paintAnnexe(layout, sheet, paper, furniture, print, movable, node)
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
  panels(frame, sheet, print, movable)
  if (movable) for (const bloc of frame.querySelectorAll<HTMLElement>('.board-block')) bloc.draggable = true
  content.append(frame)
  if (furniture.header !== null) node.append(band('head', furniture.header, print, movable))
  node.append(content)
  if (furniture.footer !== null) node.append(band('foot', furniture.footer, print, movable))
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

/** A panel's room on this sheet, drawn whether or not it holds a bloc here: a
 *  panel kept for a bloc on the first sheet is blank on the others, so the
 *  planning stands at the same place on all of them. Sized by the document's own
 *  paper panels, in `u`; in Édition each is pulled by its inner edge. */
function panels(frame: HTMLElement, sheet: Sheet, print: ResolvedPrint, movable: boolean): void {
  const places = new Set<BlockPlace>(sheet.panels)
  for (const place of places) {
    let area = frame.querySelector<HTMLElement>(`.board-blocks-${place}`)
    if (area === null) {
      area = el('div', `board-blocks board-blocks-${place} board-blocks-empty`)
      area.dataset.place = place
      frame.append(area)
    }
    const side = place === 'left' || place === 'right'
    area.style.setProperty(side ? '--panel-w' : '--panel-h', `${panelSizeU(print, place) * PX_PER_U}px`)
    if (movable) {
      const grip = el('div', `print-panel-grip print-panel-grip-${place}`)
      grip.dataset.place = place
      area.append(grip)
    }
  }
}

/** The annexe sheet: the blocs laid where the leader put them, in millimetres from
 *  the margin, at the size they have on screen — not the grid's scale, which is a
 *  matter of the planning — and clipped at the sheet's edge rather than shrunk.
 *  The header and the footer are laid over its margin box, so what a leader
 *  places is placed against the margin whatever the bands. */
function paintAnnexe(
  layout: BoardLayout, sheet: Sheet, paper: ResolvedPaper, furniture: Furniture, print: ResolvedPrint, movable: boolean, node: HTMLElement,
): HTMLElement {
  node.classList.add('sheet-annexe')
  node.style.gridColumn = String(sheet.group + 1)
  node.style.gridRow = '1'
  const { top, right, bottom, left } = paper.margins
  node.style.setProperty('--sheet-scale', '1')
  node.style.setProperty('--m-top', `${top}mm`)
  node.style.setProperty('--m-right', `${right}mm`)
  node.style.setProperty('--m-bottom', `${bottom}mm`)
  node.style.setProperty('--m-left', `${left}mm`)
  const area = el('div', 'sheet-annexe-area')
  for (const { block, x, y } of layout.annexe ?? []) {
    const bloc = paintBlock(block, false)
    bloc.style.left = `${x}mm`
    bloc.style.top = `${y}mm`
    if (movable) bloc.draggable = true
    area.append(bloc)
  }
  if (furniture.header !== null) node.append(band('head', furniture.header, print, movable))
  node.append(area)
  if (furniture.footer !== null) node.append(band('foot', furniture.footer, print, movable))
  return node
}
