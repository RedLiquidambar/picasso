// SPDX-License-Identifier: MIT
// Walking the board with the arrows — the other way to reach an activity,
// for a leader whose hand is on the keyboard.
//
// It reads the BOARD, not the document: `layoutBoard`'s boxes already know
// which columns each activity covers and where it sits in time, so a band
// across a whole Day is "in" each of its columns by arithmetic rather than
// by a special case, and an activity on a hidden Track — drawn nowhere — is
// absent from the path for free. The arrows can only ever reach what the
// reader can see, which is the property that matters.
//
// The piece that is not obvious (notes 44b): what the keyboard carries is a
// COLUMN, not just a selected activity. A common activity belongs to every
// Track of its Day at once, so after ↓ lands on one there is nothing in the
// selection left to say which Track the walk came from — and the next ↓
// must continue on that one. Hence `BoardCursor`: ←/→ move it, ↑/↓ never do.
//
// Pure and DOM-free, like the rest of `board/`: boxes in, a step out.

import { compareId } from '../model/order.ts'
import { footprintOf } from './hit.ts'
import type { Footprint } from './hit.ts'
import type { BoardLayout } from './layout.ts'

/** Which column the keyboard is in: one Track, on one Day. Distinct from
 *  what is selected, and the reason ↓ through a meal doesn't lose its
 *  place. A click sets it to the column clicked IN, which is also what
 *  makes a common activity selectable from each Track it covers. */
export interface BoardCursor {
  dayId: string
  trackId: string
}

/** The four bare arrows, as the board reads them. */
export type WalkDirection = 'up' | 'down' | 'left' | 'right'

/** Where a walk leaves the reader: the activity now selected, and the
 *  column the keyboard is in — unchanged by ↑/↓, moved by ←/→. */
export interface WalkStep {
  activityId: string
  cursor: BoardCursor
}

/** Which column `cursor` names, or -1 when the board no longer shows it —
 *  a Track hidden since, a Day removed. Nothing to walk, rather than a
 *  guess at where the reader meant to be. */
const columnOf = (layout: BoardLayout, cursor: BoardCursor): number =>
  layout.columns.findIndex((c) => c.dayId === cursor.dayId && c.trackId === cursor.trackId)

/** One stop on a column's path: an activity's box or an annotation, with the
 *  geometry the walk reads off either. */
type Stop = Footprint & { id: string; annotation: boolean; text: string }

/**
 * What one column reads from top to bottom: the boxes on its Track AND the
 * bands of its Day, and the annotations on either, in time order. A band
 * covers every column its Day shows, so it is on the path of each of them
 * (notes 44) — a meal would otherwise be unreachable by keyboard, since it
 * sits on no Track. A whole-Day annotation is read the same way.
 *
 * Ordered by start, then an activity before an annotation, then by duration,
 * then by identifier: two activities may legitimately share a start time
 * (parallel options), and the walk has to be the same walk every time it is
 * made.
 */
function inColumn(layout: BoardLayout, column: number): Stop[] {
  const stops: Stop[] = [
    ...layout.boxes.map((box): Stop => ({ ...box, id: box.activityId, annotation: false, text: box.label })),
    ...layout.annotations.map((note): Stop => ({ ...footprintOf(layout, note.annotationId)!, id: note.annotationId, annotation: true, text: note.text })),
  ]
  return stops
    .filter((stop) => stop.column <= column && column < stop.column + stop.span)
    .sort((a, b) => a.offset - b.offset || Number(a.annotation) - Number(b.annotation) || a.height - b.height || (a.text < b.text ? -1 : a.text > b.text ? 1 : 0) || compareId(a, b))
}

/**
 * What one column reads from top to bottom, as activity identifiers: the
 * same path `walkBoard` steps along for ↑ and ↓, bands included, in the same
 * order. Empty when the board no longer shows that column.
 *
 * Published because two features need the path read WHOLE rather than one
 * step at a time: a delete has to know which activity sits above the one it
 * is about to remove (notes 99), and a range selected by shift is this path
 * between two ends (notes 13, 107). A second walk written beside this one
 * would be a second answer to "what is below this activity", free to
 * disagree with the arrows about where a band belongs.
 */
export function columnPath(layout: BoardLayout, cursor: BoardCursor): readonly string[] {
  const at = columnOf(layout, cursor)
  return at < 0 ? [] : inColumn(layout, at).map((stop) => stop.id)
}

/**
 * Every activity and annotation of the board in READING order — Day by Day,
 * Track by Track, then time, the whole board — each once, with the column it
 * is first read in (a common activity is read in the first column it covers).
 * What Ctrl+Enter chains along, and what decides which of a colleague's
 * selected boxes carries their bubble (sync, ticket 08).
 */
export function readingOrder(layout: BoardLayout): { id: string; cursor: BoardCursor }[] {
  const order: { id: string; cursor: BoardCursor }[] = []
  const seen = new Set<string>()
  for (const column of layout.columns) {
    const cursor = { dayId: column.dayId, trackId: column.trackId }
    for (const id of columnPath(layout, cursor)) {
      if (!seen.has(id)) { seen.add(id); order.push({ id, cursor }) }
    }
  }
  return order
}

/** How far `box` is, in minutes, from the moment `minutes`: 0 when it
 *  covers it — an overlap wins over anything merely close (notes 43).
 *
 *  Half-open, like every other interval in the model: an activity that ENDS
 *  at 15:30 does not occupy 15:30, so `>=`. With `>` it was read as covering
 *  that moment, which is how ← and → came to walk diagonally backwards
 *  through the afternoon — see `nearer` below. */
const distanceTo = (box: Footprint, minutes: number): number =>
  minutes < box.offset ? box.offset - minutes
    : minutes >= box.offset + box.height ? minutes - (box.offset + box.height)
      : 0

/**
 * Which of two boxes ← or → should land on, from a walk starting at
 * `minutes`. Nearest span first, and among boxes equally near the one that
 * STARTS nearest.
 *
 * That second key is not a refinement, it is the rule. Ties at distance zero
 * are the common case, not the exception: every activity that merely touches
 * the moment the walk started is zero minutes away from it, and so is every
 * activity that covers it, however long. Decision 43 said ties went to the
 * earlier activity, and by the letter of it → from a 15:30 goûter landed on
 * a rodéo that had run 13:30–15:30, and the next → on something earlier
 * still: the selection crept backwards across the board, diagonally, which
 * is what Julien saw at the keyboard. The arrows are meant to reach "the
 * activity at a similar time on the next Track", so among equals it is
 * closeness of start that decides, and the earlier activity wins only when
 * it is genuinely no further away.
 */
const nearer = (box: Footprint, best: Footprint, minutes: number): boolean => {
  const gap = distanceTo(box, minutes) - distanceTo(best, minutes)
  if (gap !== 0) return gap < 0
  return Math.abs(box.offset - minutes) < Math.abs(best.offset - minutes)
}

/**
 * Where one arrow press lands, or null when there is nothing that way and
 * the selection must stay where it is.
 *
 * ↑/↓ step through the cursor's column in time order, bands included,
 * leaving the cursor alone. ←/→ take the next column that has anything in
 * it — skipping the empty ones, and crossing into the next Day, so a leader
 * can walk from Monday to Thursday — and select the box nearest in time to
 * where the walk started, ties going to whichever starts closest to it.
 */
export function walkBoard(layout: BoardLayout, from: WalkStep, direction: WalkDirection): WalkStep | null {
  const at = columnOf(layout, from.cursor)
  const here = footprintOf(layout, from.activityId)
  // nothing drawn for what is selected (a Track hidden under it, a document
  // replaced): no path, rather than a walk from an imagined place
  if (at < 0 || here === undefined) return null

  if (direction === 'up' || direction === 'down') {
    const peers = inColumn(layout, at)
    const i = peers.findIndex((stop) => stop.id === from.activityId)
    // selected, but not on this column's path: the cursor is the authority
    // on where the walk happens, and it says nowhere
    if (i < 0) return null
    const next = peers[i + (direction === 'down' ? 1 : -1)]
    return next === undefined ? null : { activityId: next.id, cursor: from.cursor }
  }

  const step = direction === 'right' ? 1 : -1
  for (let i = at + step; i >= 0 && i < layout.columns.length; i += step) {
    const boxes = inColumn(layout, i)
    if (boxes.length === 0) continue
    const column = layout.columns[i]
    // `nearer` is strict, and `boxes` is in time order, so a box that is
    // no nearer by either key leaves the earlier one in place: the walk is
    // the same walk every time it is made
    const nearest = boxes.reduce((best, box) => (nearer(box, best, here.offset) ? box : best))
    return { activityId: nearest.id, cursor: { dayId: column.dayId, trackId: column.trackId } }
  }
  return null
}

