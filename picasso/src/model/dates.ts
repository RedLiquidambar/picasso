// SPDX-License-Identifier: MIT
// Calendar arithmetic on "YYYY-MM-DD" strings — the one place the model
// touches Date, and only in UTC, so a Day's date never depends on the
// timezone of whoever opens the file.

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** The date as a UTC timestamp, or null unless it is a day on the calendar:
 *  "2026-02-30" is well-shaped and still refused. */
function parse(date: string): number | null {
  const match = CALENDAR_DATE.exec(date)
  if (!match) return null
  const [y, m, d] = match.slice(1).map(Number)
  const at = Date.UTC(y, m - 1, d)
  const back = new Date(at)
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? at : null
}

/** True for a real "YYYY-MM-DD" day — the one test for a date, shared by
 *  the mutations and the validator so they can't disagree. */
export function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && parse(value) !== null
}

/** `date` plus `days` days, across month and year ends. */
export function addDays(date: string, days: number): string {
  const at = parse(date)
  if (at === null) throw new Error(`picasso model: ${JSON.stringify(date)} is not a "YYYY-MM-DD" date`)
  return new Date(at + days * 86_400_000).toISOString().slice(0, 10)
}

/** A calendar date's parts, the weekday counted from Monday (0) to Sunday
 *  (6) the way a picasso's week runs. */
export interface CalendarParts {
  year: number
  /** 1–12. */
  month: number
  day: number
  weekday: number
}

/** `date` taken apart, for whoever displays it. */
export function calendarParts(date: string): CalendarParts {
  const at = parse(date)
  if (at === null) throw new Error(`picasso model: ${JSON.stringify(date)} is not a "YYYY-MM-DD" date`)
  const d = new Date(at)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: (d.getUTCDay() + 6) % 7 }
}
