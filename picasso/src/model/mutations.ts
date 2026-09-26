// SPDX-License-Identifier: MIT
// Creating and editing a picasso/planning document: every edit takes a
// document and returns a new one, never touching its input. Also here, for
// now, the one value computed from a document (computeActivityPrefix) —
// numbering grows its own module when its strategies arrive.

import type { Activity, Category, Day, PlanningDoc, TimeOfDay } from './types.ts'

/**
 * Add a Day at the end of the grid. Pure, like every mutation here: the
 * input document is never touched — callers get a new value, which is what
 * lets undo/redo and the CRDT differ treat documents as snapshots.
 */
export function addDay(doc: PlanningDoc, day: { date: string; label: string }): PlanningDoc {
  return {
    ...doc,
    grid: {
      ...doc.grid,
      days: [...doc.grid.days, { id: crypto.randomUUID(), date: day.date, label: day.label, tracks: [] }],
    },
  }
}

/** New document with ONE Day replaced. Throws on an unknown dayId — a
 *  silent no-op would hand back a document the caller believes changed. */
function withDay(doc: PlanningDoc, dayId: string, change: (day: Day) => Day): PlanningDoc {
  if (!doc.grid.days.some((d) => d.id === dayId)) {
    throw new Error(`picasso model: no Day with id ${dayId}`)
  }
  return {
    ...doc,
    grid: { ...doc.grid, days: doc.grid.days.map((d) => (d.id === dayId ? change(d) : d)) },
  }
}

/** Add a Track to one Day. Tracks are per-Day: no other Day is affected. */
export function addTrack(doc: PlanningDoc, dayId: string, track: { label: string }): PlanningDoc {
  return withDay(doc, dayId, (day) => ({
    ...day,
    tracks: [...day.tracks, { id: crypto.randomUUID(), label: track.label }],
  }))
}

/** Rename a Track within its Day. The id — the Track's identity — never
 *  changes with the label. Throws on an unknown dayId or trackId. */
export function renameTrack(doc: PlanningDoc, dayId: string, trackId: string, label: string): PlanningDoc {
  return withDay(doc, dayId, (day) => {
    if (!day.tracks.some((t) => t.id === trackId)) {
      throw new Error(`picasso model: no Track with id ${trackId} on Day ${dayId}`)
    }
    return { ...day, tracks: day.tracks.map((t) => (t.id === trackId ? { ...t, label } : t)) }
  })
}

/** Remove a Track from its Day. Throws on an unknown dayId or trackId. */
export function removeTrack(doc: PlanningDoc, dayId: string, trackId: string): PlanningDoc {
  return withDay(doc, dayId, (day) => {
    if (!day.tracks.some((t) => t.id === trackId)) {
      throw new Error(`picasso model: no Track with id ${trackId} on Day ${dayId}`)
    }
    return { ...day, tracks: day.tracks.filter((t) => t.id !== trackId) }
  })
}

/** The Day, after checking the placement refs: the Day exists and the
 *  Track is one of ITS tracks (a Track id from another Day is refused —
 *  tracks are per-Day). Shared by every activity placement. */
function checkPlacement(doc: PlanningDoc, dayId: string, trackId: string): void {
  const day = doc.grid.days.find((d) => d.id === dayId)
  if (!day) throw new Error(`picasso model: no Day with id ${dayId}`)
  if (!day.tracks.some((t) => t.id === trackId)) {
    throw new Error(`picasso model: no Track with id ${trackId} on Day ${dayId}`)
  }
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

/** Place a new Activity on a Track. Overlaps with existing activities on
 *  the same Track are legal (parallel/optional activities) — nothing here
 *  checks for them, by design. */
export function addActivity(
  doc: PlanningDoc,
  activity: {
    dayId: string; trackId: string; start: TimeOfDay; end: TimeOfDay; label: string
    categoryId?: string
    responsibleId?: string
  },
): PlanningDoc {
  checkPlacement(doc, activity.dayId, activity.trackId)
  checkSpan(activity.start, activity.end)
  if (activity.categoryId !== undefined) checkCategory(doc, activity.categoryId)
  if (activity.responsibleId !== undefined) checkResponsible(doc, activity.responsibleId)
  return {
    ...doc,
    activities: [...doc.activities, { id: crypto.randomUUID(), ...activity }],
  }
}

function checkCategory(doc: PlanningDoc, categoryId: string): void {
  if (!doc.categories.some((c) => c.id === categoryId)) {
    throw new Error(`picasso model: no Category with id ${categoryId}`)
  }
}

/** Add a Category. Its id is caller-chosen, not minted: for a numbered
 *  Category the id IS the displayed prefix ("AC"), and even non-numbered
 *  ones use a readable slug ("repas") — docs/format.md. */
export function addCategory(doc: PlanningDoc, category: Category): PlanningDoc {
  if (doc.categories.some((c) => c.id === category.id)) {
    throw new Error(`picasso model: a Category with id ${category.id} already exists`)
  }
  return { ...doc, categories: [...doc.categories, { ...category }] }
}

/** Assign a Category to an Activity, or clear it with null. */
export function setActivityCategory(doc: PlanningDoc, activityId: string, categoryId: string | null): PlanningDoc {
  if (categoryId !== null) checkCategory(doc, categoryId)
  return withActivity(doc, activityId, (a) => {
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

/**
 * Move an Activity: any subset of time, Track and Day. The id never
 * changes — a moved activity is the same activity, which is what keeps
 * undo, references and future merges coherent. The RESULTING placement is
 * validated as a whole, so moving to another Day demands a trackId that
 * exists there (the old Track's id can't — tracks are per-Day).
 */
export function moveActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { dayId?: string; trackId?: string; start?: TimeOfDay; end?: TimeOfDay },
): PlanningDoc {
  return withActivity(doc, activityId, (a) => {
    const next: Activity = {
      ...a,
      dayId: to.dayId ?? a.dayId,
      trackId: to.trackId ?? a.trackId,
      start: to.start ?? a.start,
      end: to.end ?? a.end,
    }
    checkPlacement(doc, next.dayId, next.trackId)
    checkSpan(next.start, next.end)
    return next
  })
}

/** Resize an Activity: new start and/or end, everything else untouched.
 *  The edge-drag counterpart to moveActivity. */
export function resizeActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { start?: TimeOfDay; end?: TimeOfDay },
): PlanningDoc {
  return withActivity(doc, activityId, (a) => {
    const next = { ...a, start: to.start ?? a.start, end: to.end ?? a.end }
    checkSpan(next.start, next.end)
    return next
  })
}

/**
 * The display prefix of a numbered-Category Activity ("AC 2.1"), or null
 * for a plain Category or none. Computed LIVE from the current document —
 * never stored (docs/DECISIONS.md 2026-09-06) — so the grid renderer, the
 * phone view and the PDF export share one source of truth and no number
 * can go stale.
 *
 * dayOrdinal = the Day's 1-based position in grid.days; the sequence = the
 * Activity's 1-based rank among same-Category activities on that same
 * `dayId`, sorted by `start` — "HH:MM" strings compare correctly as text.
 */
export function computeActivityPrefix(doc: PlanningDoc, activityId: string): string | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (!activity) throw new Error(`picasso model: no Activity with id ${activityId}`)
  if (activity.categoryId === undefined) return null
  const category = doc.categories.find((c) => c.id === activity.categoryId)
  if (!category?.numbered) return null

  const dayOrdinal = doc.grid.days.findIndex((d) => d.id === activity.dayId) + 1
  const peers = doc.activities
    .filter((a) => a.dayId === activity.dayId && a.categoryId === category.id)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
  const seq = peers.findIndex((a) => a.id === activityId) + 1
  return `${category.id} ${dayOrdinal}.${seq}`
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
  placement: { dayId: string; trackId: string; start: TimeOfDay },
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

/**
 * Add a person to the document's curated Responsibles list. Like every
 * `add*` here the entry is APPENDED, so the caller reads the new id back
 * from the tail — that's what makes the on-the-fly flow (add someone while
 * assigning them) a two-line composition rather than a special API.
 */
export function addResponsible(doc: PlanningDoc, person: { initial: string; name: string }): PlanningDoc {
  return { ...doc, responsibles: [...doc.responsibles, { id: crypto.randomUUID(), ...person }] }
}

function checkResponsible(doc: PlanningDoc, responsibleId: string): void {
  if (!doc.responsibles.some((r) => r.id === responsibleId)) {
    throw new Error(`picasso model: no Responsible with id ${responsibleId}`)
  }
}

/**
 * Remove a person from the curated list, and unassign them from every
 * Activity that referenced them — the field goes away, it isn't left
 * holding an id nothing answers to. Cascading rather than refusing is what
 * keeps the document valid by construction (a dangling `responsibleId` is
 * precisely what validatePlanning exists to catch); a UI that wants to warn
 * first can count the referencing activities before calling.
 * Throws on an unknown responsibleId.
 */
export function removeResponsible(doc: PlanningDoc, responsibleId: string): PlanningDoc {
  checkResponsible(doc, responsibleId)
  return {
    ...doc,
    responsibles: doc.responsibles.filter((r) => r.id !== responsibleId),
    activities: doc.activities.map((a) => {
      if (a.responsibleId !== responsibleId) return a
      const next = { ...a }
      delete next.responsibleId
      return next
    }),
  }
}

/** Correct a person's initial and/or name in place. The id — what every
 *  Activity holds — never changes, which is the whole point: one edit here
 *  is the rename, everywhere. Throws on an unknown responsibleId. */
export function renameResponsible(
  doc: PlanningDoc,
  responsibleId: string,
  to: { initial?: string; name?: string },
): PlanningDoc {
  checkResponsible(doc, responsibleId)
  return {
    ...doc,
    responsibles: doc.responsibles.map((r) =>
      r.id === responsibleId ? { ...r, initial: to.initial ?? r.initial, name: to.name ?? r.name } : r),
  }
}

/** Assign a Responsible to an Activity, or clear it with null. The Activity
 *  keeps only the id: the person's initial and name are never copied onto
 *  it, so a rename shows through everywhere at once. */
export function setActivityResponsible(
  doc: PlanningDoc,
  activityId: string,
  responsibleId: string | null,
): PlanningDoc {
  if (responsibleId !== null) checkResponsible(doc, responsibleId)
  return withActivity(doc, activityId, (a) => {
    const next = { ...a }
    if (responsibleId === null) delete next.responsibleId
    else next.responsibleId = responsibleId
    return next
  })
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

/** A new, empty planning: fresh identity, current format version, and the
 *  default grid bounds from docs/format.md (07:00–23:00, 15-minute snap). */
export function createEmptyPlanning(title: string): PlanningDoc {
  return {
    docId: crypto.randomUUID(),
    title,
    format: 'picasso/planning',
    version: 1,
    modified: new Date().toISOString(),
    grid: { startTime: '07:00', endTime: '23:00', slotMinutes: 15, days: [] },
    activities: [],
    categories: [],
    library: [],
    responsibles: [],
  }
}
