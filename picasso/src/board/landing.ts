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
//    at the first;
//  · a column is a column of the BOARD, so a Track its Day hides is not one
//    — nothing can be dropped where it would then be invisible (notes 27).
//
// The keyboard move uses it today; the drag will use it tomorrow, with a
// start that came from a pointer instead of from a key. That is the whole
// point of it being here and not inside either of them.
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

/** A start kept inside the grid's hours, `duration` intact. An activity
 *  longer than the whole grid keeps its length and sits at the top: it was
 *  already reported out of bounds, and shortening it would be an edit
 *  nobody asked for. */
function clampStart(doc: PlanningDoc, minutes: number, duration: number): number {
  const { top, bottom } = boundsOf(doc)
  return Math.min(Math.max(minutes, top), Math.max(top, bottom - duration))
}

/**
 * Where activity `activityId` lands when a gesture asks for `want` — a new
 * start, a new column, or a new Day. Null when the document has no such
 * activity.
 *
 * `column` is a `BoardColumn.index` and is clamped to the board's own range,
 * which is what makes the board's edges walls; being a column of the layout,
 * it can never name a hidden Track. It also names a Day, so it wins over
 * `dayId` — one of them is the pointer's answer and the other the keyboard's
 * for a common activity, and no caller has both.
 *
 * It does NOT snap: `stepFrom` and `snapToStep` above are two different
 * right answers (a key steps, a pointer rounds) and the caller has already
 * chosen. It does clamp, because there is only one right answer to that and
 * it must not depend on who is asking.
 */
export function landActivity(
  doc: PlanningDoc,
  layout: BoardLayout,
  activityId: string,
  want: { startMinutes?: number; column?: number; dayId?: string },
): Landing | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (activity === undefined) return null
  const duration = minutesOf(activity.end) - minutesOf(activity.start)

  let dayId = activity.dayId
  let trackId = activity.trackId ?? null
  if (want.column !== undefined && layout.columns.length > 0) {
    const column = layout.columns[Math.min(Math.max(want.column, 0), layout.columns.length - 1)]
    dayId = column.dayId
    trackId = column.trackId
  } else if (want.dayId !== undefined) {
    dayId = want.dayId
  }

  const start = clampStart(doc, want.startMinutes ?? minutesOf(activity.start), duration)
  return { dayId, trackId, start: timeOf(start), end: timeOf(start + duration) }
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
 *    with the ones already there. This one snaps where `landActivity`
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
 *    the wall, exactly as it does in `clampStart` above.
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
