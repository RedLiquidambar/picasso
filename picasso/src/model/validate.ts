// SPDX-License-Identifier: MIT
// Checking a document that came off disk against the picasso/planning
// invariants (docs/PLATFORM.md §3) before anything else trusts it.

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
