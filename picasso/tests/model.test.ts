// Black-box tests for the picasso/planning document model — the one seam
// everything downstream depends on (spec: .scratch/picasso-document-model/).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { addDay, addTrack, createEmptyPlanning, removeTrack, renameTrack } from '../src/model.ts'

test('createEmptyPlanning returns a picasso/planning envelope', () => {
  const doc = createEmptyPlanning('Camp d’été 2026')
  assert.equal(doc.title, 'Camp d’été 2026')
  assert.equal(doc.format, 'picasso/planning')
  assert.equal(doc.version, 1)
  assert.match(doc.docId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  // `modified` is a parseable timestamp
  assert.ok(Number.isFinite(Date.parse(doc.modified)))
})

test('an empty planning starts with a default grid and empty collections', () => {
  const doc = createEmptyPlanning('WE de juin')
  // grid bounds and drag snap step from docs/format.md's draft
  assert.equal(doc.grid.startTime, '07:00')
  assert.equal(doc.grid.endTime, '23:00')
  assert.equal(doc.grid.slotMinutes, 15)
  assert.deepEqual(doc.grid.days, [])
  assert.deepEqual(doc.activities, [])
  assert.deepEqual(doc.categories, [])
  assert.deepEqual(doc.library, [])
  assert.deepEqual(doc.responsibles, [])
})

test('every created planning gets a fresh docId', () => {
  const a = createEmptyPlanning('Un')
  const b = createEmptyPlanning('Deux')
  assert.notEqual(a.docId, b.docId)
})

test('a planning round-trips through JSON unchanged', () => {
  const doc = createEmptyPlanning('Camp')
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc)
})

test('addDay adds a Day with a date, a label, a fresh id and no tracks', () => {
  const doc = addDay(createEmptyPlanning('Camp'), { date: '2026-07-01', label: 'Lundi — rando' })
  assert.equal(doc.grid.days.length, 1)
  const day = doc.grid.days[0]
  assert.equal(day.date, '2026-07-01')
  assert.equal(day.label, 'Lundi — rando')
  assert.match(day.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  assert.deepEqual(day.tracks, [])
})

test('days keep their insertion order — the order IS the day ordinal', () => {
  let doc = createEmptyPlanning('Camp')
  doc = addDay(doc, { date: '2026-07-01', label: 'Lundi' })
  doc = addDay(doc, { date: '2026-07-02', label: 'Mardi' })
  doc = addDay(doc, { date: '2026-06-30', label: 'Veille (ajoutée après)' })
  assert.deepEqual(doc.grid.days.map((d) => d.label), ['Lundi', 'Mardi', 'Veille (ajoutée après)'])
  // ids are distinct across days
  assert.equal(new Set(doc.grid.days.map((d) => d.id)).size, 3)
})

test('addTrack adds a Track with a fresh id to the named Day only', () => {
  let doc = createEmptyPlanning('Camp')
  doc = addDay(doc, { date: '2026-07-01', label: 'Lundi — rando' })
  doc = addDay(doc, { date: '2026-07-02', label: 'Mardi — camp de base' })
  const [monday, tuesday] = doc.grid.days
  doc = addTrack(doc, tuesday.id, { label: '1B' })
  const after = doc.grid.days
  assert.deepEqual(after[1].tracks.map((t) => t.label), ['1B'])
  assert.match(after[1].tracks[0].id, /^[0-9a-f-]{36}$/i)
  // the other Day's tracks are untouched
  assert.deepEqual(after[0], monday)
})

test('renameTrack changes that label and nothing else', () => {
  let doc = addDay(createEmptyPlanning('Camp'), { date: '2026-07-02', label: 'Mardi' })
  const dayId = doc.grid.days[0].id
  doc = addTrack(doc, dayId, { label: '1B' })
  doc = addTrack(doc, dayId, { label: '2B' })
  const trackId = doc.grid.days[0].tracks[0].id
  const renamed = renameTrack(doc, dayId, trackId, 'Louveteaux')
  assert.deepEqual(renamed.grid.days[0].tracks.map((t) => t.label), ['Louveteaux', '2B'])
  // identity survives the rename; the sibling track is untouched
  assert.equal(renamed.grid.days[0].tracks[0].id, trackId)
  assert.deepEqual(renamed.grid.days[0].tracks[1], doc.grid.days[0].tracks[1])
})

test('removeTrack removes from its Day only', () => {
  let doc = createEmptyPlanning('Camp')
  doc = addDay(doc, { date: '2026-07-01', label: 'Lundi' })
  doc = addDay(doc, { date: '2026-07-02', label: 'Mardi' })
  const [monday, tuesday] = doc.grid.days
  doc = addTrack(doc, monday.id, { label: 'Tout le camp' })
  doc = addTrack(doc, tuesday.id, { label: '1B' })
  const mondayTrackId = doc.grid.days[0].tracks[0].id
  const after = removeTrack(doc, monday.id, mondayTrackId)
  assert.deepEqual(after.grid.days[0].tracks, [])
  assert.deepEqual(after.grid.days[1], doc.grid.days[1])
})

test('track operations on a missing Day or Track throw instead of no-oping', () => {
  let doc = addDay(createEmptyPlanning('Camp'), { date: '2026-07-01', label: 'Lundi' })
  const dayId = doc.grid.days[0].id
  doc = addTrack(doc, dayId, { label: '1B' })
  assert.throws(() => addTrack(doc, 'nope', { label: 'X' }), /no Day/)
  assert.throws(() => renameTrack(doc, 'nope', doc.grid.days[0].tracks[0].id, 'X'), /no Day/)
  assert.throws(() => renameTrack(doc, dayId, 'nope', 'X'), /no Track/)
  assert.throws(() => removeTrack(doc, dayId, 'nope'), /no Track/)
})

test('day and track mutations never touch their input document', () => {
  let doc = addDay(createEmptyPlanning('Camp'), { date: '2026-07-01', label: 'Lundi' })
  doc = addTrack(doc, doc.grid.days[0].id, { label: '1B' })
  const dayId = doc.grid.days[0].id
  const trackId = doc.grid.days[0].tracks[0].id
  const snapshot = structuredClone(doc)
  addDay(doc, { date: '2026-07-02', label: 'Mardi' })
  addTrack(doc, dayId, { label: '2B' })
  renameTrack(doc, dayId, trackId, 'Renommé')
  removeTrack(doc, dayId, trackId)
  assert.deepEqual(doc, snapshot)
})
