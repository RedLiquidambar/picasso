// SPDX-License-Identifier: MIT
// The header band above the grid, as rows of cells with the columns each
// spans (spec: .scratch/picasso-board-render/, ticket 05).
//
// THE ROW RULE: a row needed by any Day is drawn for every Day, empty
// where that Day has nothing — that is what keeps the band one height
// across the board, so the grid below lines up. The one omission is the
// timeline-name row of a planning with a single Track.

import { calendarParts, dateOfDay, resolveView } from '../model.ts'
import type { DateFormat, PlanningDoc } from '../model.ts'
import type { BoardColumn, BoardDay } from './layout.ts'
import type { Lookup } from './lookup.ts'

/** The words a date is spelled with — the READER's language, handed in by
 *  the surface, since the layout knows no locale. The format itself is the
 *  document's (`view.dateFormat`), the same for everyone. */
export interface DateNames {
  /** Monday first. */
  weekdays: readonly string[]
  /** January first. */
  months: readonly string[]
  /** The heading of an undated Day, from its position (1 → "Day 1"). */
  day: (n: number) => string
}

export const ENGLISH_NAMES: DateNames = {
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  day: (n) => `Day ${n}`,
}

/** What a cell of the band stands for, when it can be edited in place: a
 *  Day field's value on a Day, a Track field's on a Day AND a Track, or a
 *  Track's name (one Track, however many Days show it). A date cell has none:
 *  a Day's heading is derived from the start date and its position. */
export type CellTarget =
  | { kind: 'day'; fieldId: string; dayId: string }
  | { kind: 'track-field'; fieldId: string; dayId: string; trackId: string }
  | { kind: 'track'; trackId: string; column: number }
  /** A row's label, from the corner's menu: not a click away, since a click
   *  on a label is no gesture of its own. */
  | { kind: 'field-name'; fieldId: string }
  /** A planning field's value, typed in place in the À propos bloc — the one
   *  place it is edited (notes 310). */
  | { kind: 'planning'; fieldId: string }

export interface HeaderCell {
  firstColumn: number
  span: number
  text: string
  /** Absent on a cell that is not editable. */
  edit?: CellTarget
}

export interface HeaderRow {
  /** `date` and `track` are the band's own rows; `field` is a header
   *  field the leader added. */
  kind: 'date' | 'track' | 'field'
  /** What the row is, for its label beside the band: the field's name, or
   *  '' for the band's own rows, which need none. */
  label: string
  /** Which header field a `field` row is, for the corner's menu to act on. */
  fieldId?: string
  cells: HeaderCell[]
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * A Day's heading. An undated planning has no day or month numbers to
 * show, so a format that needs them falls back to the Day's number, and a
 * weekday counts from a Monday on Day 1 (DECISIONS.md 2026-09-26).
 */
function heading(format: DateFormat, date: string | null, ordinal: number, names: DateNames): string {
  if (format === 'day N') return names.day(ordinal)
  if (date === null) {
    return format === 'dd/mm/yyyy' ? names.day(ordinal) : names.weekdays[(ordinal - 1) % 7]
  }
  const { year, month, day, weekday } = calendarParts(date)
  switch (format) {
    case 'dd/mm/yyyy': return `${pad(day)}/${pad(month)}/${year}`
    case 'Monday dd mmmm': return `${names.weekdays[weekday]} ${pad(day)} ${names.months[month - 1]}`
    case 'Monday': return names.weekdays[weekday]
  }
}

export function headerRows(
  doc: PlanningDoc, days: BoardDay[], columns: BoardColumn[], find: Lookup, names: DateNames,
): HeaderRow[] {
  // a Day showing no Track has nowhere to put a cell
  const shown = days.filter((d) => d.columnCount > 0)
  const perDay = (text: (day: BoardDay) => string, edit?: (day: BoardDay) => CellTarget): HeaderCell[] =>
    shown.map((day) => ({
      firstColumn: day.firstColumn, span: day.columnCount, text: text(day),
      ...(edit === undefined ? {} : { edit: edit(day) }),
    }))
  const perColumn = (text: (column: BoardColumn) => string, edit?: (column: BoardColumn) => CellTarget): HeaderCell[] =>
    columns.map((column) => ({
      firstColumn: column.index, span: 1, text: text(column),
      ...(edit === undefined ? {} : { edit: edit(column) }),
    }))

  const { dateFormat } = resolveView(doc)
  const rows: HeaderRow[] = [
    { kind: 'date', label: '', cells: perDay((day) => heading(dateFormat, dateOfDay(doc, day.dayId), day.ordinal, names)) },
  ]
  // one Track has nothing to be told apart from, named or not; two or more
  // do, even unnamed. (A file with no Track at all is invalid.)
  if (doc.tracks.length > 1) {
    rows.push({ kind: 'track', label: '', cells: perColumn((column) => column.trackLabel, (column) => ({ kind: 'track', trackId: column.trackId, column: column.index })) })
  }
  for (const field of doc.dayFields) {
    rows.push({ kind: 'field', label: field.name, fieldId: field.id, cells: perDay(
      (day) => find.fieldText(field.type, own(field.content, day.dayId)),
      (day) => ({ kind: 'day', fieldId: field.id, dayId: day.dayId }),
    ) })
  }
  for (const field of doc.trackFields) {
    rows.push({
      kind: 'field',
      label: field.name,
      fieldId: field.id,
      cells: perColumn(
        (column) => find.fieldText(field.type, own(own(field.content, column.dayId) ?? {}, column.trackId)),
        (column) => ({ kind: 'track-field', fieldId: field.id, dayId: column.dayId, trackId: column.trackId }),
      ),
    })
  }
  return rows
}

/** `map[key]` only when it is the map's own entry: a Day id of
 *  "constructor" must not read a prototype's. */
function own<V>(map: Record<string, V>, key: string): V | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined
}
