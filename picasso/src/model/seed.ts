// SPDX-License-Identifier: MIT
// Starting this year's camp from last year's: « nouveau picasso » and
// « éditer une copie » are the same question — WHAT CARRIES OVER — so they
// are one pair of functions on plain data, with no dialog and no file in
// sight (.scratch/picasso-new-and-update/, notes 408–412).
//
// A leader starting next year's camp keeps the troop, the paper and the look,
// and starts with an empty board; a leader copying last year's camp keeps
// everything. Always carried: the paper, the print settings (the running
// header and footer among them) and the display settings — the grid's hours
// and resolution, the axis width, the row height, the date format, the
// background, and where every bloc sits on screen and on paper. Carried when
// asked: the Categories, the Responsibles, the Teams, the field definitions
// and the Tracks. Never carried: the Activities, the field values, the notes,
// the history and `collab`.
//
// Two rules here show nowhere on screen, so only the tests can hold them:
// an imported entity KEEPS ITS ID — the same Category is literally the same
// entity in both documents, which a future merge and a shared activity
// library will match on (notes 411) — and NO RESULT CARRIES `collab`, since
// two plannings in one collaboration room is a mess that would surface months
// later (notes 408).

import { isCalendarDate } from './dates.ts'
import { createPlanning } from './mutations.ts'
import { FORMAT_VERSION } from './types.ts'
import type { PlanningField } from './fields.ts'
import type { Category, Day, PlanningDoc, Track } from './types.ts'

/** What a leader ticked in the « nouveau picasso » dialog. Each part is left
 *  behind unless asked for: « nouveau » means new (notes 410). */
export interface CarryOver {
  /** Names, colours, prefixes and how each Category counts. */
  categories?: boolean
  /** The people and the teams of leaders — `responsibles`. */
  responsibles?: boolean
  /** The participant Teams. */
  teams?: boolean
  /** The Day, Track and planning field DEFINITIONS; never their values. */
  fields?: boolean
  /** The Tracks — names, widths, and what each Day hides. */
  tracks?: boolean
}

/** The shape of the planning asked for, and what to bring into it. */
export interface NewPlanning {
  title: string
  /** Absent, or null, = a planning whose Days have no dates: a new camp
   *  rarely has them settled and none is ever invented for it. */
  startDate?: string | null
  dayCount: number
  /** Absent = nothing but what is always carried. */
  keep?: CarryOver
}

/** What « éditer une copie » asks: last year's camp becomes this year's. */
export interface PlanningCopy {
  title: string
  /** As for a new planning: what was asked, never what the source held —
   *  the dialog arrives pre-filled with the old date, so clearing it is a
   *  decision and not an accident. */
  startDate?: string | null
  /** True empties the board — Activities and Annotations both, since an
   *  annotation left behind would comment a camp that is no longer there. */
  clearActivities?: boolean
}

/** A value of its own, sharing nothing with the planning it came from. The
 *  document is plain JSON by invariant (docs/PLATFORM.md §7), so a round
 *  trip through it is a deep copy — and it drops any key spelled `undefined`
 *  on the way, which keeps the new file clean. Never called on `undefined`. */
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** The top-level keys this build knows about. Anything else a file carries is
 *  copied over untouched: the format is additive, and a build never drops
 *  what it cannot read (docs/PLATFORM.md §3). The risk is named and accepted —
 *  a newer Picasso that keeps board content under a key of its own would see
 *  it carried into a « nouveau picasso » — because the other mistake loses a
 *  leader's data silently, and this one shows. */
const KNOWN_KEYS: ReadonlySet<string> = new Set([
  'docId', 'title', 'format', 'version', 'modified', 'grid', 'startDate', 'days', 'tracks', 'activities',
  'annotations', 'categories', 'library', 'responsibles', 'teams', 'dayFields', 'trackFields', 'planningFields',
  'theme', 'view', 'notes', 'collab',
])

/** Throws unless `startDate` is a real "YYYY-MM-DD" day — the same refusal
 *  `createPlanning` makes, said the same way. */
function checkStartDate(startDate: string): void {
  if (!isCalendarDate(startDate)) {
    throw new Error(`picasso model: start date ${JSON.stringify(startDate)} is not a "YYYY-MM-DD" date`)
  }
}

/** The format version the result claims: this build's, unless the source came
 *  from a NEWER Picasso, whose fields have just been carried over — labelling
 *  those version 3 would have the next build upgrade an already-upgraded
 *  document (docs/PLATFORM.md §3). */
function formatVersion(source: PlanningDoc): number {
  const held = source.version
  return Number.isInteger(held) && held > FORMAT_VERSION ? held : FORMAT_VERSION
}

/** `source`'s unknown keys written onto `next`, in place: the one place this
 *  module is not purely functional, and only over a document it just made. */
function carryUnknown(source: PlanningDoc, next: PlanningDoc): void {
  const held = source as unknown as Record<string, unknown>
  const out = next as unknown as Record<string, unknown>
  for (const key of Object.keys(held)) {
    if (!KNOWN_KEYS.has(key) && held[key] !== undefined) out[key] = clone(held[key])
  }
}

/** An imported Category, with no Day left to count from: the Days stay behind
 *  — a date is a position — so the count goes back to starting at the first
 *  Day rather than pointing at a Day that no longer exists. */
function importedCategory(category: Category): Category {
  const next = clone(category)
  if (next.numbering?.anchorDayId !== undefined) {
    const numbering = { ...next.numbering }
    delete numbering.anchorDayId
    next.numbering = numbering
  }
  return next
}

/** An imported planning field, holding no value. */
function withoutContent(field: PlanningField): PlanningField {
  const next = clone(field)
  delete next.content
  return next
}

/** A new Day hiding what the old Day in its place hid. The Days themselves
 *  never travel, so the hidden columns are matched BY POSITION: next year's
 *  camp of the same length keeps the Louveteaux column folded away on its
 *  rest day, and a shorter or longer one keeps what it has room for. */
function hidingAsBefore(day: Day, before: Day | undefined, tracks: Track[]): Day {
  const known = new Set(tracks.map((t) => t.id))
  const held = before?.hiddenTrackIds
  const hidden = Array.isArray(held) ? held.filter((id) => known.has(id)) : []
  return hidden.length === 0 ? day : { ...day, hiddenTrackIds: hidden }
}

/**
 * A planning of its own, built on `source`'s settings: a fresh identity, the
 * shape asked for (title, start date, `dayCount` fresh Days), everything the
 * carry-over table always brings, and whatever `keep` asked for. The board is
 * empty, no field holds a value, there are no notes and there is no `collab`.
 *
 * Pure: `source` is never touched. Refuses a day count or a start date a
 * planning cannot have, as `createPlanning` does.
 */
export function newPlanningFrom(source: PlanningDoc, options: NewPlanning): PlanningDoc {
  const { title, startDate, dayCount, keep = {} } = options
  // the blank start checks the shape asked for and mints the identity; this
  // is the slice that satisfies its « made from an old one » comment
  const blank = createPlanning(title, { dayCount, ...(startDate == null ? {} : { startDate }) })
  const next: PlanningDoc = { ...blank, version: formatVersion(source) }

  // always — « my picasso looks like my picasso »: the grid's hours and
  // resolution, the planning's own theme, and the whole view block, which is
  // where the paper, the print settings, the sizes, the date format and every
  // bloc's place on screen and on paper live
  if (source.grid != null) next.grid = clone(source.grid)
  if (source.theme != null) next.theme = clone(source.theme)
  if (source.view != null) next.view = clone(source.view)
  carryUnknown(source, next)

  // by flag, each part whole and with its ids
  if (keep.categories) next.categories = source.categories.map(importedCategory)
  if (keep.responsibles) next.responsibles = clone(source.responsibles)
  if (keep.teams) next.teams = clone(source.teams)
  if (keep.fields) {
    // the definition travels, the values stay: a new camp's Chef de jour is
    // not last year's, and a value is the one thing a new planning never has
    next.dayFields = source.dayFields.map((f) => ({ ...clone(f), content: {} }))
    next.trackFields = source.trackFields.map((f) => ({ ...clone(f), content: {} }))
    next.planningFields = source.planningFields.map(withoutContent)
  }
  // a planning always has somewhere to plan, so a source with no Track at all
  // (a hand-edited file) leaves the blank start's own single Track alone
  if (keep.tracks && source.tracks.length > 0) {
    next.tracks = clone(source.tracks)
    next.days = next.days.map((day, i) => hidingAsBefore(day, source.days[i], next.tracks))
  }
  return next
}

/**
 * The same planning with no collaboration keys.
 *
 * The rule of notes 408 — « aucune identité frappée n'hérite des clés » —
 * lives in this module because both functions below apply it. But one path
 * mints an identity WITHOUT coming through here: the armed copy of « modifier
 * une copie », whose `docId` is minted by the shell at the moment of its first
 * save. So the rule is exported, rather than written a second time there.
 *
 * Pure: `source` is never touched.
 */
export function withoutCollab(source: PlanningDoc): PlanningDoc {
  if (source.collab === undefined) return source
  const next = { ...source }
  delete next.collab
  return next
}

/**
 * The whole planning again under a new identity — Activities, Annotations,
 * field values, notes and all — with the title and start date asked for, no
 * `collab`, and the board emptied when `clearActivities` says so. What
 * « éditer une copie » writes, and what the guard's « c'est un nouveau
 * planning » branch re-identifies a file with.
 *
 * Pure: `source` is never touched, and the result shares no part of it.
 */
export function copyPlanningFrom(source: PlanningDoc, options: PlanningCopy): PlanningDoc {
  const { title, startDate, clearActivities = false } = options
  if (startDate != null) checkStartDate(startDate)
  const next = clone(source)
  next.docId = crypto.randomUUID()
  next.title = title
  next.version = formatVersion(source)
  // the copy is about to be written to a file of its own
  next.modified = new Date().toISOString()
  if (startDate == null) delete next.startDate
  else next.startDate = startDate
  delete next.collab
  if (clearActivities) {
    next.activities = []
    next.annotations = []
  }
  return next
}
