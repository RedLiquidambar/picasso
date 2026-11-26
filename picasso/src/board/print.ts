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

import type { BlockPlace, ResolvedPaper, ResolvedPrint, Slot, Slots } from '../model.ts'
import { SCALE_RANGE, paperMillimetres } from '../model.ts'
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
/** A fit divides the sheet exactly by what it holds; floating point must not
 *  then send the last Day or row to a sheet of its own. */
const EPSILON = 1e-6

/** What a panel takes on paper, in `u`. A panel is laid out in the board's own
 *  font (0.8rem, which is 1 `u`), so the document's `ch` and `em` are measured
 *  in it: a side panel's width is its `ch` or the stylesheet's 15rem — 15 × 16px,
 *  which is 18.75 `u` — and a strip's height its `em`, or six. */
export const DEFAULT_SIDE_PANEL_U = (15 * 16) / PX_PER_U
export const DEFAULT_STRIP_PANEL_U = 6

/** A paper panel's size in `u`: the document's own, or the default of its kind. */
export const panelSizeU = (print: Pick<ResolvedPrint, 'panels'>, place: BlockPlace): number =>
  print.panels[place] ?? (place === 'left' || place === 'right' ? DEFAULT_SIDE_PANEL_U : DEFAULT_STRIP_PANEL_U)

/** Whether the bloc prints on the sheet at `index`: every sheet, or the first only. */
export const carriedOn = (block: { printOn: string }, sheetIndex: number): boolean =>
  block.printOn === 'every-page' || (block.printOn === 'first-page' && sheetIndex === 0)

/** One sheet of the plan: which Days, columns and minutes of the board it
 *  carries — half-open ranges, columns by index, minutes from the grid's top —
 *  and which repeats it wears. */
export interface Sheet {
  /** 0-based, in printing order: down, then over. */
  index: number
  /** Which group of Days (across, from 0) and which band of rows (down, from 0). */
  group: number
  band: number
  days: [number, number]
  columns: [number, number]
  minutes: [number, number]
  /** Whether the header band is drawn on this sheet. */
  header: boolean
  /** The places that keep room for a panel on this sheet, carried or not. */
  panels: BlockPlace[]
  /** How many time axes it carries: none, one at the left, or one at each edge. */
  axes: 0 | 1 | 2
  /** The annexe sheet: laid out by hand, after every sheet of the grid. */
  annexe?: true
}

/** Where the scale came from. In `manual` it is the leader's « échelle des
 *  jours »; in the three others it is derived from the sheet and the field is
 *  only a readout (print notes 363, 364). */
export type ScaleSource = 'both' | 'hours' | 'days' | 'manual'

/** Below this the board's 9.6 pt base becomes 4.8 pt: the aperçu warns. */
export const LEGIBLE_SCALE = 0.5

export interface PrintPlan {
  /** The font-size multiplier: 1 is the board at 100 %. */
  scale: number
  source: ScaleSource
  /** Under `LEGIBLE_SCALE`: warned about, never refused. */
  low: boolean
  /** How many groups of Days there are across, and bands of rows down. */
  across: number
  down: number
  sheets: Sheet[]
}

/** The board's own extent in `u`: the axis, each Day's width, the header and
 *  one row. */
export function extentOf(layout: BoardLayout, chInU: number) {
  const axis = (layout.axisWidth === null ? DEFAULT_AXIS_U : layout.axisWidth * chInU) + RULE_U
  const columns = layout.columns.map((c) => (c.width === null ? DEFAULT_COLUMN_U : c.width * chInU) + RULE_U)
  const days = layout.days.map((d) => {
    let width = 0
    for (let c = d.firstColumn; c < d.firstColumn + d.columnCount; c++) width += columns[c]
    return width
  })
  const rowU = layout.rowHeight ?? DEFAULT_ROW_U
  const header = Math.max(layout.headerRows.length, 1) * HEADER_ROW_U + RULE_U
  return { axis, days, rowU, header }
}

/**
 * What the paper's panels take from the grid, in `u`. A repeated bloc eats
 * width (or height) on the sheets it appears on, so the fill must know: the
 * sheets carrying it hold fewer Days (print notes 365). `every` counts what is
 * on every sheet, `first` what the first sheet adds. Group 0 and band 0 are
 * where the first sheet is, and they are charged the worst case — the cuts are
 * uniform down a group and across a band, so a sheet beside the first may be
 * left with room it does not use.
 */
export function panelReserve(layout: BoardLayout, print: Pick<ResolvedPrint, 'panels'>) {
  const out = {
    every: { left: 0, right: 0, top: 0, bottom: 0 } as Record<BlockPlace, number>,
    first: { left: 0, right: 0, top: 0, bottom: 0 } as Record<BlockPlace, number>,
  }
  for (const block of layout.blocks) {
    const size = panelSizeU(print, block.place)
    if (block.printOn === 'every-page') out.every[block.place] = size
    else if (block.printOn === 'first-page') out.first[block.place] = size
  }
  // a panel on every sheet is not charged twice on the first
  for (const place of ['left', 'right', 'top', 'bottom'] as const) if (out.every[place] > 0) out.first[place] = 0
  const sum = (r: Record<BlockPlace, number>, places: readonly BlockPlace[]) => places.reduce((a, p) => a + r[p], 0)
  return {
    /** Width taken on every sheet, and what the first sheet's group adds. */
    sideEvery: sum(out.every, ['left', 'right']), sideFirst: sum(out.first, ['left', 'right']),
    /** Height taken on every sheet, and what a bloc on the first sheet only adds
     *  — to EVERY sheet too, so that the planning stands at the same height on
     *  all of them and is not shifted between the first and the second. */
    stripEvery: sum(out.every, ['top', 'bottom']), stripFirst: sum(out.first, ['top', 'bottom']),
  }
}

/** The places whose room the sheet at (`group`, `band`) keeps for blocs: a panel
 *  with a bloc on every sheet everywhere; one with a bloc on the first sheet only
 *  all down the first group if it is at a side, and everywhere if it is a strip —
 *  empty on the sheets that do not carry it, so nothing is shifted. */
export function reservedPlaces(layout: BoardLayout, group: number): BlockPlace[] {
  const places = new Set<BlockPlace>()
  for (const block of layout.blocks) {
    const side = block.place === 'left' || block.place === 'right'
    if (block.printOn === 'every-page' || (block.printOn === 'first-page' && (!side || group === 0))) places.add(block.place)
  }
  return [...places]
}

/** The height of one running band's text — the header or the footer — in
 *  millimetres: its tallest slot, a line of that type with a little air. */
export const bandMm = (slots: readonly Pick<Slot, 'size'>[]): number =>
  Math.max(4, Math.round(Math.max(...slots.map((slot) => slot.size)) * 0.3528 * 1.4 * 10) / 10)

type Furniture = Pick<ResolvedPrint, 'header' | 'footer' | 'headerSlots' | 'footerSlots' | 'headerGap' | 'footerGap'>
/** What a band takes of the sheet's height: its text and the gap that keeps it
 *  from the planning — nothing when it is switched off. */
export const bandTakesMm = (print: Furniture, kind: 'header' | 'footer'): number =>
  print[kind] ? bandMm(print[`${kind}Slots`]) + print[`${kind}Gap`] : 0

/** The area a sheet prints the PICASSO on, in millimetres: the paper less its
 *  margins and less the header and the footer, with their gaps, when drawn. */
export function printableMm(paper: ResolvedPaper, print: Furniture | null = null): { width: number; height: number } {
  const { width, height } = paperMillimetres(paper)
  const bands = print === null ? 0 : bandTakesMm(print, 'header') + bandTakesMm(print, 'footer')
  return {
    width: Math.max(1, width - paper.margins.left - paper.margins.right),
    height: Math.max(1, height - paper.margins.top - paper.margins.bottom - bands),
  }
}

/** What the running bands say on one sheet, slot by slot, each slot's text with
 *  its tokens replaced: `{title}` the camp, `{date}` the day of printing, `{page}`
 *  and `{pages}` this sheet's number and how many there are, `{sheet}` the two
 *  together, `{summary}` what the sheets show of the picasso. A band switched off
 *  is null. Pure: the date and the wording are handed in (print notes 374). */
export function furnitureOf(
  sheet: Pick<Sheet, 'index'>, total: number,
  context: {
    title: string
    print: Pick<ResolvedPrint, 'header' | 'footer' | 'headerSlots' | 'footerSlots'>
    date: string
    summary: string
    sheetLabel: (x: number, y: number) => string
  },
): { header: Slots | null; footer: Slots | null } {
  const values: Record<string, string> = {
    '{title}': context.title, '{date}': context.date, '{summary}': context.summary,
    '{page}': String(sheet.index + 1), '{pages}': String(total),
    '{sheet}': context.sheetLabel(sheet.index + 1, total),
  }
  const fill = (slot: Slot): Slot => ({ ...slot, text: slot.text.replace(/\{(title|date|page|pages|sheet|summary)\}/g, (token) => values[token]) })
  const say = (slots: Slots): Slots => [fill(slots[0]), fill(slots[1]), fill(slots[2])]
  return {
    header: context.print.header ? say(context.print.headerSlots) : null,
    footer: context.print.footer ? say(context.print.footerSlots) : null,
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

/** How many axes the sheet at `group` carries, by the leader's repeat. The
 *  first sheet of a row is the first group. */
const axesOf = (axis: ResolvedPrint['axis'], group: number): 0 | 1 | 2 =>
  axis === 'both-edges' ? 2 : axis === 'first-sheet' && group > 0 ? 0 : 1

/**
 * The sheets for the board at `settings.scale`: a grid of them, cut ONLY
 * between Days across — a Day is always one column — and at a row boundary as
 * often as the height needs, down. Each sheet is filled with as many Days as
 * the width takes, so sheets differ: Days differ in width (a Day may hide
 * Tracks) and an axis takes room only where one is drawn. A Day wider than a
 * whole sheet still gets its own, never none. Emitted down then over, so a
 * group's sheets come out of the printer together (print notes 358–361, 365).
 */
export function planSheets(layout: BoardLayout, paper: ResolvedPaper, chInU: number, settings: ResolvedPrint): PrintPlan {
  const e = extentOf(layout, chInU)
  const area = printableMm(paper, settings)
  const rows = Math.max(1, Math.ceil(layout.spanMinutes / layout.slotMinutes))
  // The four states of the two fit icons (print notes 363). « Hours » is the
  // camp's hours, the same on every Day; « days » is every Day of the camp, on
  // one sheet, which wears its axes like any first sheet does.
  const source: ScaleSource = settings.fitHours && settings.fitDays ? 'both'
    : settings.fitHours ? 'hours' : settings.fitDays ? 'days' : 'manual'
  const reserve = panelReserve(layout, settings)
  const fitHeight = area.height / MM_PER_U / (e.header + rows * e.rowU + 2 * RULE_U + reserve.stripEvery + reserve.stripFirst)
  const fitWidth = area.width / MM_PER_U / (axesOf(settings.axis, 0) * e.axis + e.days.reduce((sum, d) => sum + d, 0) + reserve.sideEvery + reserve.sideFirst)
  const wanted = source === 'both' ? Math.min(fitHeight, fitWidth)
    : source === 'hours' ? fitHeight : source === 'days' ? fitWidth : settings.scale / 100
  // the same range a typed scale has: a fit that asks for more or less is held to it
  const scale = Math.min(Math.max(wanted, SCALE_RANGE.min / 100), SCALE_RANGE.max / 100)
  const widthU = area.width / MM_PER_U / scale + EPSILON
  const heightU = area.height / MM_PER_U / scale + EPSILON

  // across: groups of Days, filled
  const groups: { days: [number, number]; columns: [number, number] }[] = []
  let day = 0
  while (day < layout.days.length) {
    const group = groups.length
    let used = e.axis * axesOf(settings.axis, group) + reserve.sideEvery + (group === 0 ? reserve.sideFirst : 0)
    const first = day
    while (day < layout.days.length && (day === first || used + e.days[day] <= widthU)) used += e.days[day++]
    const last = layout.days[day - 1]
    groups.push({
      days: [first, day],
      columns: [layout.days[first].firstColumn, last.firstColumn + last.columnCount],
    })
  }
  if (groups.length === 0) groups.push({ days: [0, 0], columns: [0, 0] })

  // down: bands of rows, each cut at a row boundary. The first always wears the
  // header; the others do when the leader says so, and then have less room.
  const bands: { minutes: [number, number]; header: boolean }[] = []
  for (let row = 0; row < rows; ) {
    const header = bands.length === 0 || settings.band === 'every-row'
    const taken = reserve.stripEvery + reserve.stripFirst
    const room = Math.max(1, Math.floor((heightU - (header ? e.header : 0) - 2 * RULE_U - taken) / e.rowU))
    const end = Math.min(rows, row + room)
    bands.push({
      minutes: [row * layout.slotMinutes, Math.min(layout.spanMinutes, end * layout.slotMinutes)],
      header,
    })
    row = end
  }

  const sheets: Sheet[] = []
  groups.forEach((g, group) => bands.forEach((b, band) => {
    sheets.push({
      index: sheets.length, group, band, days: g.days, columns: g.columns, minutes: b.minutes,
      header: b.header, axes: axesOf(settings.axis, group), panels: reservedPlaces(layout, group),
    })
  }))
  // the annexe, when there is one, is the last sheet: it follows the grid in the
  // pile and in the one « feuille x / y » numbering, and stands in a column of its own
  if (settings.annexe !== null) {
    sheets.push({
      index: sheets.length, group: groups.length, band: 0, days: [0, 0], columns: [0, 0], minutes: [0, 0],
      header: false, axes: 0, panels: [], annexe: true,
    })
  }
  return { scale, source, low: scale < LEGIBLE_SCALE, across: groups.length, down: bands.length, sheets }
}

/**
 * The board's layout restricted to one sheet: its columns and Days rebased to
 * start at 0, its header cells cut to those columns, its gridlines and boxes cut
 * to the sheet's minutes, and its blocs to those the sheet carries. A box (or an annotation) straddling a row cut is in both slices, clipped
 * — its label, which a box draws from its top, is therefore repeated on the
 * lower part (print notes 359). Pure; edit mode's additions are left behind,
 * as they have no place on a sheet.
 */
export function sliceLayout(layout: BoardLayout, sheet: Sheet): BoardLayout {
  const [c0, c1] = sheet.columns
  const [m0, m1] = sheet.minutes
  const columns = layout.columns.slice(c0, c1).map((c) => ({ ...c, index: c.index - c0 }))
  const days = layout.days.slice(sheet.days[0], sheet.days[1]).map((d) => ({ ...d, firstColumn: d.firstColumn - c0 }))
  const headerRows = layout.headerRows.map((row) => ({
    ...row,
    cells: row.cells.flatMap((cell) => {
      const from = Math.max(cell.firstColumn, c0)
      const to = Math.min(cell.firstColumn + cell.span, c1)
      return to > from ? [{ ...cell, firstColumn: from - c0, span: to - from }] : []
    }),
  }))
  const boxes = layout.boxes.flatMap((box) => {
    if (box.column + box.span <= c0 || box.column >= c1) return []
    const top = Math.max(box.offset, m0)
    const bottom = Math.min(box.offset + box.height, m1)
    if (bottom <= top) return []
    return [{ ...box, column: box.column - c0, offset: top - m0, height: bottom - top }]
  })
  // annotations are cut as the boxes are: on both sheets of a row cut, clipped,
  // with their text on each
  const annotations = layout.annotations.flatMap((note) => {
    if (note.column + note.span <= c0 || note.column >= c1) return []
    const top = Math.max(note.offset, m0)
    const bottom = Math.min(note.offset + note.height, m1)
    if (bottom <= top) return []
    return [{ ...note, column: note.column - c0, offset: top - m0, height: bottom - top }]
  })
  const gridlines = layout.gridlines
    .filter((line) => line.offset >= m0 && line.offset < m1)
    .map((line) => ({ ...line, offset: line.offset - m0 }))
  const { hiddenMarkers: _markers, phantomDays: _phantoms, ...kept } = layout
  void _markers; void _phantoms
  // the blocs this sheet carries: on every sheet, or on the first only
  const blocks = layout.blocks.filter((b) => carriedOn(b, sheet.index))
  return { ...kept, spanMinutes: m1 - m0, days, columns, gridlines, headerRows, boxes, annotations, blocks, outOfBounds: [] }
}

/**
 * Which panel a bloc dropped at (`x`, `y`) on a sheet of `width` × `height`
 * takes: the panel of the nearest edge. Any point of the sheet lands somewhere —
 * the sheet is the target, not a thin rim of it, which is what a hand aiming at
 * « the left of the grid » actually does. Coordinates are the sheet's own, in
 * any one unit (print notes 379).
 */
export function edgeDrop(x: number, y: number, width: number, height: number): BlockPlace {
  const distances: [BlockPlace, number][] = [['left', x], ['right', width - x], ['top', y], ['bottom', height - y]]
  return distances.reduce((best, d) => (d[1] < best[1] ? d : best))[0]
}

/** One activity of a sheet as a rectangle of the sheet, each side a fraction from
 *  0 to 1 of the planning's width or height on it, and the colour it is drawn in
 *  (null for the neutral one). */
export interface MiniRect { x: number; y: number; w: number; h: number; color: string | null }

/** The activities of one sheet as rectangles — and nothing else — for the small
 *  picture of the sheet in the aperçu's row of pages. Columns are drawn of equal
 *  width: it is a schematic, not a scale drawing. The annexe has none. */
export function miniRects(layout: BoardLayout, sheet: Sheet): MiniRect[] {
  const slice = sliceLayout(layout, sheet)
  const columns = slice.columns.length
  if (columns === 0 || slice.spanMinutes <= 0) return []
  return slice.boxes.map((box) => ({
    x: (box.column + (box.span * box.lane) / box.lanes) / columns,
    w: box.span / box.lanes / columns,
    y: box.offset / slice.spanMinutes,
    h: box.height / slice.spanMinutes,
    color: box.color,
  }))
}
