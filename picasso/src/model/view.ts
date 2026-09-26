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

import type { PlanningDoc } from './types.ts'

/** How a Day's date is displayed. `day N` is the day-number form an undated
 *  planning uses. */
export const DATE_FORMATS = ['dd/mm/yyyy', 'Monday dd mmmm', 'day N', 'Monday'] as const
export type DateFormat = (typeof DATE_FORMATS)[number]

/** The Board blocks a document places. */
export const VIEW_BLOCKS = ['legend', 'responsibles', 'metadata'] as const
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
}

/** The `view` block as the file stores it — sparse, additive, optional. */
export interface View {
  dateFormat?: DateFormat
  blocks?: Partial<Record<ViewBlock, BlockView>>
}

/** The view with every default applied: what a renderer reads. */
export interface ResolvedView {
  dateFormat: DateFormat
  blocks: Record<ViewBlock, Required<BlockView>>
}

/** The layout a block has when the document says nothing. The legend prints
 *  on every page so a multi-page picasso decodes without flipping back; the
 *  rest are reference, printed once. All below the grid, as in the real
 *  Excel picassos. */
const DEFAULT_BLOCKS: Record<ViewBlock, Required<BlockView>> = {
  legend: { show: true, place: 'bottom', printOn: 'every-page' },
  responsibles: { show: true, place: 'bottom', printOn: 'first-page' },
  metadata: { show: true, place: 'bottom', printOn: 'first-page' },
}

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
  for (const block of VIEW_BLOCKS) {
    const own = stored[block] ?? {}
    const fallback = DEFAULT_BLOCKS[block]
    blocks[block] = {
      show: own.show ?? fallback.show,
      place: own.place ?? fallback.place,
      printOn: own.printOn ?? fallback.printOn,
    }
  }
  return {
    dateFormat: view.dateFormat ?? (doc.startDate == null ? 'day N' : 'Monday dd mmmm'),
    blocks,
  }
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

/**
 * Change any of one block's `show`, `place` and `printOn`. Only what is
 * given is written; the rest keeps whatever the file held (or its default),
 * and fields this build doesn't know survive untouched.
 */
export function setBlockView(doc: PlanningDoc, block: ViewBlock, change: BlockView): PlanningDoc {
  assertOneOf(block, VIEW_BLOCKS, 'view block')
  if (change.show !== undefined) assertOneOf(change.show, [true, false], 'show')
  if (change.place !== undefined) assertOneOf(change.place, BLOCK_PLACES, 'block place')
  if (change.printOn !== undefined) assertOneOf(change.printOn, PRINT_ON, 'printOn')
  const view = doc.view ?? {}
  const blocks = view.blocks ?? {}
  // only the three known fields, whatever else an untyped caller hands over:
  // nothing but layout intent may reach the file
  const defined: BlockView = {}
  if (change.show !== undefined) defined.show = change.show
  if (change.place !== undefined) defined.place = change.place
  if (change.printOn !== undefined) defined.printOn = change.printOn
  return withView(doc, { ...view, blocks: { ...blocks, [block]: { ...(blocks[block] ?? {}), ...defined } } })
}
