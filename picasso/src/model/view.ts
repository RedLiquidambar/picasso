// SPDX-License-Identifier: MIT
// The document's `view` block: the layout intent a leader chose for the
// picasso — how dates read, where the legend / responsibles / metadata
// blocks sit and how they print — carried in the file so every reader and
// every printout sees it as designed (DECISIONS.md 2026-09-26). Reader
// comfort (zoom, scroll, theme, collapsed panels) is NOT here and never
// will be: it lives in localStorage (docs/PLATFORM.md §4).
//
// Every value is drawn from a closed set the Board knows how to draw.
// Everything is optional in the file: defaults are applied on READ by
// resolveView, never written into a new planning.

import { resolvePaper } from './paper.ts'
import type { Paper, ResolvedPaper } from './paper.ts'
import { resolvePrint, setPrint } from './print.ts'
import type { PrintSettings, ResolvedPrint } from './print.ts'
import type { PlanningDoc } from './types.ts'

/** How a Day's date is displayed. `day N` is the day-number form an undated
 *  planning uses. */
export const DATE_FORMATS = ['dd/mm/yyyy', 'Monday dd mmmm', 'day N', 'Monday'] as const
export type DateFormat = (typeof DATE_FORMATS)[number]

/** The Board blocks a document places. */
export const VIEW_BLOCKS = ['legend', 'responsibles', 'metadata', 'notes', 'teams'] as const
export type ViewBlock = (typeof VIEW_BLOCKS)[number]

/** Where a block sits. The place IS the orientation — a side block reads as
 *  a vertical list, a top/bottom one as a horizontal strip — so there is no
 *  second field to contradict it. */
export const BLOCK_PLACES = ['top', 'bottom', 'left', 'right'] as const
export type BlockPlace = (typeof BLOCK_PLACES)[number]

/** Which printed pages carry a block. */
export const PRINT_ON = ['first-page', 'every-page', 'none'] as const
export type PrintOn = (typeof PRINT_ON)[number]

/** One block's layout, as the file stores it: any field may be missing and
 *  then reads as its default. */
export interface BlockView {
  show?: boolean
  place?: BlockPlace
  printOn?: PrintOn
  /** The panel it prints in, which is NOT where it sits on screen: a leader's
   *  working view and their printout are two documents. Absent = the screen's
   *  place, until the bloc is placed on paper (print notes 376). */
  paperPlace?: BlockPlace
  /** Its place among the blocs of one panel, smaller first. Absent = its
   *  index in `VIEW_BLOCKS`, which is also the tie-break between two blocs
   *  holding the same number (notes 303). */
  order?: number
}

/** The `view` block as the file stores it — sparse, additive, optional. */
export interface View {
  dateFormat?: DateFormat
  /** Whether the responsibles bloc says how many activities each entry is on.
   *  Document data, not a screen preference: the bloc is printed content
   *  (editors notes 329). Absent = off. */
  responsibleCounts?: boolean
  /** The time axis's width, in character widths (`ch`) like a Track's — it is
   *  not a Track, so it lives here (notes 235). Absent = the default. */
  axisWidth?: number
  /** One row's height in EM of the board's font, so the zoom carries it; a
   *  leader reads it in points (notes 242). Absent = the default. */
  rowHeight?: number
  /** The planning's background colour — the header, the time axis and the
   *  grid share it — as `#rrggbb`. Absent = white (the theme's own in the dark). */
  background?: string
  blocks?: Partial<Record<ViewBlock, BlockView>>
  /** The size of each of the four panels around the board: a width in `ch`
   *  for left and right, a height in `em` for top and bottom. Absent = the
   *  stylesheet's (notes 304). */
  panels?: Partial<Record<BlockPlace, number>>
  /** The paper it prints on: size, orientation, margins (print notes 367). */
  paper?: Paper
  /** How it falls onto paper: the repeats and the scale (print notes 358–366). */
  print?: PrintSettings
}

/** The view with every default applied: what a renderer reads. */
export interface ResolvedView {
  dateFormat: DateFormat
  responsibleCounts: boolean
  /** `ch`, or null for the board's own default width. */
  axisWidth: number | null
  /** `em`, or null for the board's own default row height. */
  rowHeight: number | null
  /** `#rrggbb`, or null for the default. */
  background: string | null
  blocks: Record<ViewBlock, Required<BlockView>>
  /** Each panel's size (`ch` or `em`, see `View.panels`), or null for the
   *  stylesheet's own. */
  panels: Record<BlockPlace, number | null>
  paper: ResolvedPaper
  print: ResolvedPrint
}

/** The layout a block has when the document says nothing. The legend prints
 *  on every page so a multi-page picasso decodes without flipping back; the
 *  rest are reference, printed once. À propos above the board, the
 *  responsibles beside it, the legend below it (notes 300); the notes stay
 *  hidden until asked for, and never print unless told to; so does the teams'
 *  legend, which waits in the right panel. */
const DEFAULT_BLOCKS: Record<ViewBlock, Omit<Required<BlockView>, 'order' | 'paperPlace'>> = {
  legend: { show: true, place: 'bottom', printOn: 'every-page' },
  responsibles: { show: true, place: 'right', printOn: 'first-page' },
  metadata: { show: true, place: 'top', printOn: 'first-page' },
  notes: { show: false, place: 'right', printOn: 'none' },
  teams: { show: false, place: 'right', printOn: 'none' },
}

/** What a size may be: a hand-edited file holding more or less is reported
 *  rather than drawn. Widths in `ch`, the row height in `em`. */
export const WIDTH_RANGE = { min: 2, max: 120 } as const
export const ROW_HEIGHT_RANGE = { min: 0.5, max: 8 } as const
/** A side panel's width in `ch`, a top or bottom one's height in `em`. */
export const PANEL_WIDTH_RANGE = { min: 8, max: 120 } as const
export const PANEL_HEIGHT_RANGE = { min: 2, max: 40 } as const

/** The range a panel's size must fall in, which its place decides. */
export const panelRange = (place: BlockPlace) =>
  place === 'left' || place === 'right' ? PANEL_WIDTH_RANGE : PANEL_HEIGHT_RANGE
/** True for a size the panel at `place` can have. */
export const isPanelSize = (place: BlockPlace, v: unknown): v is number => {
  const { min, max } = panelRange(place)
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
}

/** True for a colour the file may carry: six hex digits, nothing a stylesheet
 *  could read as anything else. */
export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)

/** True for a width a column can have. */
export const isWidth = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= WIDTH_RANGE.min && v <= WIDTH_RANGE.max
/** True for a row height a grid can have. */
export const isRowHeight = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= ROW_HEIGHT_RANGE.min && v <= ROW_HEIGHT_RANGE.max

/**
 * The document's view with defaults filled in, field by field. The default
 * date format follows the planning — a calendar form when it has a start
 * date, the day-number form when it has none — which is why defaults are
 * resolved here rather than stamped into new files: a stored default would
 * stop following. An explicit `dateFormat` always wins. `null` anywhere
 * reads as absent, as validatePlanning accepts it.
 */
export function resolveView(doc: PlanningDoc): ResolvedView {
  const view = doc.view ?? {}
  const stored = view.blocks ?? {}
  const blocks = {} as Record<ViewBlock, Required<BlockView>>
  VIEW_BLOCKS.forEach((block, index) => {
    const own = stored[block] ?? {}
    const fallback = DEFAULT_BLOCKS[block]
    blocks[block] = {
      show: own.show ?? fallback.show,
      place: own.place ?? fallback.place,
      printOn: own.printOn ?? fallback.printOn,
      // never from `own.place`: that is the layout of THIS screen, and each person keeps
      // their own, so reading it would print one block in two panels on two computers
      paperPlace: own.paperPlace ?? fallback.place,
      order: typeof own.order === 'number' && Number.isFinite(own.order) ? own.order : index,
    }
  })
  const panels = {} as Record<BlockPlace, number | null>
  for (const place of BLOCK_PLACES) {
    const size = view.panels?.[place]
    panels[place] = isPanelSize(place, size) ? size : null
  }
  return {
    dateFormat: view.dateFormat ?? (doc.startDate == null ? 'day N' : 'Monday dd mmmm'),
    responsibleCounts: view.responsibleCounts === true,
    // no default is written here: the stylesheet owns the look of a planning
    // that says nothing, which is what keeps such a file looking as it did
    // a value out of range is the validator's to report, and reads as absent
    axisWidth: isWidth(view.axisWidth) ? view.axisWidth : null,
    rowHeight: isRowHeight(view.rowHeight) ? view.rowHeight : null,
    background: isColor(view.background) ? view.background : null,
    blocks,
    panels,
    paper: resolvePaper(doc),
    print: resolvePrint(doc),
  }
}

/** The blocs in the order a panel lists them: by `order`, `VIEW_BLOCKS`
 *  breaking a tie. */
export function blocksInOrder(view: ResolvedView): ViewBlock[] {
  return [...VIEW_BLOCKS].sort((a, b) =>
    view.blocks[a].order - view.blocks[b].order || VIEW_BLOCKS.indexOf(a) - VIEW_BLOCKS.indexOf(b))
}

/** Throws unless `value` is one of `set`. */
function assertOneOf(value: unknown, set: readonly unknown[], what: string): void {
  if (!set.includes(value)) {
    throw new Error(`picasso model: ${what} ${JSON.stringify(value)} is not one of ${set.map((v) => JSON.stringify(v)).join(', ')}`)
  }
}

/** The document with this view — and with NO view once nothing is left in
 *  it, so setting and clearing a choice gives back the document it was. */
function withView(doc: PlanningDoc, view: View & Record<string, unknown>): PlanningDoc {
  const next = { ...doc }
  if (Object.keys(view).length === 0) delete next.view
  else next.view = view
  return next
}

/** Choose how dates are displayed, or give the choice back to the default
 *  with null. Pure, like every mutation: the input is never touched. */
export function setDateFormat(doc: PlanningDoc, dateFormat: DateFormat | null): PlanningDoc {
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  if (dateFormat === null) {
    delete view.dateFormat
  } else {
    assertOneOf(dateFormat, DATE_FORMATS, 'date format')
    view.dateFormat = dateFormat
  }
  return withView(doc, view)
}

/** Switch the counts on the responsibles bloc on or off; off gives the choice
 *  back to the default and leaves no trace in the file. */
export function setResponsibleCounts(doc: PlanningDoc, on: boolean): PlanningDoc {
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  if (on) view.responsibleCounts = true
  else delete view.responsibleCounts
  return withView(doc, view)
}

/**
 * Change any of one block's `show`, `place`, `printOn`, `paperPlace` and `order`. Only what is
 * given is written; the rest keeps whatever the file held (or its default),
 * and fields this build doesn't know survive untouched.
 */
export function setBlockView(doc: PlanningDoc, block: ViewBlock, change: BlockView): PlanningDoc {
  assertOneOf(block, VIEW_BLOCKS, 'view block')
  if (change.show !== undefined) assertOneOf(change.show, [true, false], 'show')
  if (change.place !== undefined) assertOneOf(change.place, BLOCK_PLACES, 'block place')
  if (change.printOn !== undefined) assertOneOf(change.printOn, PRINT_ON, 'printOn')
  if (change.paperPlace !== undefined) assertOneOf(change.paperPlace, BLOCK_PLACES, 'paper place')
  if (change.order !== undefined && !(typeof change.order === 'number' && Number.isFinite(change.order))) {
    throw new Error(`picasso model: order ${JSON.stringify(change.order)} is not a finite number`)
  }
  const view = doc.view ?? {}
  const blocks = view.blocks ?? {}
  // only the four known fields, whatever else an untyped caller hands over:
  // nothing but layout intent may reach the file
  const defined: BlockView = {}
  if (change.show !== undefined) defined.show = change.show
  if (change.place !== undefined) defined.place = change.place
  if (change.printOn !== undefined) defined.printOn = change.printOn
  if (change.paperPlace !== undefined) defined.paperPlace = change.paperPlace
  if (change.order !== undefined) defined.order = change.order
  return withView(doc, { ...view, blocks: { ...blocks, [block]: { ...(blocks[block] ?? {}), ...defined } } })
}

/** The blocs that do not print — `printOn: 'none'` and nothing else — in a
 *  panel's order. Paper only: a bloc hidden on screen but printed is not here,
 *  because screen and paper are independent axes (print notes 379). */
export function unusedBlocs(doc: PlanningDoc): ViewBlock[] {
  const view = resolveView(doc)
  return blocksInOrder(view).filter((b) => view.blocks[b].printOn === 'none')
}

/** Put a bloc on paper in panel `place`. One that did not print starts on the
 *  first sheet only — the safer default — and one that already prints keeps the
 *  sheets it was on. One change, so one undo entry. */
export function placeOnPaper(doc: PlanningDoc, block: ViewBlock, place: BlockPlace): PlanningDoc {
  // a bloc is on the annexe or on the grid sheets, never both
  const annexe = resolvePrint(doc).annexe
  if (annexe?.blocs[block] !== undefined) {
    const { [block]: _gone, ...rest } = annexe.blocs
    void _gone
    doc = setPrint(doc, { annexe: { blocs: rest } })
  }
  const now = resolveView(doc).blocks[block]
  const held = now.printOn
  // already there: nothing to write, so no undo entry and no dirty file
  if (held !== 'none' && now.paperPlace === place) return doc
  return setBlockView(doc, block, { paperPlace: place, printOn: held === 'none' ? 'first-page' : held })
}

/** How many blocs one panel holds: with four blocs in all, a fourth in one
 *  panel would be every bloc in it, and the other three panels bare. */
export const PANEL_CAPACITY = 3

/**
 * Put `block` in panel `place` at position `index` among the SHOWN blocs it
 * holds (the dragged one left out), and number the panel afresh so that the
 * position is the document's, not the tie-break's. A hidden bloc keeps its
 * place in the panel's order, after the shown one it followed. One change,
 * so one undo entry.
 */
export function placeBloc(doc: PlanningDoc, block: ViewBlock, place: BlockPlace, index: number): PlanningDoc {
  assertOneOf(place, BLOCK_PLACES, 'block place')
  const resolved = resolveView(doc)
  const others = blocksInOrder(resolved).filter((b) => b !== block && resolved.blocks[b].place === place)
  const shown = others.filter((b) => resolved.blocks[b].show)
  const before = shown[Math.max(0, Math.floor(index))]
  const at = before === undefined ? others.length : others.indexOf(before)
  const sequence = [...others.slice(0, at), block, ...others.slice(at)]
  let next = doc
  sequence.forEach((b, n) => { next = setBlockView(next, b, b === block ? { place, order: n } : { order: n }) })
  return next
}

function assertSize(ok: boolean, value: unknown, what: string, range: { min: number; max: number }): void {
  if (!ok) throw new Error(`picasso model: ${what} ${JSON.stringify(value)} is not a number from ${range.min} to ${range.max}`)
}

/** The time axis's width in `ch`, or back to the default with null. */
export function setAxisWidth(doc: PlanningDoc, width: number | null): PlanningDoc {
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  if (width === null) delete view.axisWidth
  else {
    assertSize(isWidth(width), width, 'axis width', WIDTH_RANGE)
    view.axisWidth = width
  }
  return withView(doc, view)
}

/** One row's height in `em`, or back to the default with null. */
export function setRowHeight(doc: PlanningDoc, height: number | null): PlanningDoc {
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  if (height === null) delete view.rowHeight
  else {
    assertSize(isRowHeight(height), height, 'row height', ROW_HEIGHT_RANGE)
    view.rowHeight = height
  }
  return withView(doc, view)
}

/** The planning's background colour (`#rrggbb`), or back to white with null. */
export function setBackground(doc: PlanningDoc, color: string | null): PlanningDoc {
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  if (color === null) delete view.background
  else {
    if (!isColor(color)) throw new Error(`picasso model: background ${JSON.stringify(color)} is not a #rrggbb colour`)
    view.background = color.toLowerCase()
  }
  return withView(doc, view)
}

/** The size of one panel — `ch` wide for left and right, `em` high for top
 *  and bottom — or back to the stylesheet's with null. */
export function setPanelSize(doc: PlanningDoc, place: BlockPlace, size: number | null): PlanningDoc {
  assertOneOf(place, BLOCK_PLACES, 'panel')
  const view: View & Record<string, unknown> = { ...(doc.view ?? {}) }
  const panels = { ...(view.panels ?? {}) }
  if (size === null) delete panels[place]
  else {
    assertSize(isPanelSize(place, size), size, `${place} panel size`, panelRange(place))
    panels[place] = size
  }
  if (Object.keys(panels).length === 0) delete view.panels
  else view.panels = panels
  return withView(doc, view)
}
