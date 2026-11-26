// SPDX-License-Identifier: MIT
// Checking a document that came off disk against the picasso/planning
// invariants (docs/PLATFORM.md §3) before anything else trusts it.

import { isCalendarDate } from './dates.ts'
import { FIELD_TYPES } from './fields.ts'
import { NUMBERING_SCOPES, NUMBERING_STRATEGIES } from './numbering.ts'
import { MARGIN_RANGE, MARGIN_SIDES, ORIENTATIONS, PAPER_SIZES, isMargin } from './paper.ts'
import { AXIS_REPEATS, BAND_REPEATS, GAP_RANGE, PAPER_PANEL_RANGE, isAnnexe, SCALE_RANGE, isGap, isPaperPanel, isScale, isSlotPatches } from './print.ts'
import { BLOCK_PLACES, DATE_FORMATS, PRINT_ON, ROW_HEIGHT_RANGE, VIEW_BLOCKS, WIDTH_RANGE, isColor, isPanelSize, isRowHeight, isWidth, panelRange } from './view.ts'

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

/** What a field may hold, and how to say so when it doesn't. One table, so
 *  the test and the message can't drift apart. */
const KINDS = {
  string: { says: 'a string', holds: (v: unknown) => typeof v === 'string' },
  number: { says: 'a number', holds: (v: unknown) => typeof v === 'number' && Number.isFinite(v) },
  boolean: { says: 'a boolean', holds: (v: unknown) => typeof v === 'boolean' },
  time: { says: 'an "HH:MM" time', holds: (v: unknown) => typeof v === 'string' && TIME_OF_DAY.test(v) },
  date: { says: 'a "YYYY-MM-DD" date', holds: isCalendarDate },
}

/** A field's requirement: a kind, plus `?` when the field may be missing —
 *  present-but-wrong is still reported. */
type FieldKind = keyof typeof KINDS | `${keyof typeof KINDS}?`

const FIELDS = {
  day: { id: 'string' },
  track: { id: 'string', label: 'string' },
  activity: {
    id: 'string', dayId: 'string', trackId: 'string?', start: 'time', end: 'time', label: 'string',
    categoryId: 'string?',
  },
  annotation: { id: 'string', dayId: 'string', trackId: 'string?', start: 'time', end: 'time', text: 'string' },
  category: { id: 'string', name: 'string', color: 'string', prefix: 'string?' },
  libraryEntry: { id: 'string', label: 'string', categoryId: 'string', defaultDurationMinutes: 'number' },
  responsible: { id: 'string', abbrev: 'string', name: 'string', role: 'string?' },
  team: { id: 'string', name: 'string' },
  headerField: { id: 'string', name: 'string' },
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

/** Report every entry whose id was already taken by an earlier one, within
 *  ONE collection: an Activity may share an id with a Day without harm. */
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

/** Report a field holding something outside its closed set — naming the
 *  value and what would have been accepted. Missing or null is fine unless
 *  `required`, as for every optional field. */
function checkOneOf(
  value: unknown,
  path: string,
  set: readonly unknown[],
  fail: (path: string, message: string) => void,
  required = false,
): void {
  if (set.includes(value) || (!required && (value === undefined || value === null))) return
  fail(path, `expected one of ${set.map((v) => JSON.stringify(v)).join(', ')}, got ${JSON.stringify(value)}`)
}

/** An optional size: absent is fine, anything else must be in range — zero,
 *  negative, absurd and non-numeric are each reported, never drawn. */
function checkSize(
  value: unknown,
  path: string,
  holds: (v: unknown) => boolean,
  says: string,
  fail: (path: string, message: string) => void,
): void {
  if (value === undefined || value === null || holds(value)) return
  fail(path, `expected ${says}, got ${JSON.stringify(value)}`)
}

/** The optional `view` block: every KNOWN value within its closed set, so
 *  the Board is never handed a placement it cannot draw — while unknown
 *  fields, and blocks this build doesn't know, pass untouched (a field a
 *  newer app added is not a value out of range). */
function checkView(view: unknown, fail: (path: string, message: string) => void): void {
  if (view === undefined || view === null) return
  if (!isObject(view)) {
    fail('view', 'expected an object')
    return
  }
  checkOneOf(view.dateFormat, 'view.dateFormat', DATE_FORMATS, fail)
  if (view.responsibleCounts !== undefined && view.responsibleCounts !== null && typeof view.responsibleCounts !== 'boolean') {
    fail('view.responsibleCounts', 'expected true or false')
  }
  checkSize(view.axisWidth, 'view.axisWidth', isWidth, `a width from ${WIDTH_RANGE.min} to ${WIDTH_RANGE.max}`, fail)
  checkSize(view.rowHeight, 'view.rowHeight', isRowHeight, `a row height from ${ROW_HEIGHT_RANGE.min} to ${ROW_HEIGHT_RANGE.max}`, fail)
  if (view.background !== undefined && view.background !== null && !isColor(view.background)) {
    fail('view.background', 'expected a colour written #rrggbb')
  }
  const panels = view.panels
  if (panels !== undefined && panels !== null) {
    if (!isObject(panels)) fail('view.panels', 'expected an object')
    else {
      for (const place of BLOCK_PLACES) {
        const { min, max } = panelRange(place)
        checkSize(panels[place], `view.panels.${place}`, (v) => isPanelSize(place, v), `a size from ${min} to ${max}`, fail)
      }
    }
  }
  const paper = view.paper
  if (paper !== undefined && paper !== null) {
    if (!isObject(paper)) fail('view.paper', 'expected an object')
    else {
      checkOneOf(paper.size, 'view.paper.size', PAPER_SIZES, fail)
      checkOneOf(paper.orientation, 'view.paper.orientation', ORIENTATIONS, fail)
      const margins = paper.margins
      if (margins !== undefined && margins !== null) {
        if (!isObject(margins)) fail('view.paper.margins', 'expected an object')
        else {
          for (const side of MARGIN_SIDES) {
            checkSize(margins[side], `view.paper.margins.${side}`, isMargin, `a margin from ${MARGIN_RANGE.min} to ${MARGIN_RANGE.max} mm`, fail)
          }
        }
      }
    }
  }
  const print = view.print
  if (print !== undefined && print !== null) {
    if (!isObject(print)) fail('view.print', 'expected an object')
    else {
      checkOneOf(print.band, 'view.print.band', BAND_REPEATS, fail)
      checkOneOf(print.axis, 'view.print.axis', AXIS_REPEATS, fail)
      for (const flag of ['fitHours', 'fitDays', 'header', 'footer']) {
        const v = print[flag]
        if (v !== undefined && v !== null && typeof v !== 'boolean') fail(`view.print.${flag}`, 'expected true or false')
      }
      for (const slots of ['headerSlots', 'footerSlots']) {
        const v = print[slots]
        if (v !== undefined && v !== null && !isSlotPatches(v)) fail(`view.print.${slots}`, 'expected three slots, each holding only a text and a valid type')
      }
      for (const gap of ['headerGap', 'footerGap']) {
        checkSize(print[gap], `view.print.${gap}`, isGap, `a gap from ${GAP_RANGE.min} to ${GAP_RANGE.max} mm`, fail)
      }
      if (print.annexe !== undefined && print.annexe !== null && !isAnnexe(print.annexe)) {
        fail('view.print.annexe', 'expected an object whose blocs are known and placed in whole millimetres from the margin')
      }
      const panels = print.panels
      if (panels !== undefined && panels !== null) {
        if (!isObject(panels)) fail('view.print.panels', 'expected an object')
        else {
          for (const place of BLOCK_PLACES) {
            checkSize(panels[place], `view.print.panels.${place}`, isPaperPanel, `a size from ${PAPER_PANEL_RANGE.min} to ${PAPER_PANEL_RANGE.max}`, fail)
          }
        }
      }
      checkSize(print.scale, 'view.print.scale', isScale, `a scale from ${SCALE_RANGE.min} to ${SCALE_RANGE.max} %`, fail)
    }
  }
  const blocks = view.blocks
  if (blocks === undefined || blocks === null) return
  if (!isObject(blocks)) {
    fail('view.blocks', 'expected an object')
    return
  }
  for (const name of VIEW_BLOCKS) {
    const block = blocks[name]
    const path = `view.blocks.${name}`
    if (block === undefined || block === null) continue
    if (!checkShape(block, path, { show: 'boolean?', order: 'number?' }, fail)) continue
    checkOneOf(block.place, `${path}.place`, BLOCK_PLACES, fail)
    checkOneOf(block.printOn, `${path}.printOn`, PRINT_ON, fail)
    checkOneOf(block.paperPlace, `${path}.paperPlace`, BLOCK_PLACES, fail)
  }
}

/** `path` extended by one map key, the way you'd reach it in JS — keys are
 *  ids, and a UUID is no identifier: `content["3f2…"]`. */
const keyPath = (path: string, key: string) => `${path}[${JSON.stringify(key)}]`

/**
 * Header fields: each type within its closed set, and each value keyed by a
 * real Day (and Track) and of the kind its field's type says — text, or the
 * id of a Responsible or Team that exists. An entry with no usable type has
 * its values checked as strings only: there is no kind left to hold them to.
 */
function checkHeaderFields(
  lists: { dayFields: unknown[]; trackFields: unknown[]; planningFields: unknown[] },
  ids: { dayIds: Set<string>; trackIds: Set<string>; responsibleIds: Set<string>; teamIds: Set<string> },
  fail: (path: string, message: string) => void,
): void {
  const checkValue = (value: unknown, path: string, type: unknown) => {
    const refs = type === 'responsible' ? { known: ids.responsibleIds, what: 'Responsible' }
      : type === 'team' ? { known: ids.teamIds, what: 'Team' } : null
    if (typeof value !== 'string') fail(path, `expected ${refs ? `a ${refs.what} id` : 'a string'}, got ${JSON.stringify(value)}`)
    else if (refs && !refs.known.has(value)) fail(path, `no ${refs.what} with id ${JSON.stringify(value)}`)
  }
  /** Each entry of a map keyed by id: the key must name one of `known`,
   *  and its value is handed to `each`. Something that isn't a map at all
   *  is reported instead. */
  const checkMap = (
    map: unknown, path: string, what: string, known: Set<string>,
    each: (value: unknown, path: string) => void,
  ) => {
    if (!isObject(map)) {
      fail(path, `expected an object keyed by ${what} id`)
      return
    }
    for (const [key, value] of Object.entries(map)) {
      // null reads as absent, as for every optional: a value cleared by
      // another build's serializer
      if (value === null) continue
      if (known.has(key)) each(value, keyPath(path, key))
      else fail(keyPath(path, key), `no ${what} with id ${JSON.stringify(key)}`)
    }
  }
  const each = (list: unknown[], name: string, check: (field: Record<string, unknown>, path: string) => void) =>
    list.forEach((field, i) => {
      if (!isObject(field)) return
      const path = `${name}[${i}]`
      checkOneOf(field.type, `${path}.type`, FIELD_TYPES, fail, true)
      check(field, `${path}.content`)
    })

  // one id, one field, across the three lists — rename and remove find a
  // field by id alone; a duplicate WITHIN a list is its collection's report
  const listOfId = new Map<string, string>()
  for (const [name, list] of Object.entries(lists)) {
    list.forEach((field, i) => {
      const id = isObject(field) ? field.id : undefined
      if (typeof id !== 'string') return
      const first = listOfId.get(id)
      if (first === undefined) listOfId.set(id, name)
      else if (first !== name) fail(`${name}[${i}].id`, `duplicate id ${JSON.stringify(id)}, already a field in ${first}`)
    })
  }
  each(lists.dayFields, 'dayFields', (field, path) =>
    checkMap(field.content, path, 'Day', ids.dayIds, (value, at) => checkValue(value, at, field.type)))
  each(lists.trackFields, 'trackFields', (field, path) =>
    checkMap(field.content, path, 'Day', ids.dayIds, (byTrack, at) =>
      checkMap(byTrack, at, 'Track', ids.trackIds, (value, valueAt) => checkValue(value, valueAt, field.type))))
  each(lists.planningFields, 'planningFields', (field, path) => {
    if (field.content !== undefined && field.content !== null) checkValue(field.content, path, field.type)
  })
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
  } else {
    fail('grid', 'expected an object')
  }
  checkField(doc.startDate, 'startDate', 'date?', fail)
  // `theme` is the model's own optional field, so it IS checked when
  // present — unlike `collab`, whose shape belongs to the sync layer and
  // travels through here untouched.
  if (doc.theme !== undefined && doc.theme !== null) {
    checkShape(doc.theme, 'theme', { background: 'string?', color: 'string?', accent: 'string?' }, fail)
  }
  checkView(doc.view, fail)
  checkField(doc.notes, 'notes', 'string?', fail)

  /** The entries of one top-level collection, each checked against `spec`
   *  and against its siblings' ids. */
  const collection = (
    key: 'days' | 'tracks' | 'activities' | 'annotations' | 'categories' | 'library' | 'responsibles' | 'teams'
      | 'dayFields' | 'trackFields' | 'planningFields',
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
  const days = collection('days', FIELDS.day)
  const tracks = collection('tracks', FIELDS.track)
  tracks.forEach((track, i) => {
    if (isObject(track)) checkSize(track.width, `tracks[${i}].width`, isWidth, `a width from ${WIDTH_RANGE.min} to ${WIDTH_RANGE.max}`, fail)
  })
  // Checked only when `tracks` IS an array, so a missing list is reported
  // once, as a missing list.
  if (Array.isArray(doc.tracks) && tracks.length === 0) {
    fail('tracks', 'expected at least one Track: there must be somewhere to place an activity')
  }
  const activities = collection('activities', FIELDS.activity)
  const annotations = collection('annotations', FIELDS.annotation)
  const categories = collection('categories', FIELDS.category)
  const library = collection('library', FIELDS.libraryEntry)
  const responsibles = collection('responsibles', FIELDS.responsible)
  const teams = collection('teams', FIELDS.team)
  const dayFields = collection('dayFields', FIELDS.headerField)
  const trackFields = collection('trackFields', FIELDS.headerField)
  const planningFields = collection('planningFields', FIELDS.headerField)

  // Referential integrity. An entry with no usable id is simply absent from
  // these sets, so it is reported once for its own shape rather than a
  // second time as everyone else's dangling reference.
  const idsOf = (entries: unknown[]) =>
    new Set(entries.flatMap((e) => (isObject(e) && typeof e.id === 'string' ? [e.id] : [])))
  const dayIds = idsOf(days)
  const trackIds = idsOf(tracks)
  const categoryIds = idsOf(categories)
  const responsibleIds = idsOf(responsibles)
  const teamIds = idsOf(teams)

  /** Report `field` if it points at something absent. Absent optional
   *  references and non-string ones (already reported) are left alone. */
  const checkRef = (entry: Record<string, unknown>, path: string, field: string, known: Set<string>, what: string) => {
    const ref = entry[field]
    if (typeof ref !== 'string' || known.has(ref)) return
    fail(`${path}.${field}`, `no ${what} with id ${JSON.stringify(ref)}`)
  }

  /** An optional list of known ids, absent rather than empty, each once. */
  const checkIdList = (list: unknown, path: string, known: Set<string>, what: string) => {
    if (list === undefined || list === null) return
    if (!Array.isArray(list) || list.length === 0) {
      fail(path, `expected a non-empty array of ${what} ids`)
      return
    }
    list.forEach((id, j) => {
      if (typeof id !== 'string') fail(`${path}[${j}]`, `expected a ${what} id, got ${JSON.stringify(id)}`)
      else if (list.indexOf(id) !== j) fail(`${path}[${j}]`, `${what} ${JSON.stringify(id)} is listed twice`)
      else if (!known.has(id)) fail(`${path}[${j}]`, `no ${what} with id ${JSON.stringify(id)}`)
    })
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
    // any Track of the camp, hidden on this Day or not: hiding keeps the
    // data, so an activity on a hidden Track is not a problem
    checkRef(activity, path, 'trackId', trackIds, 'Track')
    checkRef(activity, path, 'categoryId', categoryIds, 'Category')
    checkIdList(activity.responsibleIds, `${path}.responsibleIds`, responsibleIds, 'Responsible')
    checkIdList(activity.teamIds, `${path}.teamIds`, teamIds, 'Team')
  })
  annotations.forEach((annotation, i) => {
    if (!isObject(annotation)) return
    const path = `annotations[${i}]`
    const { start, end } = annotation
    if (KINDS.time.holds(start) && KINDS.time.holds(end) && (end as string) <= (start as string)) {
      fail(`${path}.end`, `expected a time after start ${JSON.stringify(start)}, got ${JSON.stringify(end)}`)
    }
    checkRef(annotation, path, 'dayId', dayIds, 'Day')
    checkRef(annotation, path, 'trackId', trackIds, 'Track')
    const align = annotation.align
    if (align !== undefined && align !== null && align !== 'left' && align !== 'center' && align !== 'right') {
      fail(`${path}.align`, `expected "left", "center" or "right", got ${JSON.stringify(align)}`)
    }
  })
  days.forEach((day, i) => {
    if (!isObject(day)) return
    const hidden = day.hiddenTrackIds
    if (hidden === undefined || hidden === null) return
    if (!Array.isArray(hidden)) {
      fail(`days[${i}].hiddenTrackIds`, 'expected an array of Track ids')
      return
    }
    hidden.forEach((id, j) => {
      const path = `days[${i}].hiddenTrackIds[${j}]`
      if (typeof id !== 'string') fail(path, `expected a Track id, got ${JSON.stringify(id)}`)
      else if (!trackIds.has(id)) fail(path, `no Track with id ${JSON.stringify(id)}`)
    })
  })
  responsibles.forEach((responsible, i) => {
    if (!isObject(responsible)) return
    if (responsible.isTeam !== undefined && typeof responsible.isTeam !== 'boolean') {
      fail(`responsibles[${i}].isTeam`, 'expected true or false')
    }
    const members = responsible.members
    const path = `responsibles[${i}].members`
    if (members === undefined || members === null) return
    if (!Array.isArray(members) || members.length === 0) {
      // absent, not empty, is how a person says it has no members
      fail(path, 'expected a non-empty array of Responsible ids')
      return
    }
    members.forEach((id, j) => {
      if (typeof id !== 'string') fail(`${path}[${j}]`, `expected a Responsible id, got ${JSON.stringify(id)}`)
      else if (id === responsible.id) fail(`${path}[${j}]`, 'a Responsible cannot be a member of itself')
      else if (members.indexOf(id) !== j) fail(`${path}[${j}]`, `member ${JSON.stringify(id)} is listed twice`)
      else if (!responsibleIds.has(id)) fail(`${path}[${j}]`, `no Responsible with id ${JSON.stringify(id)}`)
    })
  })
  categories.forEach((category, i) => {
    if (!isObject(category)) return
    const numbering = category.numbering
    const path = `categories[${i}].numbering`
    if (numbering === undefined || numbering === null) return
    if (!isObject(numbering)) {
      fail(path, 'expected an object')
      return
    }
    // how it counts is required once there is a numbering at all; unknown
    // fields inside it pass, as everywhere
    checkOneOf(numbering.strategy, `${path}.strategy`, NUMBERING_STRATEGIES, fail, true)
    checkOneOf(numbering.scope, `${path}.scope`, NUMBERING_SCOPES, fail, true)
    checkField(numbering.anchorDayId, `${path}.anchorDayId`, 'string?', fail)
    checkRef(numbering, path, 'anchorDayId', dayIds, 'Day')
  })
  checkHeaderFields({ dayFields, trackFields, planningFields }, { dayIds, trackIds, responsibleIds, teamIds }, fail)
  library.forEach((entry, i) => {
    if (isObject(entry)) checkRef(entry, `library[${i}]`, 'categoryId', categoryIds, 'Category')
  })

  return { ok: problems.length === 0, problems }
}
