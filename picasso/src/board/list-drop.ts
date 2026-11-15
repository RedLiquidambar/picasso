// SPDX-License-Identifier: MIT
// What dropping a row of a camp's list would do (editors notes 338, 339, 344)
// — one gesture that means three things by position and by how long the
// pointer has rested, written once and apart from the DOM for the reason
// `landing.ts` is. The dwell threshold and « a fast drag is a reorder » live
// HERE, never in a timer the DOM keeps: the DOM only reports how long the
// pointer has been where it is.
//
// Pure and DOM-free. Rectangles are whatever space the caller measured in.

/** How long the pointer rests centred on a row before the drop is a merge. */
export const MERGE_DWELL_MS = 500

/** The share of a row's height, from its middle outwards, that counts as
 *  « centred on it »; the rest, top and bottom, belongs to the gaps. */
export const CENTRE_SHARE = 0.5

/** One row as the screen shows it. `list` names the list it is in, so a drag
 *  can tell its own list from another. */
export interface ListRow {
  id: string
  list: string
  top: number
  bottom: number
}

/** What a drag is allowed to mean, by the lists it can reach. The first
 *  ticket's Teams have one list and merge; the Responsibles editor will have
 *  two and add members. */
export interface ListRules {
  /** Whether a row may be merged into another of its own list. */
  merge: boolean
  /** For a row of the key list, the list whose rows it joins as a member
   *  when dropped on one. */
  member?: Record<string, string>
}

export type RowDrop =
  /** Move before the row at `index` of the grabbed row's list, counting the
   *  rows without the grabbed one (as the model's `move*` read it). */
  | { kind: 'reorder'; index: number }
  | { kind: 'merge'; into: string }
  | { kind: 'member'; of: string }
  | { kind: 'refused'; on: string }
  | { kind: 'nothing' }

/**
 * The drop for a row `grabbed` held at height `y`, over `rows`, the pointer
 * having rested there for `dwellMs`.
 *
 * - Over the middle of another row of its own list: a merge once the dwell has
 *   elapsed, a reorder to the nearest gap until then.
 * - Over a gap, or the edge of a row, or the dwell not yet elapsed: a reorder
 *   to the nearest gap. The same point with the dwell elapsed is still a
 *   reorder — it is not centred.
 * - On the grabbed row itself: nothing.
 * - Over a row of a list the rules make a target of: a member, no dwell.
 * - Over any other row of another list: refused.
 * - Off every row: nothing.
 */
export function dropOnRow(
  grabbed: ListRow,
  y: number,
  rows: readonly ListRow[],
  dwellMs: number,
  rules: ListRules,
): RowDrop {
  const over = rows.find((r) => y >= r.top && y <= r.bottom)
  if (over === undefined) return { kind: 'nothing' }
  if (over.id === grabbed.id) return { kind: 'nothing' }

  if (over.list !== grabbed.list) {
    const target = rules.member?.[grabbed.list]
    return target === over.list ? { kind: 'member', of: over.id } : { kind: 'refused', on: over.id }
  }

  const own = rows.filter((r) => r.list === grabbed.list && r.id !== grabbed.id)
  const half = ((over.bottom - over.top) * CENTRE_SHARE) / 2
  const middle = (over.top + over.bottom) / 2
  if (rules.merge && dwellMs >= MERGE_DWELL_MS && Math.abs(y - middle) <= half) {
    return { kind: 'merge', into: over.id }
  }
  // the nearest gap: before this row when the pointer is in its upper half
  const at = own.findIndex((r) => r.id === over.id)
  return { kind: 'reorder', index: y < middle ? at : at + 1 }
}
