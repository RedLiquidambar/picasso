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

/** A time-boxed item on a Track, always within ONE Day: an activity that
 *  runs past midnight is entered as two activities, one per Day, which is
 *  what keeps a Track a purely per-Day thing (DECISIONS.md 2026-09-09).
 *  Overlaps within a Track are legal (parallel/optional activities).
 *  `label` is the free text only — a numbered Category's prefix is
 *  computed, never stored (DECISIONS.md 2026-09-06). */
export interface Activity {
  id: string
  dayId: string
  /** A Track of `dayId`. */
  trackId: string
  start: TimeOfDay
  end: TimeOfDay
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

/** One thing wrong with a document, located precisely enough to act on:
 *  `path` addresses the offending value the way you'd reach it in JS
 *  ("activities[2].trackId"), `message` says what's wrong with it. */
export interface ValidationProblem {
  path: string
  message: string
}

/** Every problem found, not just the first — a hand-edited file usually has
 *  more than one, and reporting them one save at a time is miserable. */
export interface ValidationResult {
  ok: boolean
  problems: ValidationProblem[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** "HH:MM"; 24:00 is legal as an END — an activity may run to midnight. */
const TIME_OF_DAY = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/

/** What a field may hold, and how to say so when it doesn't. One table, so
 *  the test and the message can't drift apart. */
const KINDS = {
  string: { says: 'a string', holds: (v: unknown) => typeof v === 'string' },
  number: { says: 'a number', holds: (v: unknown) => typeof v === 'number' && Number.isFinite(v) },
  boolean: { says: 'a boolean', holds: (v: unknown) => typeof v === 'boolean' },
  time: { says: 'an "HH:MM" time', holds: (v: unknown) => typeof v === 'string' && TIME_OF_DAY.test(v) },
  date: { says: 'a "YYYY-MM-DD" date', holds: (v: unknown) => typeof v === 'string' && CALENDAR_DATE.test(v) },
}

/** A field's requirement: a kind, plus `?` when the field may be missing —
 *  present-but-wrong is still reported. */
type FieldKind = keyof typeof KINDS | `${keyof typeof KINDS}?`

const FIELDS = {
  day: { id: 'string', date: 'date', label: 'string' },
  track: { id: 'string', label: 'string' },
  activity: {
    id: 'string', dayId: 'string', trackId: 'string', start: 'time', end: 'time', label: 'string',
    categoryId: 'string?', responsibleId: 'string?',
  },
  category: { id: 'string', label: 'string', color: 'string', numbered: 'boolean' },
  libraryEntry: { id: 'string', label: 'string', categoryId: 'string', defaultDurationMinutes: 'number' },
  responsible: { id: 'string', initial: 'string', name: 'string' },
} satisfies Record<string, Record<string, FieldKind>>

/** Report `value` unless it satisfies `kind`. An optional field (`kind`
 *  ending in `?`) may be missing OR explicitly null: a document written by
 *  another build may spell a cleared optional either way, and refusing one
 *  spelling would make the additive-format promise hollow. */
function checkField(
  value: unknown,
  path: string,
  kind: FieldKind,
  fail: (path: string, message: string) => void,
): void {
  const optional = kind.endsWith('?')
  const { says, holds } = KINDS[(optional ? kind.slice(0, -1) : kind) as keyof typeof KINDS]
  if (optional && (value === undefined || value === null)) return
  if (!holds(value)) fail(path, `expected ${says}, got ${JSON.stringify(value)}`)
}

/** Report every entry whose id was already taken by an earlier one. Scoped
 *  to ONE collection: a Track id repeated on two different Days is legal
 *  (tracks are per-Day), the same id twice in one Day's list is not. */
function checkUniqueIds(
  entries: unknown[],
  path: (i: number) => string,
  fail: (path: string, message: string) => void,
): void {
  const seen = new Set<string>()
  entries.forEach((entry, i) => {
    const id = isObject(entry) ? entry.id : undefined
    if (typeof id !== 'string') return // already reported as a shape problem
    if (seen.has(id)) fail(`${path(i)}.id`, `duplicate id ${JSON.stringify(id)} in this collection`)
    seen.add(id)
  })
}

/** Report every field of one object that doesn't hold what it must. Fields
 *  NOT in the spec are left alone — that's the additive-format invariant:
 *  a file from a newer app carries fields this build never heard of, and
 *  they must survive, not be rejected. Returns false if `value` isn't even
 *  an object, so the caller can skip anything that depends on its fields. */
function checkShape(
  value: unknown,
  path: string,
  spec: Record<string, FieldKind>,
  fail: (path: string, message: string) => void,
): value is Record<string, unknown> {
  if (!isObject(value)) {
    fail(path, 'expected an object')
    return false
  }
  for (const [key, kind] of Object.entries(spec)) checkField(value[key], `${path}.${key}`, kind, fail)
  return true
}

/**
 * Check a loaded document against the picasso/planning invariants, so a
 * malformed or hand-edited file fails predictably at load time instead of
 * corrupting the app at render time. Pure: never modifies its input, and
 * takes `unknown` because the whole point is validating what came off disk.
 */
export function validatePlanning(doc: unknown): ValidationResult {
  const problems: ValidationProblem[] = []
  const fail = (path: string, message: string) => problems.push({ path, message })

  if (!isObject(doc)) {
    return { ok: false, problems: [{ path: '', message: 'not an object' }] }
  }
  for (const key of ['docId', 'title', 'modified'] as const) {
    if (typeof doc[key] !== 'string') fail(key, 'expected a string')
  }
  if (doc.format !== 'picasso/planning') {
    fail('format', `expected "picasso/planning", got ${JSON.stringify(doc.format)}`)
  }
  // Any whole version ≥ 1 passes, including one this build has never seen:
  // the format is additive, so a file from a NEWER app must still open here
  // (docs/PLATFORM.md §3). Only nonsense is refused.
  if (typeof doc.version !== 'number' || !Number.isInteger(doc.version) || doc.version < 1) {
    fail('version', `expected a whole number ≥ 1, got ${JSON.stringify(doc.version)}`)
  }
  if (isObject(doc.grid)) {
    checkField(doc.grid.startTime, 'grid.startTime', 'time', fail)
    checkField(doc.grid.endTime, 'grid.endTime', 'time', fail)
    checkField(doc.grid.slotMinutes, 'grid.slotMinutes', 'number', fail)
    if (!Array.isArray(doc.grid.days)) fail('grid.days', 'expected an array')
  } else {
    fail('grid', 'expected an object')
  }
  // `theme` is the model's own optional field, so it IS checked when
  // present — unlike `collab`, whose shape belongs to the sync layer and
  // travels through here untouched.
  if (doc.theme !== undefined && doc.theme !== null) {
    checkShape(doc.theme, 'theme', { background: 'string?', color: 'string?', accent: 'string?' }, fail)
  }

  const days: unknown[] = isObject(doc.grid) && Array.isArray(doc.grid.days) ? doc.grid.days : []
  days.forEach((day, i) => {
    const path = `grid.days[${i}]`
    if (!checkShape(day, path, FIELDS.day, fail)) return
    if (!Array.isArray(day.tracks)) {
      fail(`${path}.tracks`, 'expected an array')
      return
    }
    day.tracks.forEach((track, j) => checkShape(track, `${path}.tracks[${j}]`, FIELDS.track, fail))
    checkUniqueIds(day.tracks, (j) => `${path}.tracks[${j}]`, fail)
  })
  checkUniqueIds(days, (i) => `grid.days[${i}]`, fail)

  /** The entries of one top-level collection, each checked against `spec`
   *  and against its siblings' ids. */
  const collection = (
    key: 'activities' | 'categories' | 'library' | 'responsibles',
    spec: Record<string, FieldKind>,
  ): unknown[] => {
    const value = doc[key]
    if (!Array.isArray(value)) {
      fail(key, 'expected an array')
      return []
    }
    value.forEach((entry, i) => checkShape(entry, `${key}[${i}]`, spec, fail))
    checkUniqueIds(value, (i) => `${key}[${i}]`, fail)
    return value
  }
  const activities = collection('activities', FIELDS.activity)
  const categories = collection('categories', FIELDS.category)
  const library = collection('library', FIELDS.libraryEntry)
  const responsibles = collection('responsibles', FIELDS.responsible)

  // Referential integrity. An entry with no usable id is simply absent from
  // these sets, so it is reported once for its own shape rather than a
  // second time as everyone else's dangling reference.
  const idsOf = (entries: unknown[]) =>
    new Set(entries.flatMap((e) => (isObject(e) && typeof e.id === 'string' ? [e.id] : [])))
  const dayIds = idsOf(days)
  const categoryIds = idsOf(categories)
  const responsibleIds = idsOf(responsibles)
  /** Track ids per Day — a Track is only ever reachable through its own
   *  Day, which is what makes a Monday activity on a Tuesday track wrong.
   *  Days sharing an id (itself reported) pool their tracks rather than
   *  shadowing each other, so the clash doesn't also fake misplacements. */
  const tracksByDay = new Map<string, Set<string>>()
  for (const day of days) {
    if (isObject(day) && typeof day.id === 'string' && Array.isArray(day.tracks)) {
      const known = tracksByDay.get(day.id) ?? new Set<string>()
      for (const id of idsOf(day.tracks)) known.add(id)
      tracksByDay.set(day.id, known)
    }
  }

  /** Report `field` if it points at something absent. Absent optional
   *  references and non-string ones (already reported) are left alone. */
  const checkRef = (entry: Record<string, unknown>, path: string, field: string, known: Set<string>, what: string) => {
    const ref = entry[field]
    if (typeof ref !== 'string' || known.has(ref)) return
    fail(`${path}.${field}`, `no ${what} with id ${JSON.stringify(ref)}`)
  }

  activities.forEach((activity, i) => {
    if (!isObject(activity)) return
    const path = `activities[${i}]`
    // Only when both times are well-formed: a garbage time is already
    // reported for its shape, and there's nothing left to compare it to.
    const { start, end } = activity
    if (KINDS.time.holds(start) && KINDS.time.holds(end) && (end as string) <= (start as string)) {
      fail(`${path}.end`, `expected a time after start ${JSON.stringify(start)}, got ${JSON.stringify(end)}`)
    }
    checkRef(activity, path, 'dayId', dayIds, 'Day')
    checkRef(activity, path, 'categoryId', categoryIds, 'Category')
    checkRef(activity, path, 'responsibleId', responsibleIds, 'Responsible')
    const tracks = typeof activity.dayId === 'string' ? tracksByDay.get(activity.dayId) : undefined
    // a dayId that doesn't resolve is already reported; don't blame the
    // trackId too, since there's no Day left to look it up on
    if (tracks) checkRef(activity, path, 'trackId', tracks, `Track on Day ${JSON.stringify(activity.dayId)}`)
  })
  library.forEach((entry, i) => {
    if (isObject(entry)) checkRef(entry, `library[${i}]`, 'categoryId', categoryIds, 'Category')
  })

  return { ok: problems.length === 0, problems }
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
