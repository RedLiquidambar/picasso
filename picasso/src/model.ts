// SPDX-License-Identifier: MIT
// The picasso/planning document model — pure functions on plain data.
// No DOM, no storage, no kernel imports: every consumer (grid renderer,
// editor, phone mode, PDF export, sync binding) reads and writes through
// this one layer. Schema: docs/format.md; invariants: docs/PLATFORM.md §3.

/** "HH:MM", 24-hour. Times are hours, never pixels or slot indexes, so the
 *  same activity renders on a wide editor and a compressed phone grid. */
export type TimeOfDay = string

/** A parallel timeline within ONE Day. No identity across Days: how many
 *  tracks exist, and what each means, is per-Day (CONTEXT.md). */
export interface Track {
  id: string
  label: string
}

/** One calendar day of the planning, owning its own Tracks. */
export interface Day {
  id: string
  /** "YYYY-MM-DD" */
  date: string
  label: string
  tracks: Track[]
}

export interface Grid {
  startTime: TimeOfDay
  endTime: TimeOfDay
  /** Snap step for drag/resize, in minutes. */
  slotMinutes: number
  /** Order here is meaningful: a Day's 1-based position is its ordinal in
   *  numbered-category prefixes ("AC 2.1"). */
  days: Day[]
}

/** A time-boxed item on a Track. Overlaps within a Track are legal
 *  (parallel/optional activities). `label` is the free text only — a
 *  numbered Category's prefix is computed, never stored (DECISIONS.md
 *  2026-09-06). */
export interface Activity {
  id: string
  dayId: string
  /** A Track of `dayId`. */
  trackId: string
  start: TimeOfDay
  end: TimeOfDay
  /** Set when the activity runs past midnight; absent = ends on `dayId`.
   *  Which visual Track it lands on for that Day is a rendering concern. */
  endDayId?: string
  label: string
  categoryId?: string
  responsibleId?: string
}

/** Color-coding taxonomy — NOT a preset (that's LibraryEntry). For a
 *  numbered Category the `id` is the literal displayed prefix ("AC"). */
export interface Category {
  id: string
  label: string
  color: string
  numbered: boolean
}

/** A reusable preset that prefills a new Activity's label/duration/Category.
 *  Embedded in the document — never shared between files. */
export interface LibraryEntry {
  id: string
  label: string
  categoryId: string
  defaultDurationMinutes: number
}

/** A person (or team) activities can reference by id — renaming here shows
 *  through every referencing Activity. */
export interface Responsible {
  id: string
  initial: string
  name: string
}

/** The picasso/planning document root. Satisfies kernel/src/doc.ts's
 *  KernelDoc (docId, title) structurally — never by import: the dependency
 *  direction is app → kernel, and this module needs none of the kernel. */
export interface PlanningDoc {
  docId: string
  title: string
  format: 'picasso/planning'
  version: number
  /** Last-modified timestamp, ISO 8601. */
  modified: string
  grid: Grid
  activities: Activity[]
  categories: Category[]
  library: LibraryEntry[]
  responsibles: Responsible[]
  /** Display theme of the planning itself (docs/format.md). Optional and
   *  additive — absent on a fresh document. */
  theme?: { background?: string; color?: string; accent?: string }
  /** Collaboration wiring (docs/collab-design.md) — an opaque passthrough
   *  here: the model preserves it, the sync layer owns its shape. */
  collab?: unknown
}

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

/** Place a new Activity on a Track. Overlaps with existing activities on
 *  the same Track are legal (parallel/optional activities) — nothing here
 *  checks for them, by design. */
export function addActivity(
  doc: PlanningDoc,
  activity: {
    dayId: string; trackId: string; start: TimeOfDay; end: TimeOfDay; label: string
    /** For a past-midnight span (raid): the Day the activity ends on. */
    endDayId?: string
    categoryId?: string
  },
): PlanningDoc {
  checkPlacement(doc, activity.dayId, activity.trackId)
  if (activity.endDayId !== undefined && !doc.grid.days.some((d) => d.id === activity.endDayId)) {
    throw new Error(`picasso model: no Day with id ${activity.endDayId}`)
  }
  if (activity.categoryId !== undefined) checkCategory(doc, activity.categoryId)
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
 * `endDayId: null` clears a midnight span; undefined leaves it alone.
 */
export function moveActivity(
  doc: PlanningDoc,
  activityId: string,
  to: { dayId?: string; trackId?: string; start?: TimeOfDay; end?: TimeOfDay; endDayId?: string | null },
): PlanningDoc {
  return withActivity(doc, activityId, (a) => {
    const next: Activity = {
      ...a,
      dayId: to.dayId ?? a.dayId,
      trackId: to.trackId ?? a.trackId,
      start: to.start ?? a.start,
      end: to.end ?? a.end,
    }
    if (to.endDayId === null) delete next.endDayId
    else if (to.endDayId !== undefined) next.endDayId = to.endDayId
    checkPlacement(doc, next.dayId, next.trackId)
    if (next.endDayId !== undefined && !doc.grid.days.some((d) => d.id === next.endDayId)) {
      throw new Error(`picasso model: no Day with id ${next.endDayId}`)
    }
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
  return withActivity(doc, activityId, (a) => ({
    ...a,
    start: to.start ?? a.start,
    end: to.end ?? a.end,
  }))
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
 * `dayId` (a midnight span counts on its STARTING day), sorted by `start`
 * — "HH:MM" strings compare correctly as text.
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

/** `start` plus a duration, still inside the same day. Refuses a result
 *  past 24:00 — a TimeOfDay cannot say "25:00", and inventing a silent
 *  midnight span from a preset drop would surprise everyone. The caller
 *  (a drop near the end of the grid) shortens or repositions instead. */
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
