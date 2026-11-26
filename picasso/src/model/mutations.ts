// SPDX-License-Identifier: MIT
// Creating and editing a picasso/planning document: every edit takes a
// document and returns a new one, never touching its input.

import { addDays, isCalendarDate } from './dates.ts'
import type { Numbering } from './numbering.ts'
import { fieldsWithRefReplaced, fieldsWithoutDay, fieldsWithoutRef, fieldsWithoutTrack } from './fields.ts'
import { checkResponsible, checkTeam, checkTrack, findDay } from './refs.ts'
import { FORMAT_VERSION } from './types.ts'
import { WIDTH_RANGE, isWidth } from './view.ts'
import { isAnnotation, placedItem } from './placed.ts'
import type { Placed } from './placed.ts'
import type { Activity, Alignment, Annotation, Category, Day, PlanningDoc, Responsible, TimeOfDay, Track } from './types.ts'

/** Throws unless `startDate` is a real "YYYY-MM-DD" day. */
function checkStartDate(startDate: string): void {
  if (!isCalendarDate(startDate)) {
    throw new Error(`picasso model: start date ${JSON.stringify(startDate)} is not a "YYYY-MM-DD" date`)
  }
}

/**
 * Move the whole camp: every Day's date follows, and no Day changes — their
 * ids are what activities and fields point at, so they must survive. `null`
 * makes the planning generic. Pure, like every mutation here: the input
 * document is never touched — callers get a new value, which is what lets
 * undo/redo and the CRDT differ treat documents as snapshots.
 */
export function setStartDate(doc: PlanningDoc, startDate: string | null): PlanningDoc {
  if (startDate === null) {
    const next = { ...doc }
    delete next.startDate
    return next
  }
  checkStartDate(startDate)
  return { ...doc, startDate }
}

/** A Day's date — the start date plus its position — or null in a generic
 *  planning. Derived on every call, never stored, so it cannot disagree with
 *  where the Day sits. */
export function dateOfDay(doc: PlanningDoc, dayId: string): string | null {
  const index = doc.days.indexOf(findDay(doc, dayId))
  // `== null`, not `=== undefined`: validatePlanning accepts an optional
  // spelled null, so a loaded file may hold one
  return doc.startDate == null ? null : addDays(doc.startDate, index)
}

/** Insert a new Day at `position` (0 = before the first, days.length =
 *  after the last). The Days after it shift one day later by construction,
 *  since a date is a position. The caller reads the new id back at
 *  `position`, as with every `add*` here. */
export function insertDay(doc: PlanningDoc, position: number): PlanningDoc {
  if (!Number.isInteger(position) || position < 0 || position > doc.days.length) {
    throw new Error(`picasso model: no position ${position} among ${doc.days.length} Days`)
  }
  const days = [...doc.days]
  days.splice(position, 0, { id: crypto.randomUUID() })
  return { ...doc, days }
}

/** Add a Day at the beginning, and move `startDate` back a day with it, so
 *  every existing Day keeps its date — one mutation, so one undo entry. An
 *  undated planning gains the Day and no date. A Category anchored on the old
 *  first Day keeps counting from it: the new Day numbers as -1. The caller
 *  reads the new id at `days[0]`. */
export function insertDayAtStart(doc: PlanningDoc): PlanningDoc {
  const next = insertDay(doc, 0)
  return doc.startDate == null ? next : { ...next, startDate: addDays(doc.startDate, -1) }
}

/** Remove the first Day, and move `startDate` forward a day with it, so every
 *  Day that stays keeps its date — the mirror of `insertDayAtStart`, and one
 *  mutation for the same reason. An undated planning stays undated. The last
 *  Day is refused: a planning always has somewhere to plan. */
export function removeDayAtStart(doc: PlanningDoc): PlanningDoc {
  if (doc.days.length === 1) throw new Error('picasso model: the last Day cannot be removed')
  const next = removeDay(doc, doc.days[0].id)
  return doc.startDate == null ? next : { ...next, startDate: addDays(doc.startDate, 1) }
}

/** Remove a Day, and every activity on it — common or on a Track — since
 *  nothing could display them again. The Days after it move up a date, as
 *  a date is a position. Its values leave every header field, and a
 *  Category that counted from it counts from the first Day again.
 *  Cascading rather than refusing, like removeTrack; a UI that wants to
 *  warn counts the activities first. */
export function removeDay(doc: PlanningDoc, dayId: string): PlanningDoc {
  findDay(doc, dayId)
  return {
    ...doc,
    days: doc.days.filter((d) => d.id !== dayId),
    activities: doc.activities.filter((a) => a.dayId !== dayId),
    annotations: doc.annotations.filter((a) => a.dayId !== dayId),
    ...fieldsWithoutDay(doc, dayId),
    categories: doc.categories.map((c) => {
      if (c.numbering?.anchorDayId !== dayId) return c
      const numbering = { ...c.numbering }
      delete numbering.anchorDayId
      return { ...c, numbering }
    }),
  }
}

/** New document with ONE Day replaced. Throws on an unknown dayId. */
function withDay(doc: PlanningDoc, dayId: string, change: (day: Day) => Day): PlanningDoc {
  findDay(doc, dayId)
  return { ...doc, days: doc.days.map((d) => (d.id === dayId ? change(d) : d)) }
}

/** Throws unless `position` is a whole number from 0 to `last`. */
function checkTrackPosition(doc: PlanningDoc, position: number, last: number): void {
  if (!Number.isInteger(position) || position < 0 || position > last) {
    throw new Error(`picasso model: no position ${position} among ${doc.tracks.length} Tracks`)
  }
}

/** Add a Track to the camp, at `position` (0 = before the first) or after the
 *  last. It is visible on every Day at once — Days list only what they hide,
 *  so none of them needs touching. */
export function addTrack(doc: PlanningDoc, track: { label: string }, position: number = doc.tracks.length): PlanningDoc {
  checkTrackPosition(doc, position, doc.tracks.length)
  const tracks = [...doc.tracks]
  tracks.splice(position, 0, { id: crypto.randomUUID(), label: track.label })
  return { ...doc, tracks }
}

/** Move a Track so it sits at `position` among the camp's Tracks. Only the
 *  columns' order changes: activities hold a `trackId`, not an index. */
export function moveTrack(doc: PlanningDoc, trackId: string, position: number): PlanningDoc {
  checkTrack(doc, trackId)
  checkTrackPosition(doc, position, doc.tracks.length - 1)
  const tracks = [...doc.tracks]
  const [moved] = tracks.splice(tracks.findIndex((t) => t.id === trackId), 1)
  tracks.splice(position, 0, moved)
  return { ...doc, tracks }
}

/** The spans a row may have, in minutes — also the snap step (notes 228):
 *  ten, fifteen, twenty, thirty minutes or the hour, and no other. */
export const SLOT_CHOICES = [10, 15, 20, 30, 60] as const

/**
 * The span of one row, in minutes: the snap step and the line density at
 * once. NO activity is rewritten: one at 15:45 keeps 15:45 when the rows
 * become half-hours and is drawn at half a row; only its next move or resize
 * snaps to the new step. Pure; a span outside `SLOT_CHOICES` throws.
 */
export function setSlotMinutes(doc: PlanningDoc, minutes: number): PlanningDoc {
  if (!(SLOT_CHOICES as readonly number[]).includes(minutes)) {
    throw new Error(`picasso model: row span ${JSON.stringify(minutes)} is not one of ${SLOT_CHOICES.join(', ')} minutes`)
  }
  return { ...doc, grid: { ...doc.grid, slotMinutes: minutes } }
}

/** Minutes from midnight of an "HH:MM" the caller has already checked. */
const minutesOfTime = (time: TimeOfDay): number => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** The camp's hours a planning may have: at least an hour and at most a
 *  day, the end after the start. The day's cap is what forbids 01:00 → 02:00
 *  of the next day — a grid may not show the same clock hour twice. */
export const HOURS_SPAN = { min: 60, max: 24 * 60 } as const

const TIME_SHAPE = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/

/** How many activities would sit outside a grid running from `start` to
 *  `end` — what the hours control counts while a leader types, so the shell
 *  never reimplements the test. An activity ending exactly on the edge is
 *  inside. */
export function activitiesOutsideHours(doc: PlanningDoc, start: TimeOfDay, end: TimeOfDay): number {
  return doc.activities.filter((a) => a.start < start || a.end > end).length
}

/** Why a pair of hours cannot be the camp's. */
export type HoursProblem =
  | { kind: 'format' }
  | { kind: 'too-short' }
  | { kind: 'too-long' }
  /** `n` existing activities would fall outside the grid. */
  | { kind: 'outside'; n: number }

/** What is wrong with these hours for this planning, or null when nothing:
 *  the one test `setGridHours` refuses by and the hours control asks while a
 *  leader types, so the shell never reimplements it. */
export function hoursProblem(doc: PlanningDoc, startTime: TimeOfDay, endTime: TimeOfDay): HoursProblem | null {
  if (!TIME_SHAPE.test(startTime) || !TIME_SHAPE.test(endTime) || startTime === '24:00') return { kind: 'format' }
  const span = minutesOfTime(endTime) - minutesOfTime(startTime)
  if (span < HOURS_SPAN.min) return { kind: 'too-short' }
  if (span > HOURS_SPAN.max) return { kind: 'too-long' }
  const n = activitiesOutsideHours(doc, startTime, endTime)
  return n > 0 ? { kind: 'outside', n } : null
}

/**
 * The camp's hours: the first and last line of the grid, whatever the row
 * span (notes 315). Pure; throws on a span under an hour or over a day, on
 * a start that is not within its day, and — naming how many — when an
 * existing activity would fall outside the new range.
 */
export function setGridHours(doc: PlanningDoc, startTime: TimeOfDay, endTime: TimeOfDay): PlanningDoc {
  const problem = hoursProblem(doc, startTime, endTime)
  if (problem !== null) {
    switch (problem.kind) {
      case 'format':
        for (const time of [startTime, endTime]) {
          if (!TIME_SHAPE.test(time)) throw new Error(`picasso model: ${JSON.stringify(time)} is not an "HH:MM" time`)
        }
        throw new Error('picasso model: the grid cannot start at 24:00')
      case 'too-short': throw new Error(`picasso model: the hours ${startTime}–${endTime} span less than an hour`)
      case 'too-long': throw new Error(`picasso model: the hours ${startTime}–${endTime} span more than 24 hours`)
      case 'outside':
        throw new Error(`picasso model: the hours ${startTime}–${endTime} would leave ${problem.n} ${problem.n === 1 ? 'activity' : 'activities'} outside the grid`)
    }
  }
  return { ...doc, grid: { ...doc.grid, startTime, endTime } }
}

/** The planning's note, or none with null or an empty text — so clearing it
 *  gives back the document it was. */
export function setNotes(doc: PlanningDoc, notes: string | null): PlanningDoc {
  const { notes: _was, ...rest } = doc
  return notes === null || notes === '' ? rest : { ...rest, notes }
}

/** A Track's width in `ch`, on every Day at once, or back to the default
 *  with null. Pure; a width outside the range a column can have throws. */
export function setTrackWidth(doc: PlanningDoc, trackId: string, width: number | null): PlanningDoc {
  checkTrack(doc, trackId)
  if (width !== null && !isWidth(width)) {
    throw new Error(`picasso model: track width ${JSON.stringify(width)} is not a number from ${WIDTH_RANGE.min} to ${WIDTH_RANGE.max}`)
  }
  return {
    ...doc,
    tracks: doc.tracks.map((t) => {
      if (t.id !== trackId) return t
      const { width: _was, ...rest } = t
      return width === null ? rest : { ...rest, width }
    }),
  }
}

/** Rename a Track, on every Day at once. The id — the Track's identity —
 *  never changes with the label, and the label may be emptied. */
export function renameTrack(doc: PlanningDoc, trackId: string, label: string): PlanningDoc {
  checkTrack(doc, trackId)
  return { ...doc, tracks: doc.tracks.map((t) => (t.id === trackId ? { ...t, label } : t)) }
}

/**
 * Remove a Track from the camp, with everything that pointed at it: its
 * activities (nothing could ever display them again), its values in every
 * Track field, and every Day's note that it was hidden. Cascading rather
 * than refusing keeps the document valid by construction, as
 * removeResponsible does; a UI that wants to warn counts the activities
 * first. The last Track is refused: a planning always has somewhere to
 * place an activity.
 */
export function removeTrack(doc: PlanningDoc, trackId: string): PlanningDoc {
  checkTrack(doc, trackId)
  if (doc.tracks.length === 1) {
    throw new Error('picasso model: the last Track cannot be removed')
  }
  return {
    ...doc,
    tracks: doc.tracks.filter((t) => t.id !== trackId),
    days: doc.days.map((d) => withoutHidden(d, trackId)),
    activities: doc.activities.filter((a) => a.trackId !== trackId),
    annotations: doc.annotations.filter((a) => a.trackId !== trackId),
    ...fieldsWithoutTrack(doc, trackId),
  }
}

/** The Day with this hidden list — and with NO list once nothing is hidden,
 *  so a Day that hid and re-showed a Track is the Day it was before. */
function withHidden(day: Day, hiddenTrackIds: string[]): Day {
  const next = { ...day }
  if (hiddenTrackIds.length === 0) delete next.hiddenTrackIds
  else next.hiddenTrackIds = hiddenTrackIds
  return next
}

/** The Day no longer hiding `trackId` — the same object when it wasn't. */
function withoutHidden(day: Day, trackId: string): Day {
  const hidden = day.hiddenTrackIds ?? []
  return hidden.includes(trackId) ? withHidden(day, hidden.filter((id) => id !== trackId)) : day
}

/** Stop showing a Track on one Day. What sits on it stays in the document —
 *  hiding is reversible, and an activity on a hidden Track is still valid. */
export function hideTrack(doc: PlanningDoc, dayId: string, trackId: string): PlanningDoc {
  checkTrack(doc, trackId)
  return withDay(doc, dayId, (day) => {
    const hidden = day.hiddenTrackIds ?? []
    return hidden.includes(trackId) ? day : withHidden(day, [...hidden, trackId])
  })
}

/** Show a hidden Track on one Day again; its activities are as they were. */
export function showTrack(doc: PlanningDoc, dayId: string, trackId: string): PlanningDoc {
  checkTrack(doc, trackId)
  return withDay(doc, dayId, (day) => withoutHidden(day, trackId))
}

/** The Tracks a Day shows, in the camp's order. */
export function visibleTracks(doc: PlanningDoc, dayId: string): Track[] {
  const hidden = findDay(doc, dayId).hiddenTrackIds ?? []
  return doc.tracks.filter((t) => !hidden.includes(t.id))
}

/** Throws unless the placement refs resolve. Any Track of the camp will
 *  do, on any Day — including one that Day hides — and no Track at all
 *  makes a common activity. */
function checkPlacement(doc: PlanningDoc, dayId: string, trackId: string | null | undefined): void {
  findDay(doc, dayId)
  // `!= null`: a loaded file may spell "no Track" as null, which
  // validatePlanning accepts
  if (trackId != null) checkTrack(doc, trackId)
}

/** The span an Activity occupies on its Day. Zero-length and backwards are
 *  both refused: since an Activity never leaves its Day (DECISIONS.md
 *  2026-09-09), "20:00 → 11:00" is no longer an overnight raid, just a
 *  mis-entry — and a renderer given one would draw a rectangle of negative
 *  height. "HH:MM" strings compare correctly as text. */
function checkSpan(start: TimeOfDay, end: TimeOfDay): void {
  if (end <= start) {
    throw new Error(`picasso model: end ${end} is not after start ${start}`)
  }
}

/** Place a new Activity on a Track — or on none, which makes it a common
 *  activity concerning the whole Day (a meal, a wake-up), entered once
 *  instead of once per Track. Overlaps with existing activities on the same
 *  Track are legal (parallel/optional activities) — nothing here checks for
 *  them, by design. */
export function addActivity(
  doc: PlanningDoc,
  activity: {
    dayId: string; trackId?: string; start: TimeOfDay; end: TimeOfDay; label: string
    categoryId?: string
    responsibleIds?: readonly string[]
    teamIds?: readonly string[]
  },
): PlanningDoc {
  checkPlacement(doc, activity.dayId, activity.trackId)
  checkSpan(activity.start, activity.end)
  if (activity.categoryId !== undefined) checkCategory(doc, activity.categoryId)
  const responsibleIds = checkedList(activity.responsibleIds, (id) => checkResponsible(doc, id))
  const teamIds = checkedList(activity.teamIds, (id) => checkTeam(doc, id))
  // a common activity has NO trackId key, rather than one holding undefined
  const { trackId, responsibleIds: _r, teamIds: _t, ...rest } = activity
  const placed: Activity = {
    id: crypto.randomUUID(), ...rest,
    ...(trackId === undefined ? {} : { trackId }),
    ...(responsibleIds === undefined ? {} : { responsibleIds }),
    ...(teamIds === undefined ? {} : { teamIds }),
  }
  return { ...doc, activities: [...doc.activities, placed] }
}

/** Place a new Annotation: free text on a Track, or across the whole Day when
 *  it has none — anchored as an Activity is, and holding none of its
 *  references. */
export function addAnnotation(
  doc: PlanningDoc,
  annotation: { dayId: string; trackId?: string; start: TimeOfDay; end: TimeOfDay; text: string; align?: Alignment },
): PlanningDoc {
  checkPlacement(doc, annotation.dayId, annotation.trackId)
  checkSpan(annotation.start, annotation.end)
  const { trackId, align, ...rest } = annotation
  const placed: Annotation = {
    id: crypto.randomUUID(), ...rest,
    ...(trackId === undefined ? {} : { trackId }),
    ...(align === undefined ? {} : { align }),
  }
  return { ...doc, annotations: [...doc.annotations, placed] }
}

/** New document with every listed Annotation replaced, in one pass. Throws
 *  on any unknown id before changing anything. */
function withAnnotations(doc: PlanningDoc, ids: readonly string[], change: (a: Annotation) => Annotation): PlanningDoc {
  if (ids.length === 0) return doc
  const known = new Set(doc.annotations.map((a) => a.id))
  for (const id of ids) {
    if (!known.has(id)) throw new Error(`picasso model: no Annotation with id ${id}`)
  }
  const wanted = new Set(ids)
  return { ...doc, annotations: doc.annotations.map((a) => (wanted.has(a.id) ? change(a) : a)) }
}

/** Write `text`, `align` and `end` on every listed Annotation — only the
 *  ones given: the others are left as each has them. The end must stay after
 *  each start. */
export function setAnnotation(
  doc: PlanningDoc,
  ids: readonly string[],
  change: { text?: string; align?: Alignment; end?: TimeOfDay },
): PlanningDoc {
  return withAnnotations(doc, ids, (a) => {
    if (change.end !== undefined) checkSpan(a.start, change.end)
    return {
      ...a,
      ...(change.text === undefined ? {} : { text: change.text }),
      ...(change.align === undefined ? {} : { align: change.align }),
      ...(change.end === undefined ? {} : { end: change.end }),
    }
  })
}

/** The listed Annotations leave the planning; an id it does not know is
 *  ignored, as `removeActivity` ignores one. */
export function removeAnnotations(doc: PlanningDoc, ids: readonly string[]): PlanningDoc {
  const removed = new Set(ids)
  return { ...doc, annotations: doc.annotations.filter((a) => !removed.has(a.id)) }
}

/** Turn the listed Activities into Annotations, in place: same id, same
 *  place, the label as the text. The Category, Responsibles and Teams are
 *  dropped — an Annotation holds none. */
export function activitiesToAnnotations(doc: PlanningDoc, ids: readonly string[]): PlanningDoc {
  const wanted = new Set(ids)
  const moved = doc.activities.filter((a) => wanted.has(a.id))
  return {
    ...doc,
    activities: doc.activities.filter((a) => !wanted.has(a.id)),
    annotations: [...doc.annotations, ...moved.map((a): Annotation => ({
      id: a.id, dayId: a.dayId, ...(a.trackId === undefined ? {} : { trackId: a.trackId }),
      start: a.start, end: a.end, text: a.label,
    }))],
  }
}

/** The other way: the text becomes the name, with no Category, Responsible
 *  or Team. */
export function annotationsToActivities(doc: PlanningDoc, ids: readonly string[]): PlanningDoc {
  const wanted = new Set(ids)
  const moved = doc.annotations.filter((a) => wanted.has(a.id))
  return {
    ...doc,
    annotations: doc.annotations.filter((a) => !wanted.has(a.id)),
    activities: [...doc.activities, ...moved.map((a): Activity => ({
      id: a.id, dayId: a.dayId, ...(a.trackId === undefined ? {} : { trackId: a.trackId }),
      start: a.start, end: a.end, label: a.text,
    }))],
  }
}

function checkCategory(doc: PlanningDoc, categoryId: string): void {
  if (!doc.categories.some((c) => c.id === categoryId)) {
    throw new Error(`picasso model: no Category with id ${categoryId}`)
  }
}

/** Throws unless a numbering's starting Day, when it names one, is a Day
 *  of the planning. */
function checkNumbering(doc: PlanningDoc, numbering: Numbering): void {
  if (numbering.anchorDayId !== undefined) findDay(doc, numbering.anchorDayId)
}

/** Add a Category. Its id is caller-chosen, not minted — a readable slug
 *  ("repas") — but it is only identity: what an activity displays before
 *  its number is the separate, editable `prefix`. */
export function addCategory(doc: PlanningDoc, category: Category): PlanningDoc {
  if (doc.categories.some((c) => c.id === category.id)) {
    throw new Error(`picasso model: a Category with id ${category.id} already exists`)
  }
  if (category.numbering) checkNumbering(doc, category.numbering)
  return { ...doc, categories: [...doc.categories, { ...category }] }
}

/** Change a Category's name, colour, prefix and/or numbering; null clears
 *  the prefix or the numbering. The id never changes, so every activity
 *  stays in it — renaming the prefix is a display change, nothing more. */
export function updateCategory(
  doc: PlanningDoc,
  categoryId: string,
  to: { name?: string; color?: string; prefix?: string | null; numbering?: Numbering | null },
): PlanningDoc {
  checkCategory(doc, categoryId)
  if (to.numbering) checkNumbering(doc, to.numbering)
  return {
    ...doc,
    categories: doc.categories.map((c) => {
      if (c.id !== categoryId) return c
      const next = { ...c, name: to.name ?? c.name, color: to.color ?? c.color }
      if (to.prefix === null) delete next.prefix
      else if (to.prefix !== undefined) next.prefix = to.prefix
      if (to.numbering === null) delete next.numbering
      else if (to.numbering !== undefined) next.numbering = { ...to.numbering }
      return next
    }),
  }
}

/** The colours a Category is offered, in the order a new one takes them. No
 *  colour is ever refused — `inkOn` reads on any — these are only the ones
 *  worth offering (editors notes 348). */
export const CATEGORY_PALETTE = [
  '#d9534f', '#e8833a', '#f0c040', '#8cc152', '#37b26c', '#2fb8b0',
  '#4a9fe0', '#5b6fd6', '#8e5bd0', '#c95bb5', '#8b6b4a', '#7b8794',
] as const

/** The first palette colour no Category wears yet; once all are worn, the
 *  palette goes round again (notes 351). */
export function nextCategoryColor(doc: PlanningDoc): string {
  const worn = new Set(doc.categories.map((c) => c.color.toLowerCase()))
  return CATEGORY_PALETTE.find((c) => !worn.has(c)) ?? CATEGORY_PALETTE[doc.categories.length % CATEGORY_PALETTE.length]
}

/** Remove a Category. It cascades, as every remove here does (notes 332):
 *  each Activity of it loses its Category — its colour and its number with
 *  it — and every library entry naming it goes, its `categoryId` being
 *  required. A UI counts both with `categoryUsage` and `categoryLibraryCount`
 *  first. */
export function removeCategory(doc: PlanningDoc, categoryId: string): PlanningDoc {
  checkCategory(doc, categoryId)
  return {
    ...doc,
    categories: doc.categories.filter((c) => c.id !== categoryId),
    library: doc.library.filter((e) => e.categoryId !== categoryId),
    activities: doc.activities.map((a) => {
      if (a.categoryId !== categoryId) return a
      const next = { ...a }
      delete next.categoryId
      return next
    }),
  }
}

/** Move a Category to `position` in the legend's order. */
export function moveCategory(doc: PlanningDoc, categoryId: string, position: number): PlanningDoc {
  checkCategory(doc, categoryId)
  if (!Number.isInteger(position) || position < 0 || position > doc.categories.length - 1) {
    throw new Error(`picasso model: no position ${position} among ${doc.categories.length} Categories`)
  }
  const categories = [...doc.categories]
  const [moved] = categories.splice(categories.findIndex((c) => c.id === categoryId), 1)
  categories.splice(position, 0, moved)
  return { ...doc, categories }
}

/** The Categories in alphabetical order, in the document itself. */
export function sortCategories(doc: PlanningDoc): PlanningDoc {
  return { ...doc, categories: [...doc.categories].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })) }
}

/** How many Activities are of this Category. */
export function categoryUsage(doc: PlanningDoc, categoryId: string): number {
  return doc.activities.filter((a) => a.categoryId === categoryId).length
}

/** How many library entries name this Category. */
export function categoryLibraryCount(doc: PlanningDoc, categoryId: string): number {
  return doc.library.filter((e) => e.categoryId === categoryId).length
}

/** True when another Category already has exactly this name. */
export function categoryNameTaken(doc: PlanningDoc, name: string, except?: string): boolean {
  return doc.categories.some((c) => c.id !== except && c.name === name)
}

/** Set the label of every listed Activity. An empty label is legal (it is
 *  how a deliberately unnamed activity is made). One pass; an unknown id
 *  throws and nothing changes; an empty list returns the document as is. */
export function setActivityLabel(doc: PlanningDoc, activityIds: readonly string[], label: string): PlanningDoc {
  return withActivities(doc, activityIds, (a) => ({ ...a, label }))
}

/** Assign a Category to every listed Activity, or clear it with null. */
export function setActivityCategory(doc: PlanningDoc, activityIds: readonly string[], categoryId: string | null): PlanningDoc {
  if (categoryId !== null) checkCategory(doc, categoryId)
  return withActivities(doc, activityIds, (a) => {
    const next = { ...a }
    if (categoryId === null) delete next.categoryId
    else next.categoryId = categoryId
    return next
  })
}

/** New document with ONE Activity replaced. Throws on an unknown id. */
function withActivity(doc: PlanningDoc, activityId: string, change: (a: Activity) => Activity): PlanningDoc {
  if (!doc.activities.some((a) => a.id === activityId)) {
    throw new Error(`picasso model: no Activity with id ${activityId}`)
  }
  return {
    ...doc,
    activities: doc.activities.map((a) => (a.id === activityId ? change(a) : a)),
  }
}

/** The same for an item that has a place and nothing else to say about it: an
 *  Activity or an Annotation, whichever holds `id`. What a move, a resize or a
 *  copy changes is only that place, so one change serves both. */
function withPlaced(doc: PlanningDoc, id: string, change: <T extends Placed>(item: T) => T): PlanningDoc {
  if (doc.annotations.some((a) => a.id === id)) {
    return { ...doc, annotations: doc.annotations.map((a) => (a.id === id ? change(a) : a)) }
  }
  return withActivity(doc, id, change)
}

/** New document with every listed Activity replaced, in one pass. Throws on
 *  any unknown id before changing anything; an empty list is the same
 *  document. */
function withActivities(doc: PlanningDoc, activityIds: readonly string[], change: (a: Activity) => Activity): PlanningDoc {
  if (activityIds.length === 0) return doc
  const known = new Set(doc.activities.map((a) => a.id))
  for (const id of activityIds) {
    if (!known.has(id)) throw new Error(`picasso model: no Activity with id ${id}`)
  }
  const wanted = new Set(activityIds)
  return { ...doc, activities: doc.activities.map((a) => (wanted.has(a.id) ? change(a) : a)) }
}

/**
 * Move an Activity: any subset of time, Track and Day. The id never
 * changes — a moved activity is the same activity, which is what keeps
 * undo, references and future merges coherent. The RESULTING placement is
 * validated as a whole. Changing Day alone keeps the Track: Tracks belong
 * to the camp, so a patrol's timeline survives rescheduling. `trackId: null`
 * moves the activity onto the common band — undefined, as everywhere here,
 * leaves the Track as it was.
 */
export function moveActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { dayId?: string; trackId?: string | null; start?: TimeOfDay; end?: TimeOfDay },
): PlanningDoc {
  return withPlaced(doc, activityId, (a) => {
    const next = {
      ...a,
      dayId: to.dayId ?? a.dayId,
      start: to.start ?? a.start,
      end: to.end ?? a.end,
    }
    if (to.trackId === null) delete next.trackId
    else if (to.trackId !== undefined) next.trackId = to.trackId
    checkPlacement(doc, next.dayId, next.trackId)
    checkSpan(next.start, next.end)
    return next
  })
}

/**
 * Copy an Activity to a new place: everything it carries — label, Category,
 * Responsible, Team, and whatever it may carry later — under a FRESH id, so
 * the copy is a new activity and never an alias of the original. It is
 * appended, like every `add*` here, so the caller reads the new id back from
 * the tail. The resulting placement is validated as a whole, exactly as for
 * a move.
 */
export function copyActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { dayId: string; trackId: string | null; start: TimeOfDay; end: TimeOfDay },
): PlanningDoc {
  const source = placedItem(doc, activityId)
  if (!source) throw new Error(`picasso model: no Activity with id ${activityId}`)
  checkPlacement(doc, to.dayId, to.trackId ?? undefined)
  checkSpan(to.start, to.end)
  const copy = { ...source, id: crypto.randomUUID(), dayId: to.dayId, start: to.start, end: to.end }
  if (to.trackId === null) delete copy.trackId
  else copy.trackId = to.trackId
  // an annotation's copy is an annotation: it goes where its original lives
  return isAnnotation(copy)
    ? { ...doc, annotations: [...doc.annotations, copy] }
    : { ...doc, activities: [...doc.activities, copy] }
}

/** Resize an Activity: new start and/or end, everything else untouched.
 *  The edge-drag counterpart to moveActivity. */
export function resizeActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { start?: TimeOfDay; end?: TimeOfDay },
): PlanningDoc {
  return withPlaced(doc, activityId, (a) => {
    const next = { ...a, start: to.start ?? a.start, end: to.end ?? a.end }
    checkSpan(next.start, next.end)
    return next
  })
}

/**
 * Remove Activities — a singular name over a plural argument, this repo's
 * convention for an operation that applies to several objects (notes 86).
 * One pass, because the alternative is a loop in the caller building a list
 * for a loop in here, for a removal that one `filter` already says.
 *
 * There is no referential work to do: nothing in the document holds an
 * activity's id — not the view block, not the Library, not a header field —
 * so this is a splice, and the planning it returns is valid wherever the one
 * it was given was. An id the document does not have is not an error either:
 * what a caller deletes is a selection, which is one more thing that can
 * disagree with the document, and refusing the whole list over one stale id
 * would lose the activities the leader did mean to delete.
 */
export function removeActivity(doc: PlanningDoc, activityIds: readonly string[]): PlanningDoc {
  const removed = new Set(activityIds)
  return {
    ...doc,
    activities: doc.activities.filter((a) => !removed.has(a.id)),
    annotations: doc.annotations.filter((a) => !removed.has(a.id)),
  }
}

/** Add a reusable preset to the document's embedded Library. */
export function addLibraryEntry(
  doc: PlanningDoc,
  entry: { label: string; categoryId: string; defaultDurationMinutes: number },
): PlanningDoc {
  checkCategory(doc, entry.categoryId)
  return { ...doc, library: [...doc.library, { id: crypto.randomUUID(), ...entry }] }
}

/** `start` plus a duration. Refuses a result past 24:00 — a TimeOfDay
 *  cannot say "25:00", and an Activity never leaves its Day anyway: what
 *  continues tomorrow is a second Activity, entered on tomorrow. The
 *  caller (a drop near the end of the grid) shortens or repositions. */
function addMinutes(start: TimeOfDay, minutes: number): TimeOfDay {
  const [h, m] = start.split(':').map(Number)
  const total = h * 60 + m + minutes
  if (total > 24 * 60) {
    throw new Error(`picasso model: ${start} + ${minutes}min runs past 24:00`)
  }
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Drop a Library preset onto the grid: a new, ordinary Activity carrying
 * the entry's label and Category, ending defaultDurationMinutes after
 * `start`. Ordinary is the point — once created it keeps NO tie to the
 * entry, so editing one never touches the other.
 */
export function addActivityFromLibrary(
  doc: PlanningDoc,
  entryId: string,
  placement: { dayId: string; trackId?: string; start: TimeOfDay },
): PlanningDoc {
  const entry = doc.library.find((e) => e.id === entryId)
  if (!entry) throw new Error(`picasso model: no LibraryEntry with id ${entryId}`)
  return addActivity(doc, {
    ...placement,
    end: addMinutes(placement.start, entry.defaultDurationMinutes),
    label: entry.label,
    categoryId: entry.categoryId,
  })
}

/** The Responsibles as the editor and the printed list show them: the people,
 *  then the teams of leaders, each in the document's own order. */
export function responsiblesInOrder(doc: PlanningDoc): Responsible[] {
  return [...doc.responsibles.filter((r) => r.isTeam !== true), ...doc.responsibles.filter((r) => r.isTeam === true)]
}

/**
 * Add a person to the document's curated Responsibles list. Like every
 * `add*` here the entry is APPENDED, so the caller reads the new id back
 * from the tail — that's what makes the on-the-fly flow (add someone while
 * assigning them) a two-line composition rather than a special API.
 */
export function addResponsible(
  doc: PlanningDoc,
  person: { abbrev: string; name: string; role?: string; members?: string[]; isTeam?: boolean },
): PlanningDoc {
  checkMembers(doc, null, person.members ?? [])
  const { members, isTeam, ...rest } = person
  // listing members makes a team; the flag alone makes an empty one
  const added = withMembers({ id: crypto.randomUUID(), ...rest, ...(isTeam === true || (members?.length ?? 0) > 0 ? { isTeam: true } : {}) }, members ?? [])
  return { ...doc, responsibles: [...doc.responsibles, added] }
}

/** Throws unless every member is on the list, once, and isn't `teamId`
 *  itself (null for an entry not yet added). */
function checkMembers(doc: PlanningDoc, teamId: string | null, members: string[]): void {
  members.forEach((memberId, i) => {
    if (memberId === teamId) throw new Error('picasso model: a Responsible cannot be a member of itself')
    if (members.indexOf(memberId) !== i) throw new Error(`picasso model: member ${memberId} is listed twice`)
    checkResponsible(doc, memberId)
  })
}

/** The Responsible with this member list — and with NO list once it is
 *  empty, so the JSON stays clean; the entry stays a team, `isTeam` deciding
 *  that and not the list (editors notes 334). */
function withMembers(responsible: Responsible, members: string[]): Responsible {
  const next = { ...responsible }
  if (members.length === 0) delete next.members
  else next.members = members
  return next
}

/**
 * Say who a team of leaders is made of — replacing the whole list, which is
 * what a membership picker hands back. A non-empty list makes the entry a
 * team; an empty one leaves it as it was. Every member must be on the list, once, and an entry is
 * never its own member.
 */
export function setResponsibleMembers(doc: PlanningDoc, responsibleId: string, members: string[]): PlanningDoc {
  checkResponsible(doc, responsibleId)
  checkMembers(doc, responsibleId, members)
  return {
    ...doc,
    responsibles: doc.responsibles.map((r) => (r.id === responsibleId
      ? withMembers(members.length > 0 ? { ...r, isTeam: true } : r, [...members]) : r)),
  }
}

/**
 * Remove a person from the curated list, and unassign them from every
 * Activity that referenced them, every team of leaders that listed them
 * and every header field value naming them — the reference goes away, it
 * isn't left holding an id nothing answers to. Cascading rather than
 * refusing is what keeps the document valid by construction (a dangling
 * `responsibleId` is precisely what validatePlanning exists to catch); a
 * UI that wants to warn first can count the referencing activities before
 * calling.
 * Throws on an unknown responsibleId.
 */
export function removeResponsible(doc: PlanningDoc, responsibleId: string): PlanningDoc {
  checkResponsible(doc, responsibleId)
  return {
    ...doc,
    ...fieldsWithoutRef(doc, 'responsible', responsibleId),
    responsibles: doc.responsibles
      .filter((r) => r.id !== responsibleId)
      .map((r) => (r.members?.includes(responsibleId)
        ? withMembers(r, r.members.filter((id) => id !== responsibleId))
        : r)),
    activities: doc.activities.map((a) => withIds(a, 'responsibleIds', a.responsibleIds?.filter((id) => id !== responsibleId))),
  }
}

/** Correct a person's abbreviation, name and/or role in place; `role: null`
 *  clears the role. The id — what every Activity holds — never changes,
 *  which is the whole point: one edit here is the rename, everywhere.
 *  Throws on an unknown responsibleId. */
export function renameResponsible(
  doc: PlanningDoc,
  responsibleId: string,
  to: { abbrev?: string; name?: string; role?: string | null },
): PlanningDoc {
  checkResponsible(doc, responsibleId)
  return {
    ...doc,
    responsibles: doc.responsibles.map((r) => {
      if (r.id !== responsibleId) return r
      const next = { ...r, abbrev: to.abbrev ?? r.abbrev, name: to.name ?? r.name }
      if (to.role === null) delete next.role
      else if (to.role !== undefined) next.role = to.role
      return next
    }),
  }
}

/** Add `memberId` to the team `teamId` — nothing when it is already there.
 *  Throws on an entry that is no team, itself, or an unknown id. */
export function addResponsibleMember(doc: PlanningDoc, teamId: string, memberId: string): PlanningDoc {
  checkResponsible(doc, teamId)
  checkResponsible(doc, memberId)
  const team = doc.responsibles.find((r) => r.id === teamId)!
  if (team.isTeam !== true) throw new Error('picasso model: only a team of leaders has members')
  const held = team.members ?? []
  return held.includes(memberId) ? doc : setResponsibleMembers(doc, teamId, [...held, memberId])
}

/** How many Activities hold this Responsible directly — a team counts its
 *  own, a member its own, never the sum (editors notes 330). */
export function responsibleUsage(doc: PlanningDoc, responsibleId: string): number {
  return doc.activities.filter((a) => a.responsibleIds?.includes(responsibleId)).length
}

/** Move a Responsible to `position` among the entries of its own kind —
 *  people with people, teams with teams — the document keeping both in one
 *  list. */
export function moveResponsible(doc: PlanningDoc, responsibleId: string, position: number): PlanningDoc {
  checkResponsible(doc, responsibleId)
  const moved = doc.responsibles.find((r) => r.id === responsibleId)!
  const sameKind = (r: Responsible) => (r.isTeam === true) === (moved.isTeam === true)
  const peers = doc.responsibles.filter((r) => sameKind(r) && r.id !== responsibleId)
  if (!Number.isInteger(position) || position < 0 || position > peers.length) {
    throw new Error(`picasso model: no position ${position} among ${peers.length + 1} entries`)
  }
  const without = doc.responsibles.filter((r) => r.id !== responsibleId)
  if (peers.length === 0) return doc
  const before = peers[position]
  const at = before === undefined ? without.indexOf(peers[peers.length - 1]) + 1 : without.indexOf(before)
  return { ...doc, responsibles: [...without.slice(0, at), moved, ...without.slice(at)] }
}

/** People and teams each in alphabetical order, by name — or abbreviation
 *  when there is none — in the document itself; the two kinds keep their
 *  places relative to one another. */
export function sortResponsibles(doc: PlanningDoc): PlanningDoc {
  const label = (r: Responsible) => (r.name === '' ? r.abbrev : r.name)
  const sorted = (team: boolean) => doc.responsibles.filter((r) => (r.isTeam === true) === team)
    .sort((a, b) => label(a).localeCompare(label(b), 'fr', { sensitivity: 'base' }))
  const queues = [sorted(false), sorted(true)]
  return { ...doc, responsibles: doc.responsibles.map((r) => queues[r.isTeam === true ? 1 : 0].shift()!) }
}

/** True when another Responsible already has exactly this name (and a name). */
export function responsibleNameTaken(doc: PlanningDoc, name: string, except?: string): boolean {
  return name !== '' && doc.responsibles.some((r) => r.id !== except && r.name === name)
}

/** Merge `loserId` into `winnerId`: every Activity, team and header cell
 *  holding the loser holds the winner instead, once; an empty abbreviation,
 *  name or role of the winner is filled from the loser, and the members of a
 *  team join the winner's; the loser goes. Throws across the person/team
 *  divide and on an entry into itself. */
export function mergeResponsible(doc: PlanningDoc, loserId: string, winnerId: string): PlanningDoc {
  checkResponsible(doc, loserId)
  checkResponsible(doc, winnerId)
  if (loserId === winnerId) throw new Error('picasso model: a Responsible cannot be merged into itself')
  const loser = doc.responsibles.find((r) => r.id === loserId)!
  const winner = doc.responsibles.find((r) => r.id === winnerId)!
  if ((loser.isTeam === true) !== (winner.isTeam === true)) {
    throw new Error('picasso model: a person and a team of leaders cannot be merged')
  }
  const once = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) === i)
  const swapped = (ids: readonly string[] | undefined) => ids === undefined ? undefined : once(ids.map((id) => (id === loserId ? winnerId : id)))
  const filled: Responsible = {
    ...winner,
    abbrev: winner.abbrev === '' ? loser.abbrev : winner.abbrev,
    name: winner.name === '' ? loser.name : winner.name,
    ...(winner.role === undefined && loser.role !== undefined ? { role: loser.role } : {}),
  }
  return {
    ...doc,
    ...fieldsWithRefReplaced(doc, 'responsible', loserId, winnerId),
    responsibles: doc.responsibles.filter((r) => r.id !== loserId).map((r) => {
      const base = r.id === winnerId ? filled : r
      const members = r.id === winnerId ? [...(winner.members ?? []), ...(loser.members ?? [])] : r.members
      const next = swapped(members)?.filter((id) => id !== r.id)
      return next === undefined ? base : withMembers(base, next)
    }),
    activities: doc.activities.map((a) => (a.responsibleIds?.includes(loserId) ? withIds(a, 'responsibleIds', swapped(a.responsibleIds)) : a)),
  }
}

/** Make `responsibleIds` the Responsibles of every listed Activity, in that
 *  order; an empty list clears them. The Activity keeps only the ids: the
 *  person's initial and name are never copied onto it, so a rename shows
 *  through everywhere at once. Throws on an unknown or repeated id. */
export function setActivityResponsible(
  doc: PlanningDoc,
  activityIds: readonly string[],
  responsibleIds: readonly string[],
): PlanningDoc {
  const ids = checkedList(responsibleIds, (id) => checkResponsible(doc, id))
  return withActivities(doc, activityIds, (a) => withIds(a, 'responsibleIds', ids))
}

/** Add `responsibleId` to every listed Activity lacking it (at the end of
 *  its list), or remove it from every one holding it — whichever the caller
 *  asks of it with `on`. An unknown Activity id is ignored; an unknown
 *  Responsible throws. */
export function toggleActivityResponsible(
  doc: PlanningDoc,
  activityIds: readonly string[],
  responsibleId: string,
  on: boolean,
): PlanningDoc {
  checkResponsible(doc, responsibleId)
  return withActivities(doc, activityIds, (a) => withIds(a, 'responsibleIds', toggled(a.responsibleIds, responsibleId, on)))
}

/** Add a participant Team. Appended, so the caller reads the new id back
 *  from the tail, as with every `add*` here. */
export function addTeam(doc: PlanningDoc, team: { name: string }): PlanningDoc {
  return { ...doc, teams: [...doc.teams, { id: crypto.randomUUID(), name: team.name }] }
}

/** Rename a Team in place; activities hold its id, so they follow. */
export function renameTeam(doc: PlanningDoc, teamId: string, name: string): PlanningDoc {
  checkTeam(doc, teamId)
  return { ...doc, teams: doc.teams.map((t) => (t.id === teamId ? { ...t, name } : t)) }
}

/** Remove a Team, and unassign it from every Activity it was handed and
 *  every header field naming it — cascading rather than refusing, as
 *  removeResponsible does. */
export function removeTeam(doc: PlanningDoc, teamId: string): PlanningDoc {
  checkTeam(doc, teamId)
  return {
    ...doc,
    ...fieldsWithoutRef(doc, 'team', teamId),
    teams: doc.teams.filter((t) => t.id !== teamId),
    activities: doc.activities.map((a) => withIds(a, 'teamIds', a.teamIds?.filter((id) => id !== teamId))),
  }
}

/** Move a Team to `position` in the camp's list — the order the bloc prints. */
export function moveTeam(doc: PlanningDoc, teamId: string, position: number): PlanningDoc {
  checkTeam(doc, teamId)
  if (!Number.isInteger(position) || position < 0 || position > doc.teams.length - 1) {
    throw new Error(`picasso model: no position ${position} among ${doc.teams.length} Teams`)
  }
  const teams = [...doc.teams]
  const [moved] = teams.splice(teams.findIndex((t) => t.id === teamId), 1)
  teams.splice(position, 0, moved)
  return { ...doc, teams }
}

/** The Teams in alphabetical order, as a reader of French sorts them. The
 *  document itself is reordered: what prints is what was sorted. */
export function sortTeams(doc: PlanningDoc): PlanningDoc {
  const teams = [...doc.teams].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
  return { ...doc, teams }
}

/** How many Activities hold this Team. Direct references only. */
export function teamUsage(doc: PlanningDoc, teamId: string): number {
  return doc.activities.filter((a) => a.teamIds?.includes(teamId)).length
}

/** True when another Team already has exactly this name. */
export function teamNameTaken(doc: PlanningDoc, name: string, except?: string): boolean {
  return doc.teams.some((t) => t.id !== except && t.name === name)
}

/** Merge the Team `loserId` into `winnerId`: every Activity and header cell
 *  holding the loser holds the winner instead (once, where it held both), an
 *  empty name of the winner is filled from the loser, and the loser goes. */
export function mergeTeam(doc: PlanningDoc, loserId: string, winnerId: string): PlanningDoc {
  checkTeam(doc, loserId)
  checkTeam(doc, winnerId)
  if (loserId === winnerId) throw new Error('picasso model: a Team cannot be merged into itself')
  const loser = doc.teams.find((t) => t.id === loserId)!
  return {
    ...doc,
    ...fieldsWithRefReplaced(doc, 'team', loserId, winnerId),
    teams: doc.teams
      .filter((t) => t.id !== loserId)
      .map((t) => (t.id === winnerId && t.name === '' ? { ...t, name: loser.name } : t)),
    activities: doc.activities.map((a) => {
      if (a.teamIds === undefined || !a.teamIds.includes(loserId)) return a
      const swapped = a.teamIds.map((id) => (id === loserId ? winnerId : id))
      return withIds(a, 'teamIds', swapped.filter((id, i) => swapped.indexOf(id) === i))
    }),
  }
}

/** Make `teamIds` the Teams of every listed Activity, in that order; an
 *  empty list clears them. Throws on an unknown or repeated id. */
export function setActivityTeam(doc: PlanningDoc, activityIds: readonly string[], teamIds: readonly string[]): PlanningDoc {
  const ids = checkedList(teamIds, (id) => checkTeam(doc, id))
  return withActivities(doc, activityIds, (a) => withIds(a, 'teamIds', ids))
}

/** Add `teamId` to, or remove it from, every listed Activity, as
 *  toggleActivityResponsible does. */
export function toggleActivityTeam(
  doc: PlanningDoc,
  activityIds: readonly string[],
  teamId: string,
  on: boolean,
): PlanningDoc {
  checkTeam(doc, teamId)
  return withActivities(doc, activityIds, (a) => withIds(a, 'teamIds', toggled(a.teamIds, teamId, on)))
}

/** `ids` as a list an Activity may hold — a copy, or undefined for none, since
 *  absent and not empty is how an Activity says it has nobody. Throws on an id
 *  `check` refuses, or on one listed twice. */
function checkedList(ids: readonly string[] | undefined, check: (id: string) => void): string[] | undefined {
  if (ids === undefined || ids.length === 0) return undefined
  ids.forEach((id, i) => {
    check(id)
    if (ids.indexOf(id) !== i) throw new Error(`picasso model: id ${id} is listed twice`)
  })
  return [...ids]
}

/** `ids` with `id` in or out; unchanged when it already is. */
function toggled(ids: readonly string[] | undefined, id: string, on: boolean): string[] {
  const held = ids ?? []
  if (held.includes(id) === on) return [...held]
  return on ? [...held, id] : held.filter((x) => x !== id)
}

/** `a` with one of its id lists replaced; an empty or undefined one removes
 *  the key rather than leaving it empty. */
function withIds(a: Activity, key: 'responsibleIds' | 'teamIds', ids: readonly string[] | undefined): Activity {
  if (ids === undefined && a[key] === undefined) return a
  const next = { ...a }
  if (ids === undefined || ids.length === 0) delete next[key]
  else next[key] = [...ids]
  return next
}

/**
 * Stamp the document as modified. Taken as an argument rather than read from
 * the clock, so this stays pure like everything else here and a test can say
 * WHEN. Called on save — the timestamp records when the file was written,
 * which is not the same as when an edit was made, and only the save knows
 * that it happened.
 */
export function touchModified(doc: PlanningDoc, at: string): PlanningDoc {
  return { ...doc, modified: at }
}

/** A new planning: fresh identity, current format version, the default
 *  time axis from docs/format.md (07:00–23:00, 15-minute snap), `dayCount`
 *  Days and one unnamed Track — and nothing else seeded. A new planning is
 *  mostly made from an old one (a later slice); this is the blank start. */
export function createPlanning(title: string, options: { dayCount: number; startDate?: string }): PlanningDoc {
  const { dayCount, startDate } = options
  if (!Number.isInteger(dayCount) || dayCount < 0) {
    throw new Error(`picasso model: day count ${dayCount} is not a whole number ≥ 0`)
  }
  if (startDate !== undefined) checkStartDate(startDate)
  return {
    docId: crypto.randomUUID(),
    title,
    format: 'picasso/planning',
    version: FORMAT_VERSION,
    modified: new Date().toISOString(),
    grid: { startTime: '07:00', endTime: '23:00', slotMinutes: 15 },
    ...(startDate === undefined ? {} : { startDate }),
    days: Array.from({ length: dayCount }, () => ({ id: crypto.randomUUID() })),
    tracks: [{ id: crypto.randomUUID(), label: '' }],
    activities: [],
    annotations: [],
    categories: [],
    library: [],
    responsibles: [],
    teams: [],
    dayFields: [],
    trackFields: [],
    planningFields: [],
  }
}
