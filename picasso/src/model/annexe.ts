// SPDX-License-Identifier: MIT
// The annexe sheet: one extra sheet at the end, laid out by hand, for what
// belongs with a picasso but not on it — the staff list, the legend, the note
// (print notes 376–378). A bloc stands at a place in whole millimetres from the
// margin, snapped to a 5 mm grid, and is on the annexe OR on the grid sheets,
// never both: the same legend twice in one document reads as a bug on paper.
//
// Pure, like every mutation: a document in, a document out. Where a bloc lands
// and what a change of paper does to the blocs already there are decided here,
// once, because a wrong answer costs a leader their arrangement.

import { paperMillimetres, resolvePaper } from './paper.ts'
import type { ResolvedPaper } from './paper.ts'
import { resolvePrint, setPrint } from './print.ts'
import type { Annexe } from './print.ts'
import { setPaper } from './paper.ts'
import type { Paper } from './paper.ts'
import type { PlanningDoc } from './types.ts'
import { resolveView, setBlockView } from './view.ts'
import type { ViewBlock } from './view.ts'

/** The grid blocs snap to, in millimetres. */
export const ANNEXE_GRID_MM = 5

/** What a sheet's annexe can hold: the paper less its margins, in millimetres,
 *  from the margin's top-left. */
export function annexeBounds(paper: ResolvedPaper): { width: number; height: number } {
  const { width, height } = paperMillimetres(paper)
  return {
    width: width - paper.margins.left - paper.margins.right,
    height: height - paper.margins.top - paper.margins.bottom,
  }
}

/** A coordinate on the grid: a whole number of fives, so every stored one is an integer. */
export const snapMm = (mm: number): number => Math.round(mm / ANNEXE_GRID_MM) * ANNEXE_GRID_MM || 0

/** Where a bloc let go at (`x`, `y`) lands. Snapped; and a bloc whose top-left is
 *  not on the sheet is REMOVED — « if the block leaves the sheet, it is the
 *  problem of the user ». A bloc that is merely wider or taller than the room it
 *  has is not touched: the sheet clips it. */
export function landOnAnnexe(
  x: number, y: number, bounds: { width: number; height: number },
): { kind: 'land'; x: number; y: number } | { kind: 'removed' } {
  // a point on the sheet stays on it: one that snaps up to the very edge lands
  // on the last cell before it, it is not removed for being a hair from the end
  const onto = (v: number, size: number): number => {
    const snapped = snapMm(v)
    return snapped >= size && v < size ? Math.floor(v / ANNEXE_GRID_MM) * ANNEXE_GRID_MM : snapped
  }
  const sx = onto(x, bounds.width)
  const sy = onto(y, bounds.height)
  return sx < 0 || sy < 0 || x >= bounds.width || y >= bounds.height ? { kind: 'removed' } : { kind: 'land', x: sx, y: sy }
}

/** The document with a bloc taken off the paper altogether — off the annexe too. */
export function removeFromPaper(doc: PlanningDoc, block: ViewBlock): PlanningDoc {
  const annexe = resolvePrint(doc).annexe
  const off = setBlockView(doc, block, { printOn: 'none' })
  if (annexe === null || annexe.blocs[block] === undefined) return off
  const { [block]: _gone, ...rest } = annexe.blocs
  void _gone
  return setPrint(off, { annexe: { blocs: rest } })
}

/** Add the one annexe sheet. There is only one: with one already, nothing changes. */
export function addAnnexe(doc: PlanningDoc): PlanningDoc {
  return resolvePrint(doc).annexe === null ? setPrint(doc, { annexe: { blocs: {} } }) : doc
}

/** Take the annexe sheet away. Its blocs keep what they were set to print as, so
 *  they go back to the sheets of the grid where they were told to be — nothing
 *  that was printed is lost to a click, and undo puts them back on the annexe. */
export function removeAnnexe(doc: PlanningDoc): PlanningDoc {
  return resolvePrint(doc).annexe === null ? doc : setPrint(doc, { annexe: null })
}

/** Put a bloc on the annexe where it was let go. One that did not print starts to
 *  (the first-sheet value stands for « printed »: on the annexe it is only a
 *  marker), and one let go off the sheet is removed from the paper. Without an
 *  annexe sheet, nothing changes. */
export function placeOnAnnexe(doc: PlanningDoc, block: ViewBlock, x: number, y: number): PlanningDoc {
  const { annexe } = resolvePrint(doc)
  if (annexe === null) return doc
  const landing = landOnAnnexe(x, y, annexeBounds(resolvePaper(doc)))
  if (landing.kind === 'removed') return removeFromPaper(doc, block)
  const held = resolveView(doc).blocks[block].printOn
  const placed = setPrint(doc, { annexe: { blocs: { ...annexe.blocs, [block]: { x: landing.x, y: landing.y } } } })
  return held === 'none' ? setBlockView(placed, block, { printOn: 'first-page' }) : placed
}

/** Take a bloc off the annexe, leaving its other settings as they were. */
export function leaveAnnexe(doc: PlanningDoc, block: ViewBlock): PlanningDoc {
  const annexe = resolvePrint(doc).annexe
  if (annexe === null || annexe.blocs[block] === undefined) return doc
  const { [block]: _gone, ...rest } = annexe.blocs
  void _gone
  return setPrint(doc, { annexe: { blocs: rest } })
}

/**
 * A change of paper — size, orientation or margins — AND every removal it
 * causes, as ONE mutation. Millimetres do not rescale, so a smaller sheet leaves
 * some annexe blocs outside it; each of those is removed (their top-left is no
 * longer on the sheet). Raised as silent data loss triggered by a dropdown and
 * reaffirmed (print notes 378): the single mutation is what makes it ONE undo
 * entry, so a leader gets the paper and the whole arrangement back with one press.
 */
export function setPaperKeepingAnnexe(doc: PlanningDoc, change: Paper | null): PlanningDoc {
  const changed = setPaper(doc, change)
  const annexe: Annexe | null = resolvePrint(changed).annexe
  if (annexe === null) return changed
  const bounds = annexeBounds(resolvePaper(changed))
  let next = changed
  for (const block of Object.keys(annexe.blocs) as ViewBlock[]) {
    const at = annexe.blocs[block]!
    if (at.x >= bounds.width || at.y >= bounds.height) next = removeFromPaper(next, block)
  }
  return next
}
