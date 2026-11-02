// Black-box tests for the header slice's five model additions (notes 268):
// retyping a field, moving a field, inserting a Track, reordering Tracks,
// adding a Day at the beginning. Public API only.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  addActivity, addCategory, addHeaderField, addResponsible, addTeam, addTrack, createPlanning, dateOfDay,
  headerFieldValueCount, insertDayAtStart, computeActivityPrefix, moveHeaderField, moveTrack, removeDay,
  removeResponsible, removeTeam, removeTrack, setDayFieldValue, setHeaderFieldType, setPlanningFieldValue,
  setTrackFieldValue, validatePlanning,
} from '../src/model.ts'

function camp() {
  let doc = createPlanning('Camp', { dayCount: 3, startDate: '2026-07-01' })
  doc = addTrack(doc, { label: 'B' })
  doc = addTrack(doc, { label: 'C' })
  return doc
}

test('retyping a field drops its values and the count is readable before and after', () => {
  let doc = camp()
  const [d0, d1] = doc.days
  doc = addHeaderField(doc, 'day', { name: 'Chef', type: 'text' })
  const dayField = doc.dayFields[0].id
  doc = setDayFieldValue(doc, dayField, d0.id, 'Marion')
  doc = setDayFieldValue(doc, dayField, d1.id, 'Paul')
  doc = addHeaderField(doc, 'track', { name: 'Équipe', type: 'text' })
  const trackField = doc.trackFields[0].id
  doc = setTrackFieldValue(doc, trackField, d0.id, doc.tracks[0].id, 'x')
  doc = addHeaderField(doc, 'planning', { name: 'Lieu', type: 'text' })
  const planningField = doc.planningFields[0].id
  doc = setPlanningFieldValue(doc, planningField, 'Vercors')

  assert.equal(headerFieldValueCount(doc, dayField), 2)
  assert.equal(headerFieldValueCount(doc, trackField), 1)
  assert.equal(headerFieldValueCount(doc, planningField), 1)

  const retyped = setHeaderFieldType(doc, dayField, 'responsible')
  assert.equal(retyped.dayFields[0].type, 'responsible')
  assert.deepEqual(retyped.dayFields[0].content, {})
  assert.equal(retyped.dayFields[0].id, dayField)
  assert.equal(retyped.dayFields[0].name, 'Chef')
  assert.equal(headerFieldValueCount(retyped, dayField), 0)
  assert.deepEqual(validatePlanning(retyped), { ok: true, problems: [] })

  assert.deepEqual(setHeaderFieldType(doc, trackField, 'team').trackFields[0].content, {})
  const p = setHeaderFieldType(doc, planningField, 'team').planningFields[0]
  assert.equal(p.type, 'team')
  assert.equal('content' in p, false)
  // pure
  assert.equal(doc.dayFields[0].type, 'text')
  assert.equal(headerFieldValueCount(doc, dayField), 2)
  assert.throws(() => setHeaderFieldType(doc, 'nope', 'team'), /no header field/)
  assert.throws(() => setHeaderFieldType(doc, dayField, 'nope' as never), /no field type/)
})

test('retyping to the same type changes nothing', () => {
  let doc = camp()
  doc = addHeaderField(doc, 'day', { name: 'Chef', type: 'text' })
  doc = setDayFieldValue(doc, doc.dayFields[0].id, doc.days[0].id, 'Marion')
  assert.deepEqual(setHeaderFieldType(doc, doc.dayFields[0].id, 'text'), doc)
})

test('a field moves up and down within its own list, and stops at the ends', () => {
  let doc = camp()
  for (const name of ['a', 'b', 'c']) doc = addHeaderField(doc, 'day', { name, type: 'text' })
  doc = addHeaderField(doc, 'track', { name: 't1', type: 'text' })
  doc = addHeaderField(doc, 'track', { name: 't2', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'p1', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'p2', type: 'text' })
  const names = (d: typeof doc) => [d.dayFields, d.trackFields, d.planningFields].map((l) => l.map((f) => f.name).join(''))
  const [a, , c] = doc.dayFields.map((f) => f.id)

  assert.deepEqual(names(moveHeaderField(doc, c, -1)), ['acb', 't1t2', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, a, 1)), ['bac', 't1t2', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, a, -1)), ['abc', 't1t2', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, c, 1)), ['abc', 't1t2', 'p1p2'])
  // a Day field never reaches the Track fields, nor the other way round
  assert.deepEqual(names(moveHeaderField(doc, doc.trackFields[0].id, -1)), ['abc', 't1t2', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, doc.trackFields[0].id, 1)), ['abc', 't2t1', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, c, 1)), ['abc', 't1t2', 'p1p2'])
  assert.deepEqual(names(moveHeaderField(doc, doc.planningFields[1].id, -1)), ['abc', 't1t2', 'p2p1'])
  // values and ids go with the field
  const withValue = setDayFieldValue(doc, c, doc.days[0].id, 'x')
  assert.deepEqual(moveHeaderField(withValue, c, -1).dayFields[1].content, { [doc.days[0].id]: 'x' })
  assert.throws(() => moveHeaderField(doc, 'nope', 1), /no header field/)
})

test('addTrack inserts at a position, and appends without one', () => {
  const doc = camp()
  const labels = (d: typeof doc) => d.tracks.map((t) => t.label).join('')
  assert.equal(labels(addTrack(doc, { label: 'X' })), `${labels(doc)}X`)
  assert.equal(labels(addTrack(doc, { label: 'X' }, 0)), `X${labels(doc)}`)
  assert.deepEqual(addTrack(doc, { label: 'X' }, 1).tracks.map((t) => t.label), [doc.tracks[0].label, 'X', 'B', 'C'])
  assert.equal(labels(addTrack(doc, { label: 'X' }, doc.tracks.length)), `${labels(doc)}X`)
  assert.equal(addTrack(doc, { label: 'X' }, 1).tracks[1].label, 'X')
  for (const bad of [-1, doc.tracks.length + 1, 1.5, NaN]) {
    assert.throws(() => addTrack(doc, { label: 'X' }, bad), /no position/)
  }
})

test('Tracks reorder and every activity stays on its Track', () => {
  let doc = camp()
  const [a, b, c] = doc.tracks.map((t) => t.id)
  doc = addActivity(doc, { dayId: doc.days[0].id, trackId: b, start: '09:00', end: '10:00', label: 'on B' })
  const before = doc.activities
  const order = (d: typeof doc) => d.tracks.map((t) => t.id)
  assert.deepEqual(order(moveTrack(doc, a, 2)), [b, c, a])
  assert.deepEqual(order(moveTrack(doc, c, 0)), [c, a, b])
  assert.deepEqual(order(moveTrack(doc, b, 1)), [a, b, c])
  const moved = moveTrack(doc, a, 2)
  assert.deepEqual(moved.activities, before)
  assert.equal(moved.tracks.find((t) => t.id === a)!.label, doc.tracks[0].label)
  assert.deepEqual(order(doc), [a, b, c])
  assert.throws(() => moveTrack(doc, a, 3), /no position/)
  assert.throws(() => moveTrack(doc, a, -1), /no position/)
  assert.throws(() => moveTrack(doc, 'nope', 0), /no Track/)
  assert.deepEqual(validatePlanning(moved), { ok: true, problems: [] })
})

test('a Day added at the beginning keeps every existing Day on its date, in one call', () => {
  const doc = camp()
  const next = insertDayAtStart(doc)
  assert.equal(next.days.length, doc.days.length + 1)
  assert.deepEqual(next.days.slice(1), doc.days)
  assert.equal(next.startDate, '2026-06-30')
  for (const d of doc.days) assert.equal(dateOfDay(next, d.id), dateOfDay(doc, d.id))
  assert.equal(dateOfDay(next, next.days[0].id), '2026-06-30')
  assert.equal(doc.startDate, '2026-07-01')
  assert.equal(insertDayAtStart({ ...doc, startDate: '2026-03-01' }).startDate, '2026-02-28')
})

test('a Day added at the beginning of an undated planning invents no start date', () => {
  const doc = createPlanning('Camp', { dayCount: 2 })
  const next = insertDayAtStart(doc)
  assert.equal(next.days.length, 3)
  assert.equal('startDate' in next, false)
})

test('a Category anchored on the old first Day still counts from it', () => {
  let doc = camp()
  const first = doc.days[0].id
  doc = addCategory(doc, { id: 'ac', name: 'AC', color: '#e07a00', prefix: 'AC',
    numbering: { strategy: 'day-number', scope: 'day', anchorDayId: first } })
  doc = addActivity(doc, { dayId: first, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'one', categoryId: 'ac' })
  doc = addActivity(doc, { dayId: doc.days[1].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'two', categoryId: 'ac' })
  const [one, two] = doc.activities.map((a) => a.id)
  const before = [computeActivityPrefix(doc, one), computeActivityPrefix(doc, two)]
  let next = insertDayAtStart(doc)
  assert.deepEqual([computeActivityPrefix(next, one), computeActivityPrefix(next, two)], before)
  next = addActivity(next, { dayId: next.days[0].id, trackId: next.tracks[0].id, start: '09:00', end: '10:00', label: 'pre', categoryId: 'ac' })
  const pre = next.activities[next.activities.length - 1].id
  assert.match(computeActivityPrefix(next, pre)!, /^AC -1/)
})

test('every cascade still leaves no value behind in any field', () => {
  let doc = camp()
  doc = addResponsible(doc, { abbrev: 'MA', name: 'Marion' })
  doc = addTeam(doc, { name: 'Loups' })
  const [r] = doc.responsibles.map((x) => x.id)
  const [t] = doc.teams.map((x) => x.id)
  doc = addHeaderField(doc, 'day', { name: 'Chef', type: 'responsible' })
  doc = addHeaderField(doc, 'track', { name: 'Équipe', type: 'team' })
  doc = addHeaderField(doc, 'planning', { name: 'Resp', type: 'responsible' })
  const [dayF, trackF, planF] = [doc.dayFields[0].id, doc.trackFields[0].id, doc.planningFields[0].id]
  const day = doc.days[1].id
  const track = doc.tracks[1].id
  doc = setDayFieldValue(doc, dayF, day, r)
  doc = setTrackFieldValue(doc, trackF, day, track, t)
  doc = setPlanningFieldValue(doc, planF, r)
  const count = (d: typeof doc) => [dayF, trackF, planF].reduce((n, f) => n + headerFieldValueCount(d, f), 0)
  assert.equal(count(doc), 3)
  assert.equal(count(removeDay(doc, day)), 1)
  assert.equal(headerFieldValueCount(removeTrack(doc, track), trackF), 0)
  assert.equal(headerFieldValueCount(removeResponsible(doc, r), dayF) + headerFieldValueCount(removeResponsible(doc, r), planF), 0)
  assert.equal(headerFieldValueCount(removeTeam(doc, t), trackF), 0)
  // and a reordered, retyped, extended document stays valid
  const edited = insertDayAtStart(moveTrack(addTrack(moveHeaderField(doc, dayF, 1), { label: 'Z' }, 0), track, 0))
  assert.deepEqual(validatePlanning(edited), { ok: true, problems: [] })
})
