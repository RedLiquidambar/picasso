// SPDX-License-Identifier: MIT
// Header fields: what a leader records that the app never anticipated —
// a Day leader, a note, the camp's place or coach. The planning declares
// each field once, in the list for what it describes (a Day, a Track on a
// Day, or the planning itself), and the field carries its own values, so
// the Board draws one row per field with the same label on every Day.
// The type is a closed set the Board knows how to draw (DECISIONS.md
// 2026-09-26, "Des ensembles fermés").

import { checkResponsible, checkTeam, checkTrack, findDay } from './refs.ts'
import type { PlanningDoc } from './types.ts'

/** What a field holds: free text, or the id of a Responsible or a Team —
 *  an id, so the Day leader named here IS the person leading activities,
 *  and a rename shows through. */
export const FIELD_TYPES = ['text', 'responsible', 'team'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

/** Which list a field is declared in — what it describes. */
export type FieldScope = 'day' | 'track' | 'planning'

/** A field describing each Day. `content` maps a Day id to its value: a
 *  map, so one Day can never hold two values with no rule for which wins.
 *  A Day with no value has no key — the normal case. */
export interface DayField {
  id: string
  type: FieldType
  name: string
  content: Record<string, string>
}

/** A field describing each Track on each Day (a Day leader per patrol):
 *  `content` maps a Day id, then a Track id, to the value. */
export interface TrackField {
  id: string
  type: FieldType
  name: string
  content: Record<string, Record<string, string>>
}

/** A field describing the planning itself (place, coach, theme): one value,
 *  absent while empty. What the metadata block shows. */
export interface PlanningField {
  id: string
  type: FieldType
  name: string
  content?: string
}

const LISTS = { day: 'dayFields', track: 'trackFields', planning: 'planningFields' } as const

/** Declare a field in the list for `scope`, with no values yet. Appended,
 *  so the caller reads the new id back from the tail, as with every
 *  `add*` in the model. */
export function addHeaderField(
  doc: PlanningDoc,
  scope: FieldScope,
  field: { name: string; type: FieldType },
): PlanningDoc {
  const id = crypto.randomUUID()
  const { name, type } = field
  // checked here too, not only by the types: a UI hands over what a
  // <select> held, and a field the Board cannot draw must never be written
  if (!FIELD_TYPES.includes(type)) throw new Error(`picasso model: no field type ${JSON.stringify(type)}`)
  switch (scope) {
    case 'day': return { ...doc, dayFields: [...doc.dayFields, { id, type, name, content: {} }] }
    case 'track': return { ...doc, trackFields: [...doc.trackFields, { id, type, name, content: {} }] }
    case 'planning': return { ...doc, planningFields: [...doc.planningFields, { id, type, name }] }
    default: throw new Error(`picasso model: no field list for ${JSON.stringify(scope)}`)
  }
}

/** The list declaring the field `fieldId`. Throws when none does. */
function listOf(doc: PlanningDoc, fieldId: string): (typeof LISTS)[FieldScope] {
  const key = Object.values(LISTS).find((k) => doc[k].some((f) => f.id === fieldId))
  if (!key) throw new Error(`picasso model: no header field with id ${fieldId}`)
  return key
}

/** The document with the field `fieldId` changed, wherever it is declared.
 *  Throws when no list has it. */
function withField(
  doc: PlanningDoc,
  fieldId: string,
  change: <F extends DayField | TrackField | PlanningField>(field: F) => F,
): PlanningDoc {
  const key = listOf(doc, fieldId)
  const list: (DayField | TrackField | PlanningField)[] = doc[key]
  return { ...doc, [key]: list.map((f) => (f.id === fieldId ? change(f) : f)) }
}

/** Rename a field. Its id — and so every value entered under it — stays:
 *  a rename, not a delete and a create. */
export function renameHeaderField(doc: PlanningDoc, fieldId: string, name: string): PlanningDoc {
  return withField(doc, fieldId, (f) => ({ ...f, name }))
}

/** Throws unless `value` is something a field of `type` can hold: any text,
 *  or the id of a Responsible or a Team on the document's lists. Null — a
 *  cleared value — always is. */
function checkValue(doc: PlanningDoc, type: FieldType, value: string | null): void {
  if (value === null) return
  if (type === 'responsible') checkResponsible(doc, value)
  else if (type === 'team') checkTeam(doc, value)
}

/** A map with `key` set to `value` — in place, or appended when new — or
 *  without `key` when `value` is null. Built from entries, never by
 *  assignment: an id is any string a file holds, and `map["__proto__"] = v`
 *  would set a prototype rather than a key. */
function withEntry<V>(map: Record<string, V>, key: string, value: V | null): Record<string, V> {
  const entries = Object.entries(map).filter(([k]) => value !== null || k !== key)
    .map(([k, v]): [string, V] => [k, k === key ? value as V : v])
  if (value !== null && !Object.hasOwn(map, key)) entries.push([key, value])
  return Object.fromEntries(entries)
}

/** Set one Day's value for a Day field, or clear it with null. */
export function setDayFieldValue(doc: PlanningDoc, fieldId: string, dayId: string, value: string | null): PlanningDoc {
  const field = doc.dayFields.find((f) => f.id === fieldId)
  if (!field) throw new Error(`picasso model: no Day field with id ${fieldId}`)
  findDay(doc, dayId)
  checkValue(doc, field.type, value)
  return {
    ...doc,
    dayFields: doc.dayFields.map((f) => (f.id === fieldId ? { ...f, content: withEntry(f.content, dayId, value) } : f)),
  }
}

/** Set one Track's value on one Day for a Track field, or clear it with
 *  null. A Day left with no value has no map at all, as a Day field's. */
export function setTrackFieldValue(
  doc: PlanningDoc,
  fieldId: string,
  dayId: string,
  trackId: string,
  value: string | null,
): PlanningDoc {
  const field = doc.trackFields.find((f) => f.id === fieldId)
  if (!field) throw new Error(`picasso model: no Track field with id ${fieldId}`)
  findDay(doc, dayId)
  checkTrack(doc, trackId)
  checkValue(doc, field.type, value)
  return {
    ...doc,
    trackFields: doc.trackFields.map((f) => {
      if (f.id !== fieldId) return f
      const day = withEntry(Object.hasOwn(f.content, dayId) ? f.content[dayId] : {}, trackId, value)
      return { ...f, content: withEntry(f.content, dayId, Object.keys(day).length === 0 ? null : day) }
    }),
  }
}

/** Set a planning field's one value, or clear it with null. */
export function setPlanningFieldValue(doc: PlanningDoc, fieldId: string, value: string | null): PlanningDoc {
  const field = doc.planningFields.find((f) => f.id === fieldId)
  if (!field) throw new Error(`picasso model: no planning field with id ${fieldId}`)
  checkValue(doc, field.type, value)
  return {
    ...doc,
    planningFields: doc.planningFields.map((f) => {
      if (f.id !== fieldId) return f
      const next = { ...f }
      if (value === null) delete next.content
      else next.content = value
      return next
    }),
  }
}

/** How many values a field holds: a Day field's Days, a Track field's
 *  (Day, Track) cells, a planning field's one. What a retype would drop,
 *  so a caller can say so before it does. */
export function headerFieldValueCount(doc: PlanningDoc, fieldId: string): number {
  const field = [...doc.dayFields, ...doc.trackFields, ...doc.planningFields].find((f) => f.id === fieldId)
  if (!field) throw new Error(`picasso model: no header field with id ${fieldId}`)
  if (!('content' in field) || field.content === undefined) return 0
  if (typeof field.content === 'string') return 1
  return Object.values(field.content).reduce<number>(
    (n, v) => n + (typeof v === 'string' ? 1 : Object.keys(v).length), 0)
}

/** Change what a field holds. The values go: a text field's strings are not
 *  ids, and matching them against Responsibles would link some Days and not
 *  others with nothing to show which. Retyping to the same type changes
 *  nothing. The scope never changes — a Day field stays a Day field. */
export function setHeaderFieldType(doc: PlanningDoc, fieldId: string, type: FieldType): PlanningDoc {
  if (!FIELD_TYPES.includes(type)) throw new Error(`picasso model: no field type ${JSON.stringify(type)}`)
  const key = listOf(doc, fieldId)
  if (doc[key].find((f) => f.id === fieldId)!.type === type) return doc
  return withField(doc, fieldId, (f) => {
    const { content: _dropped, ...rest } = f
    return { ...rest, type, ...(key === 'planningFields' ? {} : { content: {} }) } as typeof f
  })
}

/** Move a field one place up (-1) or down (1) in the list declaring it —
 *  never across lists: the band draws every Day field and then every Track
 *  field. At either end nothing happens. */
export function moveHeaderField(doc: PlanningDoc, fieldId: string, direction: -1 | 1): PlanningDoc {
  const key = listOf(doc, fieldId)
  const list = [...doc[key]]
  const from = list.findIndex((f) => f.id === fieldId)
  const to = from + direction
  if (to < 0 || to >= list.length) return doc
  list.splice(to, 0, ...list.splice(from, 1))
  return { ...doc, [key]: list }
}

/** Delete a field, wherever it is declared, and every value entered under
 *  it — an idea that didn't work out leaves nothing behind. */
export function removeHeaderField(doc: PlanningDoc, fieldId: string): PlanningDoc {
  const key = listOf(doc, fieldId)
  const list: (DayField | TrackField | PlanningField)[] = doc[key]
  return { ...doc, [key]: list.filter((f) => f.id !== fieldId) }
}

// Cascades — what the model's other removals do to field values, so the
// document stays valid by construction. Internal to the model: model.ts
// does not re-export them.

/** The entries of `map` that `keep` accepts. */
function filterEntries<V>(map: Record<string, V>, keep: (key: string, value: V) => boolean): Record<string, V> {
  return Object.fromEntries(Object.entries(map).filter(([key, value]) => keep(key, value)))
}

/** A Track field's content filtered value by value, with any Day left
 *  empty dropped — the same shape setTrackFieldValue leaves. */
function filterTrackContent(
  content: TrackField['content'],
  keep: (dayId: string, trackId: string, value: string) => boolean,
): TrackField['content'] {
  const days = Object.entries(content).map(([dayId, byTrack]) =>
    [dayId, filterEntries(byTrack, (trackId, value) => keep(dayId, trackId, value))] as const)
  return Object.fromEntries(days.filter(([, byTrack]) => Object.keys(byTrack).length > 0))
}

/** The field lists with every value naming the Responsible or Team `from`
 *  naming `to` instead — in fields of that type only, as `fieldsWithoutRef`. */
export function fieldsWithRefReplaced(
  doc: PlanningDoc,
  type: 'responsible' | 'team',
  from: string,
  to: string,
): Pick<PlanningDoc, 'dayFields' | 'trackFields' | 'planningFields'> {
  const swap = (value: string) => (value === from ? to : value)
  return {
    dayFields: doc.dayFields.map((f) =>
      (f.type === type ? { ...f, content: Object.fromEntries(Object.entries(f.content).map(([k, v]) => [k, swap(v)])) } : f)),
    trackFields: doc.trackFields.map((f) =>
      (f.type === type
        ? { ...f, content: Object.fromEntries(Object.entries(f.content).map(([d, byTrack]) =>
          [d, Object.fromEntries(Object.entries(byTrack).map(([k, v]) => [k, swap(v)]))])) }
        : f)),
    planningFields: doc.planningFields.map((f) => (f.type === type && f.content === from ? { ...f, content: to } : f)),
  }
}

/** The field lists with no value left for `dayId`. */
export function fieldsWithoutDay(doc: PlanningDoc, dayId: string): Pick<PlanningDoc, 'dayFields' | 'trackFields'> {
  return {
    dayFields: doc.dayFields.map((f) => ({ ...f, content: filterEntries(f.content, (d) => d !== dayId) })),
    trackFields: doc.trackFields.map((f) => ({ ...f, content: filterTrackContent(f.content, (d) => d !== dayId) })),
  }
}

/** The Track fields with no value left for `trackId`, on any Day. */
export function fieldsWithoutTrack(doc: PlanningDoc, trackId: string): Pick<PlanningDoc, 'trackFields'> {
  return {
    trackFields: doc.trackFields.map((f) => ({ ...f, content: filterTrackContent(f.content, (_, t) => t !== trackId) })),
  }
}

/** The field lists with every value naming the Responsible or Team `id`
 *  cleared — in fields of that type only: a text field holding the same
 *  string is text, not a reference. */
export function fieldsWithoutRef(
  doc: PlanningDoc,
  type: 'responsible' | 'team',
  id: string,
): Pick<PlanningDoc, 'dayFields' | 'trackFields' | 'planningFields'> {
  const keep = (value: string) => value !== id
  return {
    dayFields: doc.dayFields.map((f) =>
      (f.type === type ? { ...f, content: filterEntries(f.content, (_, v) => keep(v)) } : f)),
    trackFields: doc.trackFields.map((f) =>
      (f.type === type ? { ...f, content: filterTrackContent(f.content, (_, __, v) => keep(v)) } : f)),
    planningFields: doc.planningFields.map((f) => {
      if (f.type !== type || f.content !== id) return f
      const next = { ...f }
      delete next.content
      return next
    }),
  }
}
