// Black-box tests for the picasso/planning document model — the one seam
// everything downstream depends on (spec: .scratch/picasso-document-model/).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  addActivity, addCategory, addDay, addTrack, createEmptyPlanning, moveActivity, removeTrack,
  renameTrack, resizeActivity, setActivityCategory, touchModified,
} from '../src/model.ts'
import { addActivityFromLibrary, addLibraryEntry, computeActivityPrefix } from '../src/model.ts'
import { addResponsible, removeResponsible, renameResponsible, setActivityResponsible } from '../src/model.ts'
import { validatePlanning } from '../src/model.ts'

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

test('an Activity never leaves its Day — a raid is entered as two', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  // the evening half on Monday, the morning half on Tuesday: two ordinary
  // activities, each inside its own Day, each on that Day's own Track
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '20:00', end: '24:00', label: 'Raid — départ',
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '00:00', end: '11:00', label: 'Raid — retour',
  })
  assert.deepEqual(planning.activities.map((a) => [a.dayId, a.start, a.end]), [
    [monday.id, '20:00', '24:00'],
    [tuesday.id, '00:00', '11:00'],
  ])
  // nothing on an Activity points at a second Day
  assert.deepEqual(Object.keys(planning.activities[0]).filter((k) => k.toLowerCase().includes('day')), ['dayId'])
  assert.ok(!JSON.stringify(planning).includes('endDayId'))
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
  moveActivity(planning, id, { dayId: tuesday.id, trackId: tuesday.track1 })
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

test('addResponsible stores a curated person in the document', () => {
  const planning = addResponsible(createEmptyPlanning('Camp'), { initial: 'JG', name: 'Julien Gasser' })
  assert.equal(planning.responsibles.length, 1)
  const person = planning.responsibles[0]
  assert.match(person.id, /^[0-9a-f-]{36}$/i)
  assert.equal(person.initial, 'JG')
  assert.equal(person.name, 'Julien Gasser')
})

test('an Activity can be assigned a Responsible, and unassigned', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  const jg = planning.responsibles[0].id

  // at creation…
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleId: jg,
  })
  const activityId = planning.activities[0].id
  assert.equal(planning.activities[0].responsibleId, jg)

  // …and after the fact, including clearing
  planning = setActivityResponsible(planning, activityId, null)
  assert.equal(planning.activities[0].responsibleId, undefined)
  planning = setActivityResponsible(planning, activityId, jg)
  assert.equal(planning.activities[0].responsibleId, jg)

  // dangling references are refused, as everywhere in the model
  assert.throws(() => setActivityResponsible(planning, activityId, 'nope'), /no Responsible/)
  assert.throws(() => setActivityResponsible(planning, 'nope', jg), /no Activity/)
  assert.throws(
    () => addActivity(planning, {
      dayId: monday.id, trackId: monday.track, start: '11:00', end: '12:00', label: 'X', responsibleId: 'nope',
    }),
    /no Responsible/)
})

test('a Responsible can be added on the fly and assigned in one flow', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Constructions',
  })
  const activityId = planning.activities[0].id

  // mid-assignment, the person isn't in the list yet: add, then reference
  // the id of the entry that was just appended — no detour elsewhere
  planning = addResponsible(planning, { initial: 'ML', name: 'Marie Lefèvre' })
  const fresh = planning.responsibles[planning.responsibles.length - 1]
  planning = setActivityResponsible(planning, activityId, fresh.id)
  assert.equal(planning.activities[0].responsibleId, fresh.id)
  assert.deepEqual(planning.responsibles.map((r) => r.name), ['Marie Lefèvre'])
})

test('renaming a Responsible shows through every referencing Activity', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  const jg = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleId: jg,
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand jeu', responsibleId: jg,
  })

  const renamed = renameResponsible(planning, jg, { initial: 'JuG', name: 'Julien Gasser-Martin' })
  // identity survives; nothing about the person is duplicated onto activities
  assert.deepEqual(renamed.responsibles, [{ id: jg, initial: 'JuG', name: 'Julien Gasser-Martin' }])
  for (const a of renamed.activities) {
    assert.equal(a.responsibleId, jg)
    assert.deepEqual(Object.keys(a).filter((k) => k.includes('name') || k.includes('initial')), [])
    // resolving through the reference yields the NEW name, for both
    assert.equal(renamed.responsibles.find((r) => r.id === a.responsibleId)?.name, 'Julien Gasser-Martin')
  }
  assert.throws(() => renameResponsible(planning, 'nope', { name: 'X' }), /no Responsible/)
})

test('responsible functions never touch their input document', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  const jg = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleId: jg,
  })
  const snapshot = structuredClone(planning)
  addResponsible(planning, { initial: 'ML', name: 'Marie Lefèvre' })
  renameResponsible(planning, jg, { name: 'Autre' })
  setActivityResponsible(planning, planning.activities[0].id, null)
  assert.deepEqual(planning, snapshot)
})

/** A fully populated, well-formed planning: every collection non-empty and
 *  every kind of reference exercised (category, responsible, midnight span). */
function fullCamp() {
  const { doc, monday, tuesday } = campWithCategories()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  const jg = planning.responsibles[0].id
  planning = addLibraryEntry(planning, { label: 'Déjeuner', categoryId: 'repas', defaultDurationMinutes: 45 })
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '12:00', end: '12:45',
    label: 'Déjeuner', categoryId: 'repas', responsibleId: jg,
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '00:00', end: '11:00',
    label: 'Raid — retour', categoryId: 'AC',
  })
  return { doc: planning, monday, tuesday }
}

test('a document produced by the model’s own functions validates clean', () => {
  assert.deepEqual(validatePlanning(createEmptyPlanning('Camp')), { ok: true, problems: [] })
  assert.deepEqual(validatePlanning(fullCamp().doc), { ok: true, problems: [] })
})

test('validatePlanning reports a broken top-level shape, precisely', () => {
  assert.deepEqual(validatePlanning(null), { ok: false, problems: [{ path: '', message: 'not an object' }] })
  assert.equal(validatePlanning([]).ok, false)

  const { grid, ...noGrid } = createEmptyPlanning('Camp')
  const result = validatePlanning({ ...noGrid, format: 'bento/slides', activities: 'nope' })
  assert.equal(result.ok, false)
  // the report names what failed — not a bare boolean
  assert.deepEqual(result.problems.map((p) => p.path).sort(), ['activities', 'format', 'grid'])
  assert.match(result.problems.find((p) => p.path === 'format')!.message, /picasso\/planning/)
})

test('validatePlanning tolerates unknown and newer fields — the format is additive', () => {
  const doc = fullCamp().doc
  const fromANewerApp = {
    ...doc,
    // a future version of the app saved fields this one has never heard of
    version: 7,
    printSettings: { paper: 'A3' },
    grid: { ...doc.grid, zoom: 2, days: doc.grid.days.map((d) => ({ ...d, weather: 'sunny' })) },
    activities: doc.activities.map((a) => ({ ...a, notes: 'ajouté par une version plus récente' })),
    categories: doc.categories.map((c) => ({ ...c, icon: '🔥' })),
  }
  assert.deepEqual(validatePlanning(fromANewerApp), { ok: true, problems: [] })

  // a version that isn't a whole number ≥ 1 is still nonsense
  assert.equal(validatePlanning({ ...doc, version: 0 }).ok, false)
  assert.equal(validatePlanning({ ...doc, version: '2' }).ok, false)
})

test('validatePlanning reports a malformed entry inside a collection', () => {
  const doc = fullCamp().doc
  const broken = {
    ...doc,
    grid: {
      ...doc.grid,
      days: [{ ...doc.grid.days[0], date: 20260701, tracks: [{ id: doc.grid.days[0].tracks[0].id }] },
             doc.grid.days[1]],
    },
    categories: [{ ...doc.categories[0], numbered: 'yes' }, doc.categories[1]],
    responsibles: [{ id: doc.responsibles[0].id, initial: 'JG' }],
    library: [{ ...doc.library[0], defaultDurationMinutes: '45' }],
  }
  const paths = validatePlanning(broken).problems.map((p) => p.path)
  assert.ok(paths.includes('grid.days[0].date'), paths.join(', '))
  assert.ok(paths.includes('grid.days[0].tracks[0].label'), paths.join(', '))
  assert.ok(paths.includes('categories[0].numbered'), paths.join(', '))
  assert.ok(paths.includes('responsibles[0].name'), paths.join(', '))
  assert.ok(paths.includes('library[0].defaultDurationMinutes'), paths.join(', '))
})

test('validatePlanning reports times and dates that no renderer could place', () => {
  const { doc, monday } = fullCamp()
  const bad = {
    ...doc,
    activities: [{ ...doc.activities[0], start: '25:00' }, { ...doc.activities[1], end: 'midi' }],
    grid: { ...doc.grid, startTime: '7h', days: doc.grid.days.map((d) => ({ ...d, date: '01/07/2026' })) },
  }
  const paths = validatePlanning(bad).problems.map((p) => p.path)
  assert.ok(paths.includes('activities[0].start'), paths.join(', '))
  assert.ok(paths.includes('activities[1].end'), paths.join(', '))
  assert.ok(paths.includes('grid.startTime'), paths.join(', '))
  assert.ok(paths.includes('grid.days[0].date'), paths.join(', '))
  assert.equal(monday.id, doc.grid.days[0].id)
})

test('validatePlanning reports duplicate ids within a collection', () => {
  const doc = fullCamp().doc
  const clash = {
    ...doc,
    grid: {
      ...doc.grid,
      days: [doc.grid.days[0], { ...doc.grid.days[1], id: doc.grid.days[0].id }],
    },
    activities: [doc.activities[0], { ...doc.activities[1], id: doc.activities[0].id }],
    responsibles: [doc.responsibles[0], { ...doc.responsibles[0] }],
  }
  const problems = validatePlanning(clash).problems
  assert.equal(validatePlanning(clash).ok, false)
  const paths = problems.map((p) => p.path)
  assert.ok(paths.includes('grid.days[1].id'), paths.join(', '))
  assert.ok(paths.includes('activities[1].id'), paths.join(', '))
  assert.ok(paths.includes('responsibles[1].id'), paths.join(', '))
  assert.match(problems.find((p) => p.path === 'activities[1].id')!.message, /duplicate/i)

  // tracks are per-Day, so the SAME track id on two different Days is fine —
  // it's a duplicate only within one Day's own list
  const [monday, tuesday] = doc.grid.days
  const sharedTrackId = {
    ...doc,
    grid: { ...doc.grid, days: [monday, { ...tuesday, tracks: [...tuesday.tracks, { ...monday.tracks[0] }] }] },
  }
  assert.deepEqual(validatePlanning(sharedTrackId), { ok: true, problems: [] })
  const twiceOnOneDay = {
    ...doc,
    grid: { ...doc.grid, days: [monday, { ...tuesday, tracks: [tuesday.tracks[0], { ...tuesday.tracks[0] }] }] },
  }
  assert.ok(validatePlanning(twiceOnOneDay).problems.some((p) => p.path === 'grid.days[1].tracks[1].id'))
})

test('validatePlanning reports every dangling reference', () => {
  const doc = fullCamp().doc
  const dangling = {
    ...doc,
    activities: [
      { ...doc.activities[0], categoryId: 'disparue', responsibleId: 'parti' },
      { ...doc.activities[1], dayId: 'aucun-jour' },
    ],
    library: [{ ...doc.library[0], categoryId: 'disparue' }],
  }
  const problems = validatePlanning(dangling).problems
  const paths = problems.map((p) => p.path)
  assert.equal(validatePlanning(dangling).ok, false)
  for (const path of [
    'activities[0].categoryId', 'activities[0].responsibleId',
    'activities[1].dayId', 'library[0].categoryId',
  ]) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
  assert.match(problems.find((p) => p.path === 'activities[0].categoryId')!.message, /no Category/)
  assert.match(problems.find((p) => p.path === 'activities[1].dayId')!.message, /no Day/)
})

test('validatePlanning reports a trackId that belongs to another Day', () => {
  const { doc, monday, tuesday } = fullCamp()
  // the track exists in the document — but on Tuesday, and this activity
  // sits on Monday: tracks are per-Day, so the reference is dangling
  const strayTrack = {
    ...doc,
    activities: [{ ...doc.activities[0], dayId: monday.id, trackId: tuesday.track2 }, doc.activities[1]],
  }
  const problem = validatePlanning(strayTrack).problems.find((p) => p.path === 'activities[0].trackId')
  assert.ok(problem, 'expected activities[0].trackId to be reported')
  assert.match(problem.message, /no Track/)

  // an unknown trackId is reported the same way
  assert.ok(validatePlanning({
    ...doc, activities: [{ ...doc.activities[0], trackId: 'inconnu' }],
  }).problems.some((p) => p.path === 'activities[0].trackId'))
})

test('validatePlanning never modifies the document it checks', () => {
  const doc = fullCamp().doc
  const snapshot = structuredClone(doc)
  validatePlanning(doc)
  validatePlanning({ ...doc, activities: [{ ...doc.activities[0], categoryId: 'disparue' }] })
  assert.deepEqual(doc, snapshot)
})

test('validatePlanning checks the theme when there is one', () => {
  const doc = fullCamp().doc
  assert.deepEqual(validatePlanning({ ...doc, theme: { background: '#111', accent: '#e07a00' } }),
    { ok: true, problems: [] })
  assert.equal(validatePlanning({ ...doc, theme: 'sombre' }).ok, false)
  assert.ok(validatePlanning({ ...doc, theme: { color: 7 } }).problems.some((p) => p.path === 'theme.color'))
  // …and `collab` stays opaque: its shape belongs to the sync layer
  assert.deepEqual(validatePlanning({ ...doc, collab: { room: 'x', anything: [1, 2] } }),
    { ok: true, problems: [] })
})

test('validatePlanning reads an explicit null on an optional field as absent', () => {
  const doc = fullCamp().doc
  // a serializer that writes cleared optionals as null (this model deletes
  // them) must not produce a file this build refuses to open
  const withNulls = {
    ...doc,
    activities: doc.activities.map((a) => ({ ...a, categoryId: null, responsibleId: null })),
  }
  assert.deepEqual(validatePlanning(withNulls), { ok: true, problems: [] })
  // a REQUIRED field is still required
  assert.equal(validatePlanning({ ...doc, activities: [{ ...doc.activities[0], label: null }] }).ok, false)
})

test('a duplicate Day id doesn’t make its activities look misplaced', () => {
  const { doc, monday, tuesday } = fullCamp()
  const clash = {
    ...doc,
    grid: { ...doc.grid, days: [doc.grid.days[0], { ...doc.grid.days[1], id: monday.id }] },
  }
  const paths = validatePlanning(clash).problems.map((p) => p.path)
  // the duplicate itself is reported…
  assert.ok(paths.includes('grid.days[1].id'), paths.join(', '))
  // …but no activity is told its Track is missing: both Days now answer to
  // that id, so the second must not shadow the first one's tracks
  assert.deepEqual(paths.filter((p) => p.endsWith('trackId')), [])
  // the Tuesday activity, on the other hand, really is orphaned now — the
  // Day it sat on no longer carries that id
  assert.deepEqual(paths.filter((p) => p.startsWith('activities')), ['activities[1].dayId'])
  assert.equal(tuesday.id, doc.activities[1].dayId)
})

test('removeResponsible drops the person and unassigns their activities', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  planning = addResponsible(planning, { initial: 'ML', name: 'Marie Lefèvre' })
  const [jg, ml] = planning.responsibles.map((r) => r.id)
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleId: jg,
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand jeu', responsibleId: ml,
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '14:00', end: '16:00',
    label: 'Atelier', responsibleId: jg,
  })

  const after = removeResponsible(planning, jg)
  assert.deepEqual(after.responsibles.map((r) => r.initial), ['ML'])
  // every activity that pointed at JG is now simply unassigned — the field
  // is gone, not left holding an id nothing answers to
  assert.deepEqual(after.activities.map((a) => a.responsibleId), [undefined, ml, undefined])
  assert.ok(!('responsibleId' in after.activities[0]))
  // the rest of each activity is untouched
  assert.deepEqual(after.activities[1], planning.activities[1])
  const { responsibleId, ...restOfConstructions } = planning.activities[0]
  assert.deepEqual(after.activities[0], restOfConstructions)

  // the result is a document the model itself considers valid — which is
  // exactly what leaving the dangling ids behind would have cost us
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
  assert.throws(() => removeResponsible(planning, 'nope'), /no Responsible/)
})

test('removeResponsible never touches its input document', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { initial: 'JG', name: 'Julien Gasser' })
  const jg = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleId: jg,
  })
  const snapshot = structuredClone(planning)
  removeResponsible(planning, jg)
  assert.deepEqual(planning, snapshot)
})

test('an Activity must end after it starts — at creation, on move, on resize', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  const place = { dayId: monday.id, trackId: monday.track, label: 'Constructions' }

  // inverted, and zero-length: neither is a thing that can be on a grid
  assert.throws(() => addActivity(doc, { ...place, start: '20:00', end: '11:00' }), /after/)
  assert.throws(() => addActivity(doc, { ...place, start: '10:00', end: '10:00' }), /after/)

  const planning = addActivity(doc, { ...place, start: '09:00', end: '10:30' })
  const id = planning.activities[0].id
  // dragging an edge past the other one
  assert.throws(() => resizeActivity(planning, id, { end: '08:00' }), /after/)
  assert.throws(() => resizeActivity(planning, id, { start: '11:00' }), /after/)
  // …and a move that retimes, judged on the RESULT, like its other checks
  assert.throws(() => moveActivity(planning, id, { start: '23:00' }), /after/)
  assert.throws(
    () => moveActivity(planning, id, { dayId: tuesday.id, trackId: tuesday.track1, start: '12:00', end: '11:00' }),
    /after/)

  // the refused edits changed nothing
  assert.deepEqual(planning.activities[0], { ...planning.activities[0], start: '09:00', end: '10:30' })
  // an activity running to midnight is still fine
  assert.equal(resizeActivity(planning, id, { end: '24:00' }).activities[0].end, '24:00')
})

test('validatePlanning reports an Activity that ends before it starts', () => {
  const doc = fullCamp().doc
  const backwards = {
    ...doc,
    activities: [{ ...doc.activities[0], start: '20:00', end: '11:00' }, doc.activities[1]],
  }
  const problem = validatePlanning(backwards).problems.find((p) => p.path === 'activities[0].end')
  assert.ok(problem, 'expected activities[0].end to be reported')
  assert.match(problem.message, /after/)
  assert.match(problem.message, /20:00/)

  // a zero-length activity is reported too
  assert.ok(validatePlanning({
    ...doc, activities: [{ ...doc.activities[0], start: '12:00', end: '12:00' }],
  }).problems.some((p) => p.path === 'activities[0].end'))

  // a garbage time is reported for its shape ONCE, not also as an ordering
  // problem — there's nothing left to compare
  assert.deepEqual(
    validatePlanning({ ...doc, activities: [{ ...doc.activities[0], end: 'midi' }] })
      .problems.filter((p) => p.path.startsWith('activities[0]')).length,
    1)
})

test('touchModified stamps the save time and changes nothing else', () => {
  const { doc, monday } = twoDayCamp()
  const planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Constructions',
  })
  const stamped = touchModified(planning, '2026-07-01T14:30:00.000Z')
  assert.equal(stamped.modified, '2026-07-01T14:30:00.000Z')
  // everything else is the same document, to the byte
  assert.deepEqual({ ...stamped, modified: planning.modified }, planning)

  // pure, like every other mutation here
  const snapshot = structuredClone(planning)
  touchModified(planning, '2027-01-01T00:00:00.000Z')
  assert.deepEqual(planning, snapshot)
})
