// SPDX-License-Identifier: MIT
// The Board's geometry as plain data — the one seam every surface shares.
//
// What the editor, phone mode and the print path have in common is the
// ARITHMETIC (which columns there are, where the gridlines fall, later where
// each activity sits), not the DOM: each wants different markup. So this
// answers every geometric question in MINUTES and COLUMN INDICES, never in
// pixels, and each surface multiplies by its own scale (spec:
// .scratch/picasso-board-render/; docs/adr/0001).
//
// Compiled under the DOM-free project, so its purity is the compiler's to
// enforce, and tested in node (tests/board.test.ts).

import { visibleTracks } from '../model.ts'
import type { PlanningDoc, TimeOfDay } from '../model.ts'

/** What the reader's surface decides, as opposed to what the document owns
 *  (which is read from the document's own `view`). Only show mode exists. */
export interface ViewOptions {
  mode: 'show'
}

/** One column of the grid: one Track, on one Day. */
export interface BoardColumn {
  /** Position across the whole board, from 0. */
  index: number
  dayId: string
  /** The Day's position in the planning, from 1. */
  dayOrdinal: number
  trackId: string
  trackLabel: string
  /** The first column of its Day: where the Day's edge is drawn. */
  dayStart: boolean
}

/** One Day's group of adjacent columns. */
export interface BoardDay {
  dayId: string
  /** The Day's position in the planning, from 1. */
  ordinal: number
  /** Index of its first column — where it WOULD start when it has none. */
  firstColumn: number
  /** How many Tracks it shows; 0 when it hides every one. */
  columnCount: number
}

/** One horizontal line of the time axis, at the start of a step. */
export interface Gridline {
  /** Minutes from the top of the grid. */
  offset: number
  time: TimeOfDay
  /** On the hour: drawn heavier and labelled. */
  hour: boolean
}

export interface BoardLayout {
  startTime: TimeOfDay
  endTime: TimeOfDay
  /** The grid's height, in minutes. */
  spanMinutes: number
  days: BoardDay[]
  columns: BoardColumn[]
  gridlines: Gridline[]
}

const minutesOf = (time: TimeOfDay): number => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

const timeOf = (minutes: number): TimeOfDay => {
  const pad = (n: number) => String(n).padStart(2, '0')
  const whole = Math.floor(minutes)
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}

/**
 * The gridlines from `start` (inclusive) to `end` (exclusive), one per step.
 * The validator only checks that `slotMinutes` is a number, so a hand-edited
 * 0 or negative step falls back to one line an hour rather than looping
 * forever — a board with coarser lines beats a frozen tab.
 */
function gridlines(start: number, end: number, slotMinutes: number): Gridline[] {
  const step = Number.isFinite(slotMinutes) && slotMinutes > 0 ? slotMinutes : 60
  const lines: Gridline[] = []
  for (let at = start; at < end; at += step) {
    lines.push({ offset: at - start, time: timeOf(at), hour: at % 60 === 0 })
  }
  return lines
}

/**
 * The Board's geometry for `doc`: every Day side by side in the planning's
 * order, each showing its visible Tracks in the camp's order, over one time
 * axis shared by all of them. Pure: reads the document, never changes it.
 */
export function layoutBoard(doc: PlanningDoc, _options: ViewOptions): BoardLayout {
  const days: BoardDay[] = []
  const columns: BoardColumn[] = []
  doc.days.forEach((day, i) => {
    const ordinal = i + 1
    const tracks = visibleTracks(doc, day.id)
    days.push({ dayId: day.id, ordinal, firstColumn: columns.length, columnCount: tracks.length })
    tracks.forEach((track, t) => {
      columns.push({
        index: columns.length, dayId: day.id, dayOrdinal: ordinal,
        trackId: track.id, trackLabel: track.label, dayStart: t === 0,
      })
    })
  })

  const start = minutesOf(doc.grid.startTime)
  // nothing orders the bounds: an inverted axis is an empty one, not a
  // negative height
  const end = Math.max(start, minutesOf(doc.grid.endTime))
  return {
    startTime: doc.grid.startTime,
    endTime: doc.grid.endTime,
    spanMinutes: end - start,
    days,
    columns,
    gridlines: gridlines(start, end, doc.grid.slotMinutes),
  }
}
