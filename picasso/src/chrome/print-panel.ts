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

import type { FontFamily, MarginSide, Orientation, PaperSize, PrintChange, ResolvedPaper, ResolvedPrint, Slots, ViewBlock } from '../model.ts'
import { FONT_FAMILIES, FONT_SIZE_RANGE, MARGIN_SIDES, ORIENTATIONS, PAPER_SIZES, SCALE_RANGE, SLOT_TOKENS, VIEW_BLOCKS } from '../model.ts'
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
  // two by two, as the sheet is: top and bottom, left and right
  const grid = el('div', 'print-grid')
  grid.append(margins[0], margins[2], margins[3], margins[1])
  const tight = MARGIN_SIDES.some((side) => host.paper.margins[side] < MARGIN_FLOOR_MM)
  section('Margins', grid,
    ...(tight ? [el('p', 'print-warning', t('Under {mm} mm a printer may cut the edge of the grid', { mm: String(MARGIN_FLOOR_MM) }))] : []))

  // En-tête et pied de page: each its own switch, both on by default, and each
  // with three slots — a list to pick from that is also a field to write in —
  // and a type of its own
  const TOKEN_NAMES: Record<string, string> = {
    '{title}': 'Camp title', '{date}': 'Date of printing', '{sheet}': 'Sheet x / y', '{summary}': 'What the sheets show',
  }
  const tokens = document.createElement('datalist')
  tokens.id = 'print-slot-tokens'
  for (const token of SLOT_TOKENS) {
    const option = document.createElement('option')
    option.value = token
    option.label = t(TOKEN_NAMES[token])
    tokens.append(option)
  }
  const FAMILY_NAMES: Record<FontFamily, string> = { sans: 'Sans serif', serif: 'Serif', mono: 'Monospace' }
  const bandRows = (kind: 'header' | 'footer'): HTMLElement[] => {
    const on = host.print[kind]
    const slots = host.print[`${kind}Slots`]
    const size = host.print[`${kind}Size`]
    const family = host.print[`${kind}Family`]
    const switchRow = el('label', 'print-row print-check')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = on
    locked(box)
    box.addEventListener('change', () => { host.setPrint({ [kind]: box.checked ? null : false }) })
    switchRow.append(box, el('span', 'print-row-label', t(kind === 'header' ? 'Header' : 'Footer')))
    // the type of the band: a size in points and a family, beside the name
    const sizeInput = number(size, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max, '0.5',
      (v) => { host.setPrint({ [`${kind}Size`]: v }) }, () => {})
    sizeInput.title = t('Size in points')
    sizeInput.className = 'print-number print-number-narrow'
    const familyInput = document.createElement('select')
    for (const f of FONT_FAMILIES) {
      const o = document.createElement('option')
      o.value = f
      o.textContent = t(FAMILY_NAMES[f])
      familyInput.append(o)
    }
    familyInput.value = family
    familyInput.title = t('Typeface')
    locked(familyInput)
    familyInput.addEventListener('change', () => { host.setPrint({ [`${kind}Family`]: familyInput.value as FontFamily }) })
    if (!on) { sizeInput.disabled = true; familyInput.disabled = true }
    switchRow.append(sizeInput, 'pt', familyInput)
    const slotRows = (['Left', 'Centre', 'Right'] as const).map((label, i) => {
      const input = document.createElement('input')
      input.type = 'text'
      input.setAttribute('list', tokens.id)
      input.value = slots[i]
      input.className = 'print-text'
      input.placeholder = '—'
      locked(input)
      if (!on) input.disabled = true
      input.addEventListener('change', () => {
        const next = [...slots] as Slots
        next[i] = input.value
        host.setPrint({ [`${kind}Slots`]: next })
      })
      return row(label, input)
    })
    return [switchRow, ...slotRows]
  }
  section('Header and footer', tokens, ...bandRows('header'), ...bandRows('footer'),
    el('p', 'print-note', t('The browser also prints its own header and footer, with the file’s path, unless you turn them off in the print dialog. To make a PDF, choose « Save as PDF » there.')))

  // the blocs that do not print — paper only: what the screen shows is no concern
  // of this list. Taken from here to a sheet, or dropped here from one
  const tray = el('div', 'print-tray')
  if (host.unused.length === 0) tray.append(el('span', 'print-tray-empty', t('Everything prints')))
  for (const block of host.unused) {
    const chip = el('span', 'print-chip', t(BLOCK_NAMES[block]))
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
