// SPDX-License-Identifier: MIT
// The aperçu's side panel (print notes 371): every setting that has a number or
// a name in it, in the one place where the sheets are visible while they
// change. Paper, scale, margins, the running header and footer — in that
// order. What repeats is deliberately NOT here: it is a right-click on the band
// and the axis, where it is seen (notes 360, 372).
//
// Like every module of `chrome/` it is not tested, only judged in a browser:
// what it does is translate a description into nodes, and each control says in
// one call what it asks (`PrintPanelHost`). Each act is its own undo entry, and
// in Lecture every control is disabled with the padlock's reason in its
// tooltip: those settings travel in the file so a co-leader prints the picasso
// as it was designed (notes 356, 357).

import type { MarginSide, Orientation, PaperSize, PrintChange, ResolvedPaper, ResolvedPrint, ViewBlock } from '../model.ts'
import { GAP_RANGE, MARGIN_SIDES, ORIENTATIONS, PAPER_SIZES, SCALE_RANGE, SLOT_TOKENS, VIEW_BLOCKS } from '../model.ts'
import { t } from '../i18n.ts'
import { BLOCK_NAMES } from '../menu.ts'
import { el } from './dom.ts'

/** Below this a printer may cut the edge of the grid: said, never refused,
 *  because a plotter can genuinely do better (print notes 368). */
export const MARGIN_FLOOR_MM = 5

export interface PrintPanelHost {
  paper: ResolvedPaper
  print: ResolvedPrint
  /** The scale the sheets print at now, in percent, whichever way it was got. */
  percent: number
  /** True when « échelle des jours » is the cause: neither fit is on. */
  scaleTyped: boolean
  editing: boolean
  /** Whether there is an annexe sheet, and the two things to do about it. */
  hasAnnexe: boolean
  addAnnexe(): void
  removeAnnexe(): void
  /** The blocs set to print that have nothing to say yet — an empty note — and so
   *  are on no sheet: listed with the others, so that none is lost from view. */
  empty: readonly ViewBlock[]
  /** The blocs that do not print, in a panel's order, and what the tray does. */
  unused: readonly ViewBlock[]
  /** A bloc is being taken from the tray (to the paper) or has been dropped on it. */
  dragBloc(block: ViewBlock | null): void
  dropOnTray(block: ViewBlock): void
  /** Open the browser's print dialog — which is also where a PDF is made. */
  printNow(): void
  setPaper(change: { size?: PaperSize; orientation?: Orientation; margins?: Partial<Record<MarginSide, number>> }): void
  setPrint(change: PrintChange): void
}

const SIDE_NAMES: Record<MarginSide, string> = { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' }
const ORIENTATION_NAMES: Record<Orientation, string> = { landscape: 'Landscape', portrait: 'Portrait' }

export function paintPrintPanel(host: PrintPanelHost): HTMLElement {
  const panel = el('aside', 'print-panel')
  panel.setAttribute('aria-label', t('Print settings'))
  const reason = host.editing ? '' : t('Switch to edit mode to change this planning')
  const locked = (node: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): void => {
    node.disabled = !host.editing
    if (reason !== '') node.title = reason
  }
  const section = (title: string, ...rows: HTMLElement[]): void => {
    const box = el('section', 'print-section')
    box.append(el('h3', 'print-section-title', t(title)), ...rows)
    panel.append(box)
  }
  const row = (label: string, control: HTMLElement, tail = ''): HTMLElement => {
    const holder = el('label', 'print-row')
    holder.append(el('span', 'print-row-label', t(label)), control)
    if (tail !== '') holder.append(tail)
    return holder
  }
  const number = (value: number, min: number, max: number, step: string, commit: (v: number) => void, revert: () => void): HTMLInputElement => {
    const input = document.createElement('input')
    input.type = 'number'
    input.min = String(min)
    input.max = String(max)
    input.step = step
    input.value = String(value)
    input.className = 'print-number'
    locked(input)
    input.addEventListener('change', () => {
      const v = Number(input.value)
      if (input.value.trim() !== '' && Number.isFinite(v) && v >= min && v <= max) commit(v)
      else { input.value = String(value); revert() }
    })
    return input
  }

  // Papier
  const size = document.createElement('select')
  for (const s of PAPER_SIZES) { const o = document.createElement('option'); o.value = o.textContent = s; size.append(o) }
  size.value = host.paper.size
  locked(size)
  size.addEventListener('change', () => { host.setPaper({ size: size.value as PaperSize }) })
  const orientation = document.createElement('select')
  for (const o of ORIENTATIONS) {
    const option = document.createElement('option')
    option.value = o
    option.textContent = t(ORIENTATION_NAMES[o])
    orientation.append(option)
  }
  orientation.value = host.paper.orientation
  locked(orientation)
  orientation.addEventListener('change', () => { host.setPaper({ orientation: orientation.value as Orientation }) })
  section('Paper', row('Size', size), row('Orientation', orientation))

  // Échelle: the two fits, then « échelle des jours » — a cause in one state and
  // an effect in three, so it looks different in the two (notes 364)
  const fit = (label: string, on: boolean, change: (on: boolean) => void): HTMLButtonElement => {
    const button = el('button', on ? 'print-fit print-fit-on' : 'print-fit', t(label)) as HTMLButtonElement
    button.type = 'button'
    button.setAttribute('aria-pressed', String(on))
    locked(button)
    button.addEventListener('click', () => { change(!on) })
    return button
  }
  const scale = number(Math.round(host.percent), SCALE_RANGE.min, SCALE_RANGE.max, '5',
    (v) => { host.setPrint({ scale: v === 100 ? null : v }) }, () => {})
  scale.className = 'print-number print-scale'
  if (!host.scaleTyped) {
    scale.disabled = true
    scale.classList.add('print-scale-derived')
    scale.title = t('Worked out from the sheet: turn off a fit to set it by hand')
  }
  section('Scale',
    fit('All hours on one sheet', host.print.fitHours, (on) => { host.setPrint({ fitHours: on ? null : false }) }),
    fit('All days on one sheet', host.print.fitDays, (on) => { host.setPrint({ fitDays: on ? true : null }) }),
    row('Scale of the days', scale, '%'))

  // Marges, with the soft floor
  const margins = MARGIN_SIDES.map((side) => row(SIDE_NAMES[side], number(host.paper.margins[side], 0, 100, '1',
    (v) => { host.setPaper({ margins: { [side]: v } }) }, () => {}), 'mm'))
  const tight = MARGIN_SIDES.some((side) => host.paper.margins[side] < MARGIN_FLOOR_MM)
  section('Margins', ...margins,
    ...(tight ? [el('p', 'print-warning', t('Under {mm} mm a printer may cut the edge of the grid', { mm: String(MARGIN_FLOOR_MM) }))] : []))

  // En-tête et pied de page: a switch and a gap each. What they SAY is edited
  // where it stands, on the sheet — click a field — and what it may say is in
  // the list a hover on the « ? » shows
  const bandRow = (kind: 'header' | 'footer'): HTMLElement => {
    const holder = el('div', 'print-row print-check')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = host.print[kind]
    locked(box)
    box.addEventListener('change', () => { host.setPrint({ [kind]: box.checked ? null : false }) })
    const gap = number(host.print[`${kind}Gap`], GAP_RANGE.min, GAP_RANGE.max, '0.5',
      (v) => { host.setPrint({ [`${kind}Gap`]: v }) }, () => {})
    gap.className = 'print-number print-number-narrow'
    gap.title = t('Space between this band and the planning, in millimetres')
    if (!host.print[kind]) gap.disabled = true
    const name = el('label', 'print-row-label')
    name.append(box, ' ', t(kind === 'header' ? 'Header' : 'Footer'))
    holder.append(name, gap, 'mm')
    return holder
  }
  const help = el('span', 'print-help', '?')
  help.tabIndex = 0
  help.setAttribute('role', 'note')
  const pop = el('div', 'print-help-pop')
  pop.append(el('p', 'print-help-title', t('Fields you can write in a header or a footer')))
  const FIELD_NAMES: Record<string, string> = {
    '{title}': 'the picasso’s title', '{date}': 'the date of printing', '{page}': 'this sheet’s number',
    '{pages}': 'how many sheets there are', '{sheet}': 'sheet x / y', '{summary}': 'what the sheets show of the picasso',
  }
  for (const token of SLOT_TOKENS) {
    const line = el('p', 'print-help-line')
    line.append(el('code', '', token), ` ${t(FIELD_NAMES[token])}`)
    pop.append(line)
  }
  pop.append(el('p', 'print-help-line print-help-hint', t('Click a field on a sheet to write in it and set its type.')))
  help.append(pop)
  const titleRow = el('div', 'print-row')
  titleRow.append(el('span', 'print-row-label', t('Fields')), help)
  section('Header and footer', bandRow('header'), bandRow('footer'), titleRow)

  // L'annexe: one extra sheet, at the end, for what belongs with the picasso but
  // not on it. Blocs are dragged onto it and placed freely, on a 5 mm grid
  const annexeButton = el('button', 'print-btn print-annexe', t(host.hasAnnexe ? 'Remove the annexe sheet' : 'Add an annexe sheet')) as HTMLButtonElement
  annexeButton.type = 'button'
  locked(annexeButton)
  annexeButton.addEventListener('click', () => { if (host.hasAnnexe) host.removeAnnexe(); else host.addAnnexe() })
  annexeButton.title = t('Annexe sheet at the end for the legend and the comments')
  section('Annexe', annexeButton)

  // the blocs that do not print — paper only: what the screen shows is no concern
  // of this list. Taken from here to a sheet, or dropped here from one
  const tray = el('div', 'print-tray')
  if (host.unused.length === 0 && host.empty.length === 0) tray.append(el('span', 'print-tray-empty', t('Everything prints')))
  for (const block of [...host.unused, ...host.empty]) {
    const chip = el('span', host.unused.includes(block) ? 'print-chip' : 'print-chip print-chip-empty', t(BLOCK_NAMES[block]))
    if (!host.unused.includes(block)) chip.title = t('Nothing to print yet')
    chip.draggable = host.editing
    if (host.editing) {
      chip.addEventListener('dragstart', (event) => {
        event.dataTransfer?.setData('text/x-picasso-bloc', block)
        host.dragBloc(block)
      })
      chip.addEventListener('dragend', () => { host.dragBloc(null) })
    } else chip.title = reason
    tray.append(chip)
  }
  if (host.editing) {
    tray.addEventListener('dragover', (event) => { event.preventDefault(); tray.classList.add('print-tray-over') })
    tray.addEventListener('dragleave', () => { tray.classList.remove('print-tray-over') })
    tray.addEventListener('drop', (event) => {
      event.preventDefault()
      tray.classList.remove('print-tray-over')
      const block = event.dataTransfer?.getData('text/x-picasso-bloc')
      if (block !== undefined && (VIEW_BLOCKS as readonly string[]).includes(block)) host.dropOnTray(block as ViewBlock)
    })
  }
  section('Not printed', tray)

  // the end of the panel is the end of the task: print — open to Lecture too,
  // since a co-leader's whole job may be this one button
  const print = el('button', 'print-go', t('Print…')) as HTMLButtonElement
  print.type = 'button'
  print.addEventListener('click', () => { host.printNow() })
  panel.append(print)
  return panel
}
