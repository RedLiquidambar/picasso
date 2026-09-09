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
