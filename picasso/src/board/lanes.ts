// SPDX-License-Identifier: MIT
// Overlapping activities sharing one column (spec:
// .scratch/picasso-board-render/, ticket 03). Overlaps are legal — they are
// how a planning records parallel or optional activities — so this is the
// ordinary path, not an error case.

/** A time span in minutes; `end` is exclusive, so touching spans don't
 *  overlap. */
export interface Span {
  start: number
  end: number
}

/** Touching is not overlapping: `end` is exclusive. */
export const overlaps = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end

export interface Lane {
  /** Which lane, from 0 at the left. */
  lane: number
  /** How many lanes its group of overlapping activities needs. */
  lanes: number
}

/**
 * Lanes for the spans of ONE column, in the order given.
 *
 * Greedy, by start time — the longer first on a tie, so the activity that
 * runs on stays at the left, then list order — each taking the leftmost
 * lane free by its start. The lane COUNT is per group of activities
 * chained by overlaps, not per column: a column splits only as far as it
 * must, and only where it must, so one overlap at 16:00 doesn't halve the
 * whole day (DECISIONS.md 2026-09-26).
 */
export function assignLanes(spans: readonly Span[]): Lane[] {
  const order = spans.map((_, i) => i)
    .sort((a, b) => spans[a].start - spans[b].start || spans[b].end - spans[a].end || a - b)
  const result: Lane[] = spans.map(() => ({ lane: 0, lanes: 1 }))

  let group: number[] = []
  let laneEnds: number[] = []
  let groupEnd = -Infinity
  const close = () => {
    for (const i of group) result[i].lanes = laneEnds.length
    group = []
    laneEnds = []
    groupEnd = -Infinity
  }
  for (const i of order) {
    const { start, end } = spans[i]
    if (start >= groupEnd) close()
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = end
    result[i].lane = lane
    group.push(i)
    groupEnd = Math.max(groupEnd, end)
  }
  close()
  return result
}
