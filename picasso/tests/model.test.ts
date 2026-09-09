// Black-box tests for the picasso/planning document model — the one seam
// everything downstream depends on (spec: .scratch/picasso-document-model/).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  addActivity, addCategory, addDay, addTrack, createEmptyPlanning, moveActivity, removeTrack,
  renameTrack, resizeActivity, setActivityCategory,
} from '../src/model.ts'
import { addActivityFromLibrary, addLibraryEntry, computeActivityPrefix } from '../src/model.ts'

/** twoDayCamp + the AC (numbered) and repas (plain) categories. */
function campWithCategories() {
  const camp = twoDayCamp()
  let doc = addCategory(camp.doc, { id: 'AC', label: 'Activité créative', color: '#e07a00', numbered: true })
  doc = addCategory(doc, { id: 'repas', label: 'Repas', color: '#5b8c2a', numbered: false })
  return { ...camp, doc }
}

/** Two days ("Lundi" 1 track, "Mardi" 2 tracks) — the shape most activity
 *  tests need. Returns the doc plus the ids the assertions address. */
function twoDayCamp() {
  let doc = createEmptyPlanning('Camp')
  doc = addDay(doc, { date: '2026-07-01', label: 'Lundi' })
  doc = addDay(doc, { date: '2026-07-02', label: 'Mardi' })
  doc = addTrack(doc, doc.grid.days[0].id, { label: 'Tout le camp' })
  doc = addTrack(doc, doc.grid.days[1].id, { label: '1B' })
  doc = addTrack(doc, doc.grid.days[1].id, { label: '2B' })
  const [monday, tuesday] = doc.grid.days
  return {
    doc,
    monday: { id: monday.id, track: monday.tracks[0].id },
    tuesday: { id: tuesday.id, track1: tuesday.tracks[0].id, track2: tuesday.tracks[1].id },
  }
}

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

test('addActivity places an Activity on an existing Day’s Track', () => {
  const { doc, tuesday } = twoDayCamp()
  const after = addActivity(doc, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '09:00', end: '10:30', label: 'Constructions',
  })
  assert.equal(after.activities.length, 1)
  const a = after.activities[0]
  assert.match(a.id, /^[0-9a-f-]{36}$/i)
  assert.equal(a.dayId, tuesday.id)
  assert.equal(a.trackId, tuesday.track1)
  assert.equal(a.start, '09:00')
  assert.equal(a.end, '10:30')
  assert.equal(a.label, 'Constructions')
  assert.equal(a.endDayId, undefined)
})

test('addActivity refuses a missing Day, and a Track from another Day', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  assert.throws(
    () => addActivity(doc, { dayId: 'nope', trackId: monday.track, start: '09:00', end: '10:00', label: 'X' }),
    /no Day/)
  // the track exists — but on Monday, not Tuesday: tracks are per-Day
  assert.throws(
    () => addActivity(doc, { dayId: tuesday.id, trackId: monday.track, start: '09:00', end: '10:00', label: 'X' }),
    /no Track/)
})

test('two overlapping Activities on the same Track are accepted', () => {
  const { doc, monday } = twoDayCamp()
  let after = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '14:00', end: '16:00', label: 'Grand jeu',
  })
  // same track, fully inside the first activity's slot: a parallel option
  after = addActivity(after, {
    dayId: monday.id, trackId: monday.track, start: '14:30', end: '15:30', label: 'Atelier calme',
  })
  assert.deepEqual(after.activities.map((a) => a.label), ['Grand jeu', 'Atelier calme'])
})

test('an Activity can span past midnight into another Day via endDayId', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  const after = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '20:00', end: '11:00',
    endDayId: tuesday.id, label: 'Raid',
  })
  assert.equal(after.activities[0].endDayId, tuesday.id)
  // an endDayId must be a real Day
  assert.throws(
    () => addActivity(doc, {
      dayId: monday.id, trackId: monday.track, start: '20:00', end: '11:00',
      endDayId: 'nope', label: 'Raid',
    }),
    /no Day/)
})

test('moveActivity can retime, change Track, and change Day — id survives', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Constructions',
  })
  const id = planning.activities[0].id

  // retime within the same track
  planning = moveActivity(planning, id, { start: '10:00', end: '11:30' })
  assert.deepEqual(
    [planning.activities[0].start, planning.activities[0].end], ['10:00', '11:30'])

  // move to another Day's track (both refs updated together)
  planning = moveActivity(planning, id, { dayId: tuesday.id, trackId: tuesday.track2 })
  const moved = planning.activities[0]
  assert.equal(moved.id, id)
  assert.equal(moved.dayId, tuesday.id)
  assert.equal(moved.trackId, tuesday.track2)
  assert.equal(moved.label, 'Constructions')

  // changing Day without a valid Track for it is refused — the old track
  // belongs to Monday, and tracks are per-Day
  assert.throws(() => moveActivity(planning, id, { dayId: monday.id }), /no Track/)
  assert.throws(() => moveActivity(planning, 'nope', { start: '10:00' }), /no Activity/)
})

test('resizeActivity changes start and/or end, nothing else', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Constructions',
  })
  const before = planning.activities[0]
  planning = resizeActivity(planning, before.id, { end: '11:00' })
  assert.deepEqual(planning.activities[0], { ...before, end: '11:00' })
  planning = resizeActivity(planning, before.id, { start: '08:30', end: '09:30' })
  assert.deepEqual(planning.activities[0], { ...before, start: '08:30', end: '09:30' })
  assert.throws(() => resizeActivity(planning, 'nope', { end: '12:00' }), /no Activity/)
})

test('activity mutations never touch their input document', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  const planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Constructions',
  })
  const id = planning.activities[0].id
  const snapshot = structuredClone(planning)
  addActivity(planning, { dayId: monday.id, trackId: monday.track, start: '11:00', end: '12:00', label: 'X' })
  moveActivity(planning, id, { dayId: tuesday.id, trackId: tuesday.track1, endDayId: tuesday.id })
  resizeActivity(planning, id, { start: '08:00' })
  assert.deepEqual(planning, snapshot)
})

test('addLibraryEntry stores a preset inside the document', () => {
  const { doc } = campWithCategories()
  const planning = addLibraryEntry(doc, {
    label: 'Constructions', categoryId: 'AC', defaultDurationMinutes: 90,
  })
  assert.equal(planning.library.length, 1)
  const entry = planning.library[0]
  assert.match(entry.id, /^[0-9a-f-]{36}$/i)
  assert.equal(entry.label, 'Constructions')
  assert.equal(entry.categoryId, 'AC')
  assert.equal(entry.defaultDurationMinutes, 90)
  // a preset's default Category must exist
  assert.throws(
    () => addLibraryEntry(doc, { label: 'X', categoryId: 'nope', defaultDurationMinutes: 30 }),
    /no Category/)
})

test('addActivityFromLibrary prefills label, duration and Category', () => {
  const { doc, tuesday } = campWithCategories()
  let planning = addLibraryEntry(doc, {
    label: 'Constructions', categoryId: 'AC', defaultDurationMinutes: 90,
  })
  const entryId = planning.library[0].id
  planning = addActivityFromLibrary(planning, entryId, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '09:00',
  })
  const a = planning.activities[0]
  assert.equal(a.label, 'Constructions')
  assert.equal(a.categoryId, 'AC')
  assert.equal(a.start, '09:00')
  assert.equal(a.end, '10:30') // 90 minutes after start
  assert.match(a.id, /^[0-9a-f-]{36}$/i)

  // it is a NORMAL activity — no remaining tie to the entry: it can be
  // moved, resized and recategorized like any hand-made one
  let edited = resizeActivity(planning, a.id, { end: '11:00' })
  edited = setActivityCategory(edited, a.id, 'repas')
  assert.equal(edited.activities[0].end, '11:00')
  assert.equal(edited.activities[0].categoryId, 'repas')
  assert.deepEqual(edited.library, planning.library) // the preset is untouched

  assert.throws(
    () => addActivityFromLibrary(planning, 'nope', { dayId: tuesday.id, trackId: tuesday.track1, start: '09:00' }),
    /no LibraryEntry/)
  // a prefill that would run past 24:00 is refused, not wrapped
  assert.throws(
    () => addActivityFromLibrary(planning, entryId, { dayId: tuesday.id, trackId: tuesday.track1, start: '23:00' }),
    /24:00/)
})

test('category functions never touch their input document', () => {
  const { doc, monday } = campWithCategories()
  const planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:00',
    label: 'Fanions', categoryId: 'AC',
  })
  const snapshot = structuredClone(planning)
  addCategory(planning, { id: 'VC', label: 'Veillée', color: '#334', numbered: true })
  setActivityCategory(planning, planning.activities[0].id, 'repas')
  computeActivityPrefix(planning, planning.activities[0].id)
  assert.deepEqual(planning, snapshot)
})

test('library functions never touch their input document', () => {
  const { doc, monday } = campWithCategories()
  const planning = addLibraryEntry(doc, { label: 'Déjeuner', categoryId: 'repas', defaultDurationMinutes: 45 })
  const snapshot = structuredClone(planning)
  addLibraryEntry(planning, { label: 'Veillée', categoryId: 'AC', defaultDurationMinutes: 120 })
  addActivityFromLibrary(planning, planning.library[0].id, {
    dayId: monday.id, trackId: monday.track, start: '12:00',
  })
  assert.deepEqual(planning, snapshot)
})

test('a Category can be added and assigned to an Activity', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addCategory(doc, { id: 'AC', label: 'Activité créative', color: '#e07a00', numbered: true })
  assert.deepEqual(planning.categories, [
    { id: 'AC', label: 'Activité créative', color: '#e07a00', numbered: true },
  ])

  // at creation…
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', categoryId: 'AC',
  })
  assert.equal(planning.activities[0].categoryId, 'AC')

  // …and after the fact, including clearing
  planning = setActivityCategory(planning, planning.activities[0].id, null)
  assert.equal(planning.activities[0].categoryId, undefined)
  planning = setActivityCategory(planning, planning.activities[0].id, 'AC')
  assert.equal(planning.activities[0].categoryId, 'AC')

  // dangling or duplicate ids are refused, as everywhere in the model
  assert.throws(() => setActivityCategory(planning, planning.activities[0].id, 'nope'), /no Category/)
  assert.throws(
    () => addActivity(planning, {
      dayId: monday.id, trackId: monday.track, start: '11:00', end: '12:00', label: 'X', categoryId: 'nope',
    }),
    /no Category/)
  assert.throws(
    () => addCategory(planning, { id: 'AC', label: 'Doublon', color: '#000', numbered: true }),
    /already/)
})

test('computeActivityPrefix numbers by day ordinal and start order, live', () => {
  const { doc, monday, tuesday } = campWithCategories()
  // Tuesday's ACs added OUT of chronological order — the number must come
  // from start times, not insertion
  let planning = addActivity(doc, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand bricolage', categoryId: 'AC',
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '09:00', end: '10:30',
    label: 'Constructions', categoryId: 'AC',
  })
  // an AC on Monday too: its own day, its own sequence
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '10:00', end: '11:00',
    label: 'Fanions', categoryId: 'AC',
  })
  const [afternoon, morning, mondayAc] = planning.activities
  assert.equal(computeActivityPrefix(planning, mondayAc.id), 'AC 1.1')
  assert.equal(computeActivityPrefix(planning, morning.id), 'AC 2.1')
  assert.equal(computeActivityPrefix(planning, afternoon.id), 'AC 2.2')

  // moving the morning one after the afternoon one renumbers both — nothing
  // is stored, so nothing can go stale
  const moved = moveActivity(planning, morning.id, { start: '17:00', end: '18:30' })
  assert.equal(computeActivityPrefix(moved, afternoon.id), 'AC 2.1')
  assert.equal(computeActivityPrefix(moved, morning.id), 'AC 2.2')

  // the prefix text exists nowhere in the serialized document
  assert.ok(!JSON.stringify(moved).includes('AC 2.'))
})

test('computeActivityPrefix is null for plain categories and uncategorized activities', () => {
  const { doc, monday } = campWithCategories()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '12:00', end: '13:00',
    label: 'Déjeuner', categoryId: 'repas',
  })
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '13:00', end: '14:00', label: 'Temps libre',
  })
  assert.equal(computeActivityPrefix(planning, planning.activities[0].id), null)
  assert.equal(computeActivityPrefix(planning, planning.activities[1].id), null)
  assert.throws(() => computeActivityPrefix(planning, 'nope'), /no Activity/)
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
