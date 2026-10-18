// SPDX-License-Identifier: MIT
// Where an activity lands — the arithmetic every gesture that moves one
// shares, written once so that two of them can never disagree about where
// the grid ends.
//
// Three rules, and all three are the grid's rather than any gesture's:
//
//  · a landing time is on the planning's OWN step (`grid.slotMinutes`),
//    never on wherever a hand or a key left it;
//  · the grid's hours are a wall, not a trap (notes 23): what would pass the
//    last hour stops at the last hour WITH ITS DURATION INTACT, and the same
//    at the first — except for a single EDGE, which has no duration to keep:
//    it stops at the hour and leaves the other edge alone (notes 95);
//  · a column is a column of the BOARD, so a Track its Day hides is not one
//    — nothing can be dropped where it would then be invisible (notes 27).
//
// The keyboard move and the drag both use it, one with a start that came from
// a key and the other from a pointer. That is the whole point of it being
// here and not inside either of them.
//
// Pure and DOM-free. Minutes are always minutes FROM MIDNIGHT, the same
// space `minutesOf` speaks, so a caller never has to remember an origin.

import { minutesOf, timeOf } from './clock.ts'
import type { BoardLayout } from './layout.ts'
import type { PlanningDoc, TimeOfDay } from '../model.ts'

/** A placement an activity could be given: what `moveActivity` takes, and
 *  what a drag preview shows the reader before it commits. */
export interface Landing {
  dayId: string
  /** null = a common activity, across the whole Day. */
  trackId: string | null
  start: TimeOfDay
  end: TimeOfDay
}

/** The planning's step. The validator only checks that `slotMinutes` is a
 *  number, so a hand-edited 0 or a negative one falls back to the hour —
 *  the same fallback `layoutBoard` draws its gridlines with, or the keyboard
 *  would step by something the board never drew. */
const stepOf = (doc: PlanningDoc): number =>
  Number.isFinite(doc.grid.slotMinutes) && doc.grid.slotMinutes > 0 ? doc.grid.slotMinutes : 60

/** The grid's first and last minute. An inverted axis is an empty one, as
 *  it is for the layout: `end` never precedes `start`. */
function boundsOf(doc: PlanningDoc): { top: number; bottom: number } {
  const top = minutesOf(doc.grid.startTime)
  return { top, bottom: Math.max(top, minutesOf(doc.grid.endTime)) }
}

/**
 * One step `direction` from `minutes`, measured from the grid's first line.
 *
 * Exactly one step for a time already on the grid — and ONTO the grid for
 * one that is not: a hand-written 09:07 steps down to 09:15, not to 09:22,
 * so a planning edited in a text editor straightens itself out as it is
 * worked on rather than carrying its stray minutes forever.
 */
export function stepFrom(doc: PlanningDoc, minutes: number, direction: 1 | -1): number {
  const { top } = boundsOf(doc)
  const step = stepOf(doc)
  const from = (minutes - top) / step
  const to = direction > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1
  return top + to * step
}

/** `minutes` on the nearest step of the grid — what a pointer's free
 *  position becomes when it is time to say where it landed. */
export function snapToStep(doc: PlanningDoc, minutes: number): number {
  const { top } = boundsOf(doc)
  const step = stepOf(doc)
  return top + Math.round((minutes - top) / step) * step
}

/** One activity's landing, named: what `landGroup` answers per member. */
export interface GroupLanding {
  activityId: string
  landing: Landing
}

/**
 * Where a BLOCK of activities lands when a gesture asks for `want`: every
 * member moves by the same time and, on a Track, by the same number of
 * columns, so the block keeps its shape (notes 24).
 *
 * It clamps AS A WHOLE. If any member would pass the grid's last hour, or the
 * board's last column, the whole block stops there; clamping members one at a
 * time would silently deform it, and a deformation nobody asked for is the
 * worst edit this slice could make. A block taller than the whole grid keeps
 * its shape and sits at the top, as a single activity does.
 *
 *  · `minutes` is a DELTA — already snapped, or already stepped: a key steps
 *    where a pointer rounds, and which is the caller's choice. It is
 *    measured from the block's own members, so an off-grid MINUTE keeps
 *    its place relative to its neighbours. (The grid's hours still clamp
 *    every move, sideways ones included: a member a hand-edited file left
 *    outside them is brought back inside, with its block.)
 *  · `columns` is a number of BOARD columns, which is what makes a hidden
 *    Track unlandable (notes 27) and the board's edges walls;
 *  · `dayOf` is what a common activity does sideways: it covers every Track
 *    of its Day, so it steps from Day to Day and not from column to column
 *    (notes 72). Left out, or null for a Day, it stays where it is.
 *
 * A member the board draws no box for — its Track hidden on its Day — cannot
 * have been selected, and keeps its Day and Track; it still moves in time.
 * An id the document does not know is not a member. Nothing here snaps.
 */
export function landGroup(
  doc: PlanningDoc,
  layout: BoardLayout,
  ids: readonly string[],
  want: { minutes?: number; columns?: number; dayOf?: (dayId: string) => string | null },
): GroupLanding[] {
  const members = ids.flatMap((id) => {
    const activity = doc.activities.find((a) => a.id === id)
    return activity === undefined ? [] : [activity]
  })
  if (members.length === 0) return []

  const { top, bottom } = boundsOf(doc)
  const lowest = Math.min(...members.map((a) => minutesOf(a.start)))
  const highest = Math.max(...members.map((a) => minutesOf(a.end)))
  const floor = top - lowest
  const delta = Math.min(Math.max(want.minutes ?? 0, floor), Math.max(floor, bottom - highest))

  const columnOf = (id: string, trackId: string | undefined) =>
    trackId === undefined ? undefined : layout.boxes.find((b) => b.activityId === id)?.column
  const own = members.flatMap((a) => columnOf(a.id, a.trackId) ?? [])
  const across = own.length === 0
    ? 0
    : Math.min(Math.max(want.columns ?? 0, -Math.min(...own)), layout.columns.length - 1 - Math.max(...own))

  return members.map((a) => {
    const start = timeOf(minutesOf(a.start) + delta)
    const end = timeOf(minutesOf(a.end) + delta)
    const from = columnOf(a.id, a.trackId)
    if (a.trackId === undefined) {
      return { activityId: a.id, landing: { dayId: want.dayOf?.(a.dayId) ?? a.dayId, trackId: null, start, end } }
    }
    const column = from === undefined ? undefined : layout.columns[from + across]
    return {
      activityId: a.id,
      landing: column === undefined
        ? { dayId: a.dayId, trackId: a.trackId, start, end }
        : { dayId: column.dayId, trackId: column.trackId, start, end },
    }
  })
}

/**
 * Where ONE EDGE of `activityId` lands when a gesture asks for `minutes`:
 * the other edge stays exactly where it is, and the moving one stops one
 * slot short of it (notes 95). Null when the document has no such activity.
 *
 * So a resize never flips. Dragging the end up past the start clamps at one
 * slot instead of swapping the two, because a gesture that turned inside out
 * under the hand would make `E`+↑ mean "shorten" until it suddenly meant
 * "lengthen upward", and nothing on screen says which of the two it is about
 * to be.
 *
 * The grid's hours are a wall here as everywhere, but the clamp is VISIBLE
 * rather than duration-preserving: where a move slides a whole activity back
 * inside the grid with its length intact, a resize stops the edge it was
 * given at the last hour and leaves the other where it was. The floor wins
 * over the wall, so an activity already reaching past the grid's last hour —
 * a hand-edited file, which the board reports rather than refuses — keeps a
 * slot to be seen by.
 *
 * It does NOT snap, for the same reason `landGroup` does not: a key steps
 * and a pointer rounds, and whichever is asking has already chosen.
 */
export function landEdge(
  doc: PlanningDoc,
  activityId: string,
  edge: 'start' | 'end',
  minutes: number,
): Landing | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (activity === undefined) return null
  const slot = stepOf(doc)
  const { top, bottom } = boundsOf(doc)
  const where = { dayId: activity.dayId, trackId: activity.trackId ?? null }
  if (edge === 'end') {
    // one slot below the start, and never past the grid's last line unless
    // that line is itself above the floor
    const floor = minutesOf(activity.start) + slot
    const end = Math.min(Math.max(minutes, floor), Math.max(floor, bottom))
    return { ...where, start: activity.start, end: timeOf(end) }
  }
  // one slot above the end, and never before the grid's first line unless
  // that line is itself below the ceiling
  const ceiling = minutesOf(activity.end) - slot
  const start = Math.max(Math.min(minutes, ceiling), Math.min(ceiling, top))
  return { ...where, start: timeOf(start), end: activity.end }
}

/**
 * `activityId` across its whole Day: the same hours, no Track. Null when the
 * document has no such activity.
 *
 * There is no state between a Track and the whole Day — an activity has one
 * or it has none — so there is nothing to clamp and nothing to choose
 * (notes 28).
 */
export function landWholeDay(doc: PlanningDoc, activityId: string): Landing | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (activity === undefined) return null
  return { dayId: activity.dayId, trackId: null, start: activity.start, end: activity.end }
}

/**
 * `activityId` back onto ONE Track of its Day, the hours untouched. Null when
 * the document has no such activity, or its Day shows no Track at all: there
 * is nowhere to put it.
 *
 * The Day is fixed by the activity; only the Track is being chosen, and the
 * choice is a column of the BOARD, so a Track its Day hides is never a
 * target (notes 27). `column` is the pointer's answer — a `BoardColumn.index`,
 * clamped to the Day's own columns, which is what makes a release outside the
 * Day land on its nearest Track. `trackId` is the keyboard's: that Track when
 * the Day shows it, and the Day's first otherwise (notes 97). `column` wins,
 * as it does for `landGroup`.
 */
export function landOnTrack(
  doc: PlanningDoc,
  layout: BoardLayout,
  activityId: string,
  want: { column?: number; trackId?: string | null },
): Landing | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (activity === undefined) return null
  const columns = layout.columns.filter((c) => c.dayId === activity.dayId)
  const first = columns[0]
  if (first === undefined) return null
  const last = columns[columns.length - 1]
  const chosen = want.column !== undefined
    ? layout.columns[Math.min(Math.max(want.column, first.index), last.index)]
    : columns.find((c) => c.trackId === want.trackId) ?? first
  return { dayId: activity.dayId, trackId: chosen.trackId, start: activity.start, end: activity.end }
}

/**
 * The span between two free minute values: a create-drag's press and
 * wherever the hand has got to (notes 91).
 *
 * Four rules, in this order, and the order is the whole of it:
 *
 *  · **ordered**, so that pulling upward and pulling downward give the same
 *    activity — a hand starts at whichever end of the span it likes (notes
 *    29);
 *  · **on the planning's own step**, both ends, so a new activity lines up
 *    with the ones already there. This one snaps where `landGroup`
 *    deliberately does not, and for a reason that does not apply there:
 *    both of these points are free positions a pointer left, never a step
 *    from a time something already has, so there is no second right answer
 *    for a caller to choose between;
 *  · **one slot at least**, applied after the fact rather than by refusing a
 *    short drag: at a coarse zoom a small hand movement must not become a
 *    three-minute activity (notes 19);
 *  · **the grid's end SHORTENS it** rather than refusing it or carrying it
 *    back up — the end of the day is a wall, not a trap (notes 23). Where
 *    the wall leaves less than one slot the start comes up to meet it, so
 *    the span is one slot against the wall; the minimum duration wins over
 *    the wall, exactly as it does when `landGroup` clamps a block.
 *
 * `N` uses it too, with its two points one hour apart, which is what keeps
 * the pointer and the key from ever disagreeing about where the grid ends.
 */
export function landBetween(doc: PlanningDoc, from: number, to: number): { start: TimeOfDay; end: TimeOfDay } {
  const step = stepOf(doc)
  const { top, bottom } = boundsOf(doc)
  const first = snapToStep(doc, Math.min(from, to))
  const last = snapToStep(doc, Math.max(from, to))
  const start = Math.min(Math.max(first, top), Math.max(top, bottom - step))
  const end = Math.max(Math.min(last, bottom), start + step)
  return { start: timeOf(start), end: timeOf(end) }
}
