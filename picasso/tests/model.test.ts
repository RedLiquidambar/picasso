// Black-box tests for the picasso/planning document model — the one seam
// everything downstream depends on (specs: .scratch/picasso-document-model/,
// then .scratch/picasso-flexible-model/ for the reshaped skeleton).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  addActivity, addCategory, addTrack, copyActivity, createPlanning, moveActivity, removeActivity, removeTrack,
  renameTrack, resizeActivity, setActivityCategory, setActivityLabel, touchModified, updateCategory,
} from '../src/model.ts'
import { dateOfDay, hideTrack, insertDay, removeDay, setStartDate, showTrack, visibleTracks } from '../src/model.ts'
import { addActivityFromLibrary, addLibraryEntry, computeActivityPrefix } from '../src/model.ts'
import { addResponsible, removeResponsible, renameResponsible, setActivityResponsible, setResponsibleMembers } from '../src/model.ts'
import { addTeam, removeTeam, renameTeam, setActivityTeam } from '../src/model.ts'
import {
  addHeaderField, removeHeaderField, renameHeaderField, setDayFieldValue, setPlanningFieldValue, setTrackFieldValue,
} from '../src/model.ts'
import { validatePlanning } from '../src/model.ts'
import type { Numbering, NumberingScope, NumberingStrategy } from '../src/model.ts'

/** twoDayCamp + the `ac` (numbered per Day, shown "AC") and `repas` (no
 *  number) categories. */
function campWithCategories() {
  const camp = twoDayCamp()
  let doc = addCategory(camp.doc, {
    id: 'ac', name: 'Activité créative', color: '#e07a00', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'day' },
  })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#5b8c2a' })
  return { ...camp, doc }
}

/** Two dated days and two camp Tracks (1B, 2B) — the shape most activity
 *  tests need. Returns the doc plus the ids the assertions address. */
function twoDayCamp() {
  let doc = createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
  doc = renameTrack(doc, doc.tracks[0].id, '1B')
  doc = addTrack(doc, { label: '2B' })
  const [monday, tuesday] = doc.days
  const [track1, track2] = doc.tracks.map((t) => t.id)
  return {
    doc, track1, track2,
    // the old per-Day spelling, kept so activity tests read naturally: Monday
    // and Tuesday see the same camp Tracks now
    monday: { id: monday.id, track: track1 },
    tuesday: { id: tuesday.id, track1, track2 },
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

test('createPlanning returns a picasso/planning envelope', () => {
  const doc = createPlanning('Camp d’été 2026', { dayCount: 1 })
  assert.equal(doc.title, 'Camp d’été 2026')
  assert.equal(doc.format, 'picasso/planning')
  assert.equal(doc.version, 3)
  assert.match(doc.docId, UUID)
  // `modified` is a parseable timestamp
  assert.ok(Number.isFinite(Date.parse(doc.modified)))
})

test('a new planning has its Days, one unnamed Track, a default grid and nothing else', () => {
  const doc = createPlanning('WE de juin', { dayCount: 3 })
  // grid bounds and drag snap step from docs/format.md's draft
  assert.deepEqual(doc.grid, { startTime: '07:00', endTime: '23:00', slotMinutes: 15 })
  assert.equal(doc.days.length, 3)
  for (const day of doc.days) {
    // a Day is its identity and nothing more: no date, no label, no tracks
    assert.deepEqual(Object.keys(day), ['id'])
    assert.match(day.id, UUID)
  }
  assert.equal(new Set(doc.days.map((d) => d.id)).size, 3)
  // there is always somewhere to place an activity, and it needs no name
  assert.equal(doc.tracks.length, 1)
  assert.equal(doc.tracks[0].label, '')
  assert.match(doc.tracks[0].id, UUID)
  assert.deepEqual(doc.activities, [])
  assert.deepEqual(doc.categories, [])
  assert.deepEqual(doc.library, [])
  assert.deepEqual(doc.responsibles, [])
  assert.deepEqual(doc.teams, [])
})

test('every created planning gets a fresh docId', () => {
  const a = createPlanning('Un', { dayCount: 1 })
  const b = createPlanning('Deux', { dayCount: 1 })
  assert.notEqual(a.docId, b.docId)
})

test('a planning round-trips through JSON unchanged', () => {
  const doc = createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc)
})

test('createPlanning refuses a nonsense day count or start date', () => {
  assert.throws(() => createPlanning('Camp', { dayCount: -1 }), /day count/)
  assert.throws(() => createPlanning('Camp', { dayCount: 1.5 }), /day count/)
  assert.throws(() => createPlanning('Camp', { dayCount: 2, startDate: '01/07/2026' }), /date/)
  assert.throws(() => createPlanning('Camp', { dayCount: 2, startDate: '2026-02-30' }), /date/)
})

test('a Day’s date is the start date plus its position', () => {
  const doc = createPlanning('Camp', { dayCount: 3, startDate: '2026-07-30' })
  assert.equal(doc.startDate, '2026-07-30')
  // …across a month end, which is where hand-computed dates go wrong
  assert.deepEqual(doc.days.map((d) => dateOfDay(doc, d.id)), ['2026-07-30', '2026-07-31', '2026-08-01'])
  assert.throws(() => dateOfDay(doc, 'nope'), /no Day/)
})

test('a planning with no start date is generic: its Days have no dates', () => {
  const doc = createPlanning('Modèle', { dayCount: 2 })
  assert.ok(!('startDate' in doc))
  assert.deepEqual(doc.days.map((d) => dateOfDay(doc, d.id)), [null, null])
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
})

test('changing the start date moves every Day, and no Day’s id', () => {
  const doc = createPlanning('Camp', { dayCount: 3, startDate: '2026-07-01' })
  const moved = setStartDate(doc, '2026-07-02')
  assert.deepEqual(moved.days, doc.days)
  assert.deepEqual(moved.days.map((d) => dateOfDay(moved, d.id)), ['2026-07-02', '2026-07-03', '2026-07-04'])
  // …and clearing it makes the planning generic again
  const generic = setStartDate(moved, null)
  assert.ok(!('startDate' in generic))
  assert.equal(dateOfDay(generic, generic.days[0].id), null)
  assert.throws(() => setStartDate(doc, '2026-13-01'), /date/)
})

test('a Day can be inserted at the start, in the middle and at the end', () => {
  const doc = createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
  const [first, second] = doc.days.map((d) => d.id)
  const dates = (p: typeof doc) => p.days.map((d) => dateOfDay(p, d.id))

  // at the start: a pre-camp day, and the camp days shift one day later
  const before = insertDay(doc, 0)
  assert.equal(before.days.length, 3)
  assert.deepEqual(before.days.slice(1).map((d) => d.id), [first, second])
  assert.match(before.days[0].id, UUID)
  assert.deepEqual(dates(before), ['2026-07-01', '2026-07-02', '2026-07-03'])

  // in the middle: only the Days after it shift
  const middle = insertDay(doc, 1)
  assert.deepEqual([middle.days[0].id, middle.days[2].id], [first, second])
  assert.deepEqual(dates(middle), ['2026-07-01', '2026-07-02', '2026-07-03'])
  assert.equal(dateOfDay(middle, first), '2026-07-01')
  assert.equal(dateOfDay(middle, second), '2026-07-03')

  // at the end: nothing shifts
  const after = insertDay(doc, 2)
  assert.deepEqual(after.days.slice(0, 2).map((d) => d.id), [first, second])
  assert.equal(dateOfDay(after, second), '2026-07-02')

  assert.throws(() => insertDay(doc, 3), /position/)
  assert.throws(() => insertDay(doc, -1), /position/)
})

test('Tracks are the camp’s: added, renamed and removed with no Day involved', () => {
  let doc = createPlanning('Camp', { dayCount: 2 })
  const unnamed = doc.tracks[0].id
  doc = addTrack(doc, { label: '2B' })
  assert.deepEqual(doc.tracks.map((t) => t.label), ['', '2B'])
  assert.match(doc.tracks[1].id, UUID)

  const renamed = renameTrack(doc, unnamed, '1B')
  assert.deepEqual(renamed.tracks.map((t) => t.label), ['1B', '2B'])
  // identity survives the rename; the sibling is untouched
  assert.equal(renamed.tracks[0].id, unnamed)
  assert.deepEqual(renamed.tracks[1], doc.tracks[1])
  // and a label may be cleared back to nothing
  assert.equal(renameTrack(renamed, unnamed, '').tracks[0].label, '')

  const removed = removeTrack(doc, unnamed)
  assert.deepEqual(removed.tracks.map((t) => t.label), ['2B'])
  // no Day held a copy of the Track, so no Day changed
  assert.deepEqual(removed.days, doc.days)
})

test('the last Track cannot be removed', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  assert.throws(() => removeTrack(doc, doc.tracks[0].id), /last Track/)
})

test('track operations on a missing Track throw instead of no-oping', () => {
  const doc = addTrack(createPlanning('Camp', { dayCount: 1 }), { label: '2B' })
  assert.throws(() => renameTrack(doc, 'nope', 'X'), /no Track/)
  assert.throws(() => removeTrack(doc, 'nope'), /no Track/)
})

test('a Day hides and shows a Track, storing only what it hides', () => {
  const { doc, monday, tuesday, track1, track2 } = twoDayCamp()
  // nothing hidden: nothing stored, every Track visible
  assert.ok(!('hiddenTrackIds' in doc.days[0]))
  assert.deepEqual(visibleTracks(doc, monday.id).map((t) => t.id), [track1, track2])

  // a hike day showing one timeline, beside a base-camp day showing both
  const hike = hideTrack(doc, monday.id, track2)
  assert.deepEqual(hike.days[0].hiddenTrackIds, [track2])
  assert.deepEqual(visibleTracks(hike, monday.id).map((t) => t.id), [track1])
  assert.deepEqual(visibleTracks(hike, tuesday.id).map((t) => t.id), [track1, track2])
  assert.deepEqual(hike.days[1], doc.days[1])
  // hiding twice doesn't store it twice
  assert.deepEqual(hideTrack(hike, monday.id, track2).days[0].hiddenTrackIds, [track2])

  // showing it again leaves the Day as if nothing had been hidden
  const shown = showTrack(hike, monday.id, track2)
  assert.deepEqual(shown.days[0], doc.days[0])
  assert.deepEqual(visibleTracks(shown, monday.id).map((t) => t.id), [track1, track2])

  assert.throws(() => hideTrack(doc, 'nope', track1), /no Day/)
  assert.throws(() => hideTrack(doc, monday.id, 'nope'), /no Track/)
  assert.throws(() => showTrack(doc, monday.id, 'nope'), /no Track/)
  assert.throws(() => visibleTracks(doc, 'nope'), /no Day/)
})

test('an empty hidden list means every Track is visible', () => {
  const { doc, monday, track1, track2 } = twoDayCamp()
  const explicit = { ...doc, days: [{ id: monday.id, hiddenTrackIds: [] }, doc.days[1]] }
  assert.deepEqual(visibleTracks(explicit, monday.id).map((t) => t.id), [track1, track2])
  assert.deepEqual(validatePlanning(explicit), { ok: true, problems: [] })
})

test('a Track added after a Day was created is visible on that Day', () => {
  const { doc, monday, track1 } = twoDayCamp()
  const hike = hideTrack(doc, monday.id, track1)
  const grown = addTrack(hike, { label: '3B' })
  const added = grown.tracks[2].id
  assert.ok(visibleTracks(grown, monday.id).some((t) => t.id === added))
  assert.ok(visibleTracks(grown, grown.days[1].id).some((t) => t.id === added))
})

test('removing a Track removes its activities and every Day’s memory of hiding it', () => {
  const { doc, monday, tuesday, track1, track2 } = twoDayCamp()
  let planning = addActivity(doc, { dayId: monday.id, trackId: track1, start: '09:00', end: '10:00', label: 'A' })
  planning = addActivity(planning, { dayId: tuesday.id, trackId: track2, start: '09:00', end: '10:00', label: 'B' })
  planning = hideTrack(planning, monday.id, track2)

  const after = removeTrack(planning, track2)
  // nothing could ever display them again, so they go — the document stays
  // valid by construction rather than holding activities on nothing
  assert.deepEqual(after.activities.map((a) => a.label), ['A'])
  assert.deepEqual(after.days[0], { id: monday.id })
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
})

test('day and track mutations never touch their input document', () => {
  const { doc, monday, track1 } = twoDayCamp()
  const snapshot = structuredClone(doc)
  insertDay(doc, 1)
  setStartDate(doc, '2027-01-01')
  addTrack(doc, { label: '3B' })
  renameTrack(doc, track1, 'Renommé')
  removeTrack(doc, track1)
  hideTrack(doc, monday.id, track1)
  showTrack(hideTrack(doc, monday.id, track1), monday.id, track1)
  assert.deepEqual(doc, snapshot)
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

test('addActivity refuses a missing Day or Track', () => {
  const { doc, monday } = twoDayCamp()
  assert.throws(
    () => addActivity(doc, { dayId: 'nope', trackId: monday.track, start: '09:00', end: '10:00', label: 'X' }),
    /no Day/)
  assert.throws(
    () => addActivity(doc, { dayId: monday.id, trackId: 'nope', start: '09:00', end: '10:00', label: 'X' }),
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
  // activities, each inside its own Day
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

  // changing Day alone keeps the Track: a patrol's timeline survives
  // rescheduling, now that Tracks belong to the camp
  planning = moveActivity(planning, id, { dayId: monday.id })
  assert.equal(planning.activities[0].dayId, monday.id)
  assert.equal(planning.activities[0].trackId, tuesday.track2)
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

test('copyActivity makes a new activity carrying everything, under a fresh id', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Montage du camp',
  })
  planning = addActivity(planning, { dayId: monday.id, start: '12:00', end: '13:00', label: 'Repas de midi' })
  const [montage, repas] = planning.activities.map((a) => a.id)

  const copied = copyActivity(planning, montage, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '14:00', end: '15:30',
  })
  assert.equal(copied.activities.length, 3)
  assert.deepEqual(copied.activities.slice(0, 2), planning.activities, 'the originals are untouched')
  const copy = copied.activities[2]
  assert.notEqual(copy.id, montage)
  assert.deepEqual(copy, {
    ...planning.activities[0], id: copy.id, dayId: tuesday.id, trackId: tuesday.track2, start: '14:00', end: '15:30',
  })

  // a common activity has no Track key at all, whichever way it is copied
  const band = copyActivity(planning, repas, { dayId: tuesday.id, trackId: null, start: '12:00', end: '13:00' })
  assert.equal('trackId' in band.activities[2], false)
  const unbanded = copyActivity(planning, repas, { dayId: tuesday.id, trackId: tuesday.track2, start: '12:00', end: '13:00' })
  assert.equal(unbanded.activities[2].trackId, tuesday.track2)
  const banded = copyActivity(planning, montage, { dayId: tuesday.id, trackId: null, start: '12:00', end: '13:00' })
  assert.equal('trackId' in banded.activities[2], false, 'the original’s Track does not leak into a band')

  // and the resulting placement is validated, exactly as for a move
  assert.throws(() => copyActivity(planning, montage, { dayId: 'nope', trackId: null, start: '09:00', end: '10:00' }))
  assert.throws(() => copyActivity(planning, montage, { dayId: monday.id, trackId: null, start: '10:00', end: '09:00' }))
  assert.throws(() => copyActivity(planning, 'nope', { dayId: monday.id, trackId: null, start: '09:00', end: '10:00' }), /no Activity/)
})

test('removeActivity takes a list and removes them in one pass', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30', label: 'Montage du camp',
  })
  planning = addActivity(planning, { dayId: monday.id, start: '12:00', end: '13:00', label: 'Repas de midi' })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '14:00', end: '16:00', label: 'Raid des crêtes',
  })
  const [montage, repas, raid] = planning.activities.map((a) => a.id)

  assert.deepEqual(removeActivity(planning, [montage, raid]).activities.map((a) => a.label), ['Repas de midi'])
  // an id the planning does not have is not an error: what a caller removes
  // is a selection, and a selection can disagree with the document — refusing
  // the whole list over one stale id would lose the rest
  assert.deepEqual(removeActivity(planning, ['fantôme']).activities.map((a) => a.id), [montage, repas, raid])
  assert.deepEqual(removeActivity(planning, [repas, 'fantôme']).activities.map((a) => a.id), [montage, raid])
  assert.deepEqual(removeActivity(planning, []).activities.map((a) => a.id), [montage, repas, raid])

  // and every id at once empties the board, touching nothing else: nothing in
  // the document points at an activity, so there is nothing to tidy up after
  const emptied = removeActivity(planning, [montage, repas, raid])
  assert.deepEqual(emptied.activities, [])
  assert.deepEqual({ ...emptied, activities: planning.activities }, planning)
  assert.deepEqual(validatePlanning(emptied), { ok: true, problems: [] })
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
  removeActivity(planning, [id])
  assert.deepEqual(planning, snapshot)
})

test('an Activity with no Track is a common activity, concerning the whole Day', () => {
  const { doc, monday } = twoDayCamp()
  const planning = addActivity(doc, { dayId: monday.id, start: '07:30', end: '08:00', label: 'Réveil' })
  const wakeUp = planning.activities[0]
  // absent, not undefined-valued: nothing in the file says "no track"
  assert.ok(!('trackId' in wakeUp))
  assert.equal(wakeUp.dayId, monday.id)
  assert.deepEqual(validatePlanning(planning), { ok: true, problems: [] })
  // the one guarantee every activity keeps
  assert.throws(() => addActivity(doc, { dayId: monday.id, start: '08:00', end: '07:30', label: 'X' }), /after/)
  assert.throws(() => addActivity(doc, { dayId: 'nope', start: '07:30', end: '08:00', label: 'X' }), /no Day/)
})

test('an Activity moves onto the common band and back onto a Track', () => {
  const { doc, monday, tuesday, track1, track2 } = twoDayCamp()
  let planning = addActivity(doc, { dayId: monday.id, trackId: track1, start: '12:00', end: '13:00', label: 'Repas' })
  const id = planning.activities[0].id

  // null says "no Track" — undefined still means "leave it as it is"
  planning = moveActivity(planning, id, { trackId: null })
  assert.ok(!('trackId' in planning.activities[0]))
  // a common activity moved to another Day stays common
  planning = moveActivity(planning, id, { dayId: tuesday.id })
  assert.ok(!('trackId' in planning.activities[0]))
  planning = moveActivity(planning, id, { trackId: track2 })
  assert.equal(planning.activities[0].trackId, track2)
  assert.equal(planning.activities[0].id, id)
  assert.throws(() => moveActivity(planning, id, { trackId: 'nope' }), /no Track/)
})

test('a common activity spelled trackId: null in a file still moves', () => {
  // validatePlanning accepts null on an optional field, so the mutations
  // must too — a file the validator let through must stay editable
  const { doc, monday, tuesday } = twoDayCamp()
  const planning = addActivity(doc, { dayId: monday.id, start: '12:00', end: '13:00', label: 'Repas' })
  const loaded = { ...planning, activities: [{ ...planning.activities[0], trackId: null }] }
  assert.equal(validatePlanning(loaded).ok, true)
  const moved = moveActivity(loaded as unknown as typeof planning, planning.activities[0].id, { dayId: tuesday.id })
  assert.equal(moved.activities[0].dayId, tuesday.id)
})

test('an Activity moved to another Day keeps its Track', () => {
  const { doc, monday, tuesday, track2 } = twoDayCamp()
  let planning = addActivity(doc, { dayId: monday.id, trackId: track2, start: '09:00', end: '10:00', label: 'Constructions' })
  planning = moveActivity(planning, planning.activities[0].id, { dayId: tuesday.id })
  assert.equal(planning.activities[0].trackId, track2)
  assert.equal(planning.activities[0].dayId, tuesday.id)
})

test('hiding a Track keeps its activities, and showing it finds them unchanged', () => {
  const { doc, monday, track2 } = twoDayCamp()
  const planning = addActivity(doc, { dayId: monday.id, trackId: track2, start: '09:00', end: '10:00', label: 'Constructions' })
  const hidden = hideTrack(planning, monday.id, track2)
  // still there, and still a valid document: hidden is not deleted
  assert.deepEqual(hidden.activities, planning.activities)
  assert.deepEqual(validatePlanning(hidden), { ok: true, problems: [] })
  // an activity can even be PLACED on a Track its Day hides
  assert.equal(addActivity(hidden, {
    dayId: monday.id, trackId: track2, start: '11:00', end: '12:00', label: 'X',
  }).activities.length, 2)
  const shown = showTrack(hidden, monday.id, track2)
  assert.deepEqual(shown.activities, planning.activities)
})

test('removing a Day removes its activities, and the Days after it move up', () => {
  let doc = createPlanning('Camp', { dayCount: 3, startDate: '2026-07-01' })
  const [first, second, third] = doc.days.map((d) => d.id)
  const track = doc.tracks[0].id
  doc = addActivity(doc, { dayId: first, trackId: track, start: '09:00', end: '10:00', label: 'A' })
  doc = addActivity(doc, { dayId: second, start: '12:00', end: '13:00', label: 'B (commune)' })
  doc = addActivity(doc, { dayId: second, trackId: track, start: '14:00', end: '15:00', label: 'C' })
  doc = addActivity(doc, { dayId: third, trackId: track, start: '09:00', end: '10:00', label: 'D' })

  const after = removeDay(doc, second)
  assert.deepEqual(after.days.map((d) => d.id), [first, third])
  // common or not, the Day's activities go with it; the others are untouched
  assert.deepEqual(after.activities, [doc.activities[0], doc.activities[3]])
  // a date is a position: the third Day now falls on the second date
  assert.equal(dateOfDay(after, third), '2026-07-02')
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
  assert.throws(() => removeDay(doc, 'nope'), /no Day/)
})

test('addActivityFromLibrary can drop a preset on the common band', () => {
  const { doc, monday } = campWithCategories()
  let planning = addLibraryEntry(doc, { label: 'Déjeuner', categoryId: 'repas', defaultDurationMinutes: 45 })
  planning = addActivityFromLibrary(planning, planning.library[0].id, { dayId: monday.id, start: '12:00' })
  assert.ok(!('trackId' in planning.activities[0]))
  assert.equal(planning.activities[0].end, '12:45')
})

test('computeActivityPrefix counts a common activity with the rest of its Day', () => {
  const { doc, monday } = campWithCategories()
  let planning = addActivity(doc, { dayId: monday.id, start: '09:00', end: '10:00', label: 'Rassemblement', categoryId: 'ac' })
  planning = addActivity(planning, { dayId: monday.id, trackId: monday.track, start: '10:00', end: '11:00', label: 'Fanions', categoryId: 'ac' })
  assert.deepEqual(planning.activities.map((a) => computeActivityPrefix(planning, a.id)), ['AC 1.1', 'AC 1.2'])
})

test('placement and day mutations never touch their input document', () => {
  const { doc, monday, track1 } = twoDayCamp()
  const planning = addActivity(doc, { dayId: monday.id, trackId: track1, start: '09:00', end: '10:00', label: 'A' })
  const snapshot = structuredClone(planning)
  addActivity(planning, { dayId: monday.id, start: '07:30', end: '08:00', label: 'Réveil' })
  moveActivity(planning, planning.activities[0].id, { trackId: null })
  removeDay(planning, monday.id)
  assert.deepEqual(planning, snapshot)
})

test('addLibraryEntry stores a preset inside the document', () => {
  const { doc } = campWithCategories()
  const planning = addLibraryEntry(doc, {
    label: 'Constructions', categoryId: 'ac', defaultDurationMinutes: 90,
  })
  assert.equal(planning.library.length, 1)
  const entry = planning.library[0]
  assert.match(entry.id, /^[0-9a-f-]{36}$/i)
  assert.equal(entry.label, 'Constructions')
  assert.equal(entry.categoryId, 'ac')
  assert.equal(entry.defaultDurationMinutes, 90)
  // a preset's default Category must exist
  assert.throws(
    () => addLibraryEntry(doc, { label: 'X', categoryId: 'nope', defaultDurationMinutes: 30 }),
    /no Category/)
})

test('addActivityFromLibrary prefills label, duration and Category', () => {
  const { doc, tuesday } = campWithCategories()
  let planning = addLibraryEntry(doc, {
    label: 'Constructions', categoryId: 'ac', defaultDurationMinutes: 90,
  })
  const entryId = planning.library[0].id
  planning = addActivityFromLibrary(planning, entryId, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '09:00',
  })
  const a = planning.activities[0]
  assert.equal(a.label, 'Constructions')
  assert.equal(a.categoryId, 'ac')
  assert.equal(a.start, '09:00')
  assert.equal(a.end, '10:30') // 90 minutes after start
  assert.match(a.id, /^[0-9a-f-]{36}$/i)

  // it is a NORMAL activity — no remaining tie to the entry: it can be
  // moved, resized and recategorized like any hand-made one
  let edited = resizeActivity(planning, a.id, { end: '11:00' })
  edited = setActivityCategory(edited, [a.id], 'repas')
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
    label: 'Fanions', categoryId: 'ac',
  })
  const snapshot = structuredClone(planning)
  addCategory(planning, { id: 'vc', name: 'Veillée', color: '#334', prefix: 'VC' })
  updateCategory(planning, 'ac', { prefix: 'ACT' })
  setActivityCategory(planning, [planning.activities[0].id], 'repas')
  computeActivityPrefix(planning, planning.activities[0].id)
  assert.deepEqual(planning, snapshot)
})

test('library functions never touch their input document', () => {
  const { doc, monday } = campWithCategories()
  const planning = addLibraryEntry(doc, { label: 'Déjeuner', categoryId: 'repas', defaultDurationMinutes: 45 })
  const snapshot = structuredClone(planning)
  addLibraryEntry(planning, { label: 'Veillée', categoryId: 'ac', defaultDurationMinutes: 120 })
  addActivityFromLibrary(planning, planning.library[0].id, {
    dayId: monday.id, trackId: monday.track, start: '12:00',
  })
  assert.deepEqual(planning, snapshot)
})

test('a Category can be added and assigned to an Activity', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addCategory(doc, { id: 'ac', name: 'Activité créative', color: '#e07a00', prefix: 'AC' })
  assert.deepEqual(planning.categories, [
    { id: 'ac', name: 'Activité créative', color: '#e07a00', prefix: 'AC' },
  ])

  // at creation…
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', categoryId: 'ac',
  })
  assert.equal(planning.activities[0].categoryId, 'ac')

  // …and after the fact, including clearing
  planning = setActivityCategory(planning, [planning.activities[0].id], null)
  assert.equal(planning.activities[0].categoryId, undefined)
  planning = setActivityCategory(planning, [planning.activities[0].id], 'ac')
  assert.equal(planning.activities[0].categoryId, 'ac')

  // dangling or duplicate ids are refused, as everywhere in the model
  assert.throws(() => setActivityCategory(planning, [planning.activities[0].id], 'nope'), /no Category/)
  assert.throws(
    () => addActivity(planning, {
      dayId: monday.id, trackId: monday.track, start: '11:00', end: '12:00', label: 'X', categoryId: 'nope',
    }),
    /no Category/)
  assert.throws(
    () => addCategory(planning, { id: 'ac', name: 'Doublon', color: '#000' }),
    /already/)
})

test('a Category’s prefix is display text: renaming it changes no activity’s membership', () => {
  const { doc, monday } = campWithCategories()
  let planning = addActivity(doc, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:00', label: 'Fanions', categoryId: 'ac',
  })
  assert.equal(computeActivityPrefix(planning, planning.activities[0].id), 'AC 1.1')

  planning = updateCategory(planning, 'ac', { prefix: 'Créa', name: 'Création', color: '#c00' })
  assert.equal(planning.activities[0].categoryId, 'ac')
  assert.equal(computeActivityPrefix(planning, planning.activities[0].id), 'Créa 1.1')
  assert.deepEqual(planning.categories[0], {
    id: 'ac', name: 'Création', color: '#c00', prefix: 'Créa', numbering: { strategy: 'day-number', scope: 'day' },
  })

  // a numbered Category with no prefix shows the number alone
  const bare = updateCategory(planning, 'ac', { prefix: null })
  assert.ok(!('prefix' in bare.categories[0]))
  assert.equal(computeActivityPrefix(bare, bare.activities[0].id), '1.1')
  assert.throws(() => updateCategory(planning, 'nope', { prefix: 'X' }), /no Category/)
})

test('computeActivityPrefix numbers by day ordinal and start order, live', () => {
  const camp = campWithCategories()
  const { doc, monday, tuesday } = camp
  // Tuesday's ACs added OUT of chronological order — the number must come
  // from start times, not insertion
  let planning = addActivity(doc, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand bricolage', categoryId: 'ac',
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '09:00', end: '10:30',
    label: 'Constructions', categoryId: 'ac',
  })
  // an AC on Monday too: its own day, its own sequence
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '10:00', end: '11:00',
    label: 'Fanions', categoryId: 'ac',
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

/** A three-day camp, two Tracks, and one Category `c` numbered as asked;
 *  `place` adds `c` activities and returns the doc, `numbers` reads back
 *  every activity's computed text in document order. */
function numberedCamp(numbering: Numbering, prefix = 'AC') {
  let doc = createPlanning('Camp', { dayCount: 3, startDate: '2026-07-01' })
  doc = addTrack(doc, { label: '2B' })
  doc = addCategory(doc, { id: 'c', name: 'Catégorie', color: '#000', prefix, numbering })
  const days = doc.days.map((d) => d.id)
  const tracks = doc.tracks.map((t) => t.id)
  const place = (d: typeof doc, day: number, start: string, track?: number) => addActivity(d, {
    dayId: days[day], ...(track === undefined ? {} : { trackId: tracks[track] }),
    start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, '0')}:00`, label: 'x', categoryId: 'c',
  })
  const numbers = (d: typeof doc) => d.activities.map((a) => computeActivityPrefix(d, a.id))
  return { doc, days, tracks, place, numbers }
}

test('each numbering strategy computes its own text', () => {
  const build = (strategy: NumberingStrategy, prefix: string) => {
    const camp = numberedCamp({ strategy, scope: 'day' }, prefix)
    // added out of order on purpose: the count follows Days, then start times
    let doc = camp.place(camp.doc, 1, '14:00', 0)
    doc = camp.place(doc, 0, '09:00', 0)
    doc = camp.place(doc, 1, '09:00', 1)
    doc = camp.place(doc, 2, '10:00', 0)
    return camp.numbers(doc)
  }
  assert.deepEqual(build('day-number', 'AC'), ['AC 2.2', 'AC 1.1', 'AC 2.1', 'AC 3.1'])
  assert.deepEqual(build('day-letter', 'AC'), ['AC 2.B', 'AC 1.A', 'AC 2.A', 'AC 3.A'])
  assert.deepEqual(build('camp-letter', 'AC'), ['AC C', 'AC A', 'AC B', 'AC D'])
  assert.deepEqual(build('camp-number', 'CDF'), ['CDF 3', 'CDF 1', 'CDF 2', 'CDF 4'])
})

test('a Category counts from its own starting Day, so a pre-camp Day shifts nothing', () => {
  // Day 0 is pre-camp; the camp — and the count — starts on Day 1
  const count = (strategy: NumberingStrategy) => {
    const camp = numberedCamp({ strategy, scope: 'day' })
    let doc = updateCategory(camp.doc, 'c', { numbering: { strategy, scope: 'day', anchorDayId: camp.days[1] } })
    doc = camp.place(doc, 1, '09:00')
    doc = camp.place(doc, 2, '09:00')
    doc = camp.place(doc, 2, '11:00')
    return camp.numbers(doc)
  }
  assert.deepEqual(count('day-number'), ['AC 1.1', 'AC 2.1', 'AC 2.2'])
  assert.deepEqual(count('camp-number'), ['AC 1', 'AC 2', 'AC 3'])
})

test('with no starting Day declared, the count starts on the planning’s first Day', () => {
  const camp = numberedCamp({ strategy: 'day-number', scope: 'day' })
  const doc = camp.place(camp.place(camp.doc, 0, '09:00'), 1, '09:00')
  assert.deepEqual(camp.numbers(doc), ['AC 1.1', 'AC 2.1'])
})

test('two Categories with different starting Days both count correctly', () => {
  const camp = numberedCamp({ strategy: 'day-number', scope: 'day' })
  let doc = addCategory(camp.doc, {
    id: 'cdf', name: 'Conseil de feu', color: '#300', prefix: 'CDF',
    numbering: { strategy: 'camp-number', scope: 'day', anchorDayId: camp.days[2] },
  })
  doc = camp.place(doc, 1, '09:00')
  doc = camp.place(doc, 2, '09:00')
  doc = addActivity(doc, { dayId: camp.days[2], start: '21:00', end: '22:00', label: 'CDF', categoryId: 'cdf' })
  assert.deepEqual(camp.numbers(doc), ['AC 2.1', 'AC 3.1', 'CDF 1'])
})

test('an activity before its Category’s starting Day shows a visibly wrong number, never a blank', () => {
  const count = (strategy: NumberingStrategy) => {
    const camp = numberedCamp({ strategy, scope: 'day' })
    let doc = updateCategory(camp.doc, 'c', { numbering: { strategy, scope: 'day', anchorDayId: camp.days[2] } })
    doc = camp.place(doc, 0, '09:00')
    doc = camp.place(doc, 1, '09:00')
    doc = camp.place(doc, 1, '11:00')
    doc = camp.place(doc, 2, '09:00')
    return camp.numbers(doc)
  }
  // counted backwards from the starting Day, and never through zero
  assert.deepEqual(count('day-number'), ['AC -2.1', 'AC -1.1', 'AC -1.2', 'AC 1.1'])
  assert.deepEqual(count('day-letter'), ['AC -2.A', 'AC -1.A', 'AC -1.B', 'AC 1.A'])
  assert.deepEqual(count('camp-number'), ['AC -3', 'AC -2', 'AC -1', 'AC 1'])
  assert.deepEqual(count('camp-letter'), ['AC -C', 'AC -B', 'AC -A', 'AC A'])
})

test('a per-Track Category restarts its count on each Track; a per-Day one does not', () => {
  const count = (scope: NumberingScope) => {
    const camp = numberedCamp({ strategy: 'day-number', scope })
    let doc = camp.place(camp.doc, 0, '09:00', 0)
    doc = camp.place(doc, 0, '10:00', 1)
    doc = camp.place(doc, 0, '11:00', 0)
    doc = camp.place(doc, 0, '12:00', 1)
    return camp.numbers(doc)
  }
  assert.deepEqual(count('track'), ['AC 1.1', 'AC 1.1', 'AC 1.2', 'AC 1.2'])
  assert.deepEqual(count('day'), ['AC 1.1', 'AC 1.2', 'AC 1.3', 'AC 1.4'])

  // camp-wide too: each patrol keeps its own sequence across the Days
  const camp = numberedCamp({ strategy: 'camp-number', scope: 'track' })
  let doc = camp.place(camp.doc, 0, '09:00', 0)
  doc = camp.place(doc, 0, '09:00', 1)
  doc = camp.place(doc, 1, '09:00', 1)
  assert.deepEqual(camp.numbers(doc), ['AC 1', 'AC 1', 'AC 2'])
})

test('a common activity is counted against the first Track its Day shows', () => {
  const camp = numberedCamp({ strategy: 'day-number', scope: 'track' })
  let doc = camp.place(camp.doc, 0, '09:00', 0) // 1B
  doc = camp.place(doc, 0, '09:00', 1) // 2B
  doc = camp.place(doc, 0, '12:00') // common: counts with 1B
  assert.deepEqual(camp.numbers(doc), ['AC 1.1', 'AC 1.1', 'AC 1.2'])

  // with 1B hidden that Day, the common band sits over 2B and counts there
  const hidden = hideTrack(doc, camp.days[0], camp.tracks[0])
  assert.deepEqual(camp.numbers(hidden).slice(1), ['AC 1.1', 'AC 1.2'])
})

test('changing an activity’s Category loses no text — and a prefix alone is now shown on its own (editors 347 reverses the old suppression)', () => {
  const { doc, monday } = campWithCategories()
  let planning = addCategory(doc, { id: 'sc', name: 'Sport de camp', color: '#036', prefix: 'SC' })
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:00', label: 'AdA 11.101 Constructions', categoryId: 'ac',
  })
  const id = planning.activities[0].id
  assert.equal(computeActivityPrefix(planning, id), 'AC 1.1')
  // the hand-typed number lives in the name, so no reclassification touches it
  for (const categoryId of ['repas', 'sc', null, 'ac']) {
    planning = setActivityCategory(planning, [id], categoryId)
    assert.equal(planning.activities[0].label, 'AdA 11.101 Constructions')
  }
  // REVERSED (editors notes 347): a prefix with no numbering is the tag every box of the Category carries
  assert.equal(computeActivityPrefix(setActivityCategory(planning, [id], 'sc'), id), 'SC')
})

test('removing a Category’s starting Day falls back to the first Day, and stays valid', () => {
  const camp = numberedCamp({ strategy: 'day-number', scope: 'day' })
  let doc = updateCategory(camp.doc, 'c', { numbering: { strategy: 'day-number', scope: 'day', anchorDayId: camp.days[1] } })
  doc = camp.place(doc, 2, '09:00')
  assert.deepEqual(camp.numbers(doc), ['AC 2.1'])

  const after = removeDay(doc, camp.days[1])
  assert.deepEqual(after.categories[0].numbering, { strategy: 'day-number', scope: 'day' })
  assert.deepEqual(camp.numbers(after), ['AC 2.1'])
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
  // a starting Day must be a Day of the planning
  assert.throws(
    () => updateCategory(doc, 'c', { numbering: { strategy: 'day-number', scope: 'day', anchorDayId: 'nope' } }),
    /no Day/)
  assert.throws(
    () => addCategory(doc, { id: 'x', name: 'X', color: '#000', numbering: { strategy: 'camp-number', scope: 'day', anchorDayId: 'nope' } }),
    /no Day/)
})

test('letters run past Z the way spreadsheet columns do', () => {
  const camp = numberedCamp({ strategy: 'camp-letter', scope: 'day' })
  let doc = camp.doc
  for (let i = 0; i < 28; i++) doc = camp.place(doc, i < 14 ? 0 : 1, `${String(7 + (i % 14)).padStart(2, '0')}:00`)
  assert.deepEqual(camp.numbers(doc).slice(24), ['AC Y', 'AC Z', 'AC AA', 'AC AB'])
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

test('addResponsible stores a curated person in the document', () => {
  const planning = addResponsible(createPlanning('Camp', { dayCount: 1 }), { abbrev: 'NC', name: 'Noémie Charrière' })
  assert.equal(planning.responsibles.length, 1)
  const person = planning.responsibles[0]
  assert.match(person.id, /^[0-9a-f-]{36}$/i)
  assert.equal(person.abbrev, 'NC')
  assert.equal(person.name, 'Noémie Charrière')
})

test('a Responsible’s abbreviation is the leader’s choice, and a camp role is optional', () => {
  let planning = addResponsible(createPlanning('Camp', { dayCount: 1 }), {
    abbrev: 'CdJ', name: 'Chef de jour', role: 'Intendance',
  })
  planning = addResponsible(planning, { abbrev: 'NC', name: 'Noémie Charrière' })
  const [cdj, nc] = planning.responsibles
  assert.deepEqual(cdj, { id: cdj.id, abbrev: 'CdJ', name: 'Chef de jour', role: 'Intendance' })
  // no role given → no role key, not one holding undefined
  assert.ok(!('role' in nc))

  // a role is set, changed and cleared through the same rename
  planning = renameResponsible(planning, nc.id, { role: 'Chef de camp' })
  assert.equal(planning.responsibles[1].role, 'Chef de camp')
  planning = renameResponsible(planning, nc.id, { abbrev: 'NoC' })
  assert.deepEqual(planning.responsibles[1], { id: nc.id, abbrev: 'NoC', name: 'Noémie Charrière', role: 'Chef de camp' })
  planning = renameResponsible(planning, nc.id, { role: null })
  assert.ok(!('role' in planning.responsibles[1]))
  assert.deepEqual(validatePlanning(planning), { ok: true, problems: [] })
})

test('a Responsible with members is a team of leaders, assigned like a person', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  planning = addResponsible(planning, { abbrev: 'ML', name: 'Marie Lefèvre' })
  const [nc, ml] = planning.responsibles.map((r) => r.id)
  planning = addResponsible(planning, { abbrev: 'EThème', name: 'Équipe Thème', members: [nc, ml] })
  const team = planning.responsibles[2]
  assert.deepEqual(team.members, [nc, ml])

  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '20:00', end: '22:00', label: 'Veillée', responsibleIds: [team.id],
  })
  assert.deepEqual(planning.activities[0].responsibleIds, [team.id])

  // membership changes in place; an empty list leaves an ordinary person
  planning = setResponsibleMembers(planning, team.id, [ml])
  assert.deepEqual(planning.responsibles[2].members, [ml])
  assert.ok(!('members' in setResponsibleMembers(planning, team.id, []).responsibles[2]))
  assert.deepEqual(validatePlanning(planning), { ok: true, problems: [] })

  // a member must be someone on the list, and never the team itself
  assert.throws(() => addResponsible(planning, { abbrev: 'X', name: 'X', members: ['nope'] }), /no Responsible/)
  assert.throws(() => setResponsibleMembers(planning, team.id, ['nope']), /no Responsible/)
  assert.throws(() => setResponsibleMembers(planning, team.id, [team.id]), /itself/)
  assert.throws(() => setResponsibleMembers(planning, 'nope', [nc]), /no Responsible/)
  // …and is listed once
  assert.throws(() => setResponsibleMembers(planning, team.id, [nc, nc]), /twice/)
  assert.throws(() => addResponsible(planning, { abbrev: 'X', name: 'X', members: [ml, ml] }), /twice/)
})

test('removing a Responsible also drops them from every team of leaders', () => {
  let planning = addResponsible(createPlanning('Camp', { dayCount: 1 }), { abbrev: 'NC', name: 'Noémie Charrière' })
  planning = addResponsible(planning, { abbrev: 'ML', name: 'Marie Lefèvre' })
  const [nc, ml] = planning.responsibles.map((r) => r.id)
  planning = addResponsible(planning, { abbrev: 'EThème', name: 'Équipe Thème', members: [nc, ml] })
  planning = addResponsible(planning, { abbrev: 'CdJ', name: 'Chefs de jour', members: [nc] })

  const after = removeResponsible(planning, nc)
  assert.deepEqual(after.responsibles[1].members, [ml])
  // a team left with nobody is an entry with no members, not an empty list
  assert.ok(!('members' in after.responsibles[2]))
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
})

test('Teams are names, added, renamed and removed', () => {
  let planning = createPlanning('Camp', { dayCount: 1 })
  assert.deepEqual(planning.teams, [])
  planning = addTeam(planning, { name: 'Lynx' })
  planning = addTeam(planning, { name: 'Grizly' })
  const [lynx, grizzly] = planning.teams
  assert.match(lynx.id, UUID)
  assert.deepEqual(lynx, { id: lynx.id, name: 'Lynx' })

  planning = renameTeam(planning, grizzly.id, 'Grizzly')
  assert.deepEqual(planning.teams, [lynx, { id: grizzly.id, name: 'Grizzly' }])
  assert.deepEqual(removeTeam(planning, lynx.id).teams, [{ id: grizzly.id, name: 'Grizzly' }])
  assert.throws(() => renameTeam(planning, 'nope', 'X'), /no Team/)
  assert.throws(() => removeTeam(planning, 'nope'), /no Team/)
})

test('an Activity is handed to a Team, and cleared of it', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addTeam(doc, { name: 'Lynx' })
  planning = addTeam(planning, { name: 'Grizzly' })
  const [lynx, grizzly] = planning.teams.map((t) => t.id)

  // at creation — a common activity, the way the dishes are entered…
  planning = addActivity(planning, { dayId: monday.id, start: '13:00', end: '13:30', label: 'Vaisselle', teamIds: [lynx] })
  planning = addActivity(planning, { dayId: tuesday.id, start: '13:00', end: '13:30', label: 'Vaisselle' })
  assert.deepEqual(planning.activities[0].teamIds, [lynx])
  // …and after the fact, including clearing
  const tuesdayDishes = planning.activities[1].id
  planning = setActivityTeam(planning, [tuesdayDishes], [grizzly])
  assert.deepEqual(planning.activities[1].teamIds, [grizzly])
  assert.ok(!('teamIds' in setActivityTeam(planning, [tuesdayDishes], []).activities[1]))
  assert.deepEqual(validatePlanning(planning), { ok: true, problems: [] })

  assert.throws(() => setActivityTeam(planning, [tuesdayDishes], ['nope']), /no Team/)
  assert.throws(() => setActivityTeam(planning, ['nope'], [lynx]), /no Activity/)
  assert.throws(
    () => addActivity(planning, { dayId: monday.id, start: '19:00', end: '19:30', label: 'X', teamIds: ['nope'] }),
    /no Team/)
})

test('removing a Team unassigns it from every Activity', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addTeam(doc, { name: 'Lynx' })
  planning = addTeam(planning, { name: 'Grizzly' })
  const [lynx, grizzly] = planning.teams.map((t) => t.id)
  planning = addActivity(planning, { dayId: monday.id, start: '13:00', end: '13:30', label: 'Vaisselle', teamIds: [lynx] })
  planning = addActivity(planning, { dayId: tuesday.id, start: '13:00', end: '13:30', label: 'Vaisselle', teamIds: [grizzly] })
  planning = addActivity(planning, { dayId: tuesday.id, start: '19:00', end: '19:30', label: 'Vaisselle', teamIds: [lynx] })

  const after = removeTeam(planning, lynx)
  assert.deepEqual(after.activities.map((a) => a.teamIds), [undefined, [grizzly], undefined])
  assert.ok(!('teamIds' in after.activities[0]))
  assert.deepEqual(after.activities[1], planning.activities[1])
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
})

test('team functions never touch their input document', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addTeam(doc, { name: 'Lynx' })
  const lynx = planning.teams[0].id
  planning = addActivity(planning, { dayId: monday.id, start: '13:00', end: '13:30', label: 'Vaisselle', teamIds: [lynx] })
  const snapshot = structuredClone(planning)
  addTeam(planning, { name: 'Grizzly' })
  renameTeam(planning, lynx, 'Lynx roux')
  setActivityTeam(planning, [planning.activities[0].id], [])
  removeTeam(planning, lynx)
  assert.deepEqual(planning, snapshot)
})

test('an Activity can be assigned a Responsible, and unassigned', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  const nc = planning.responsibles[0].id

  // at creation…
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleIds: [nc],
  })
  const activityId = planning.activities[0].id
  assert.deepEqual(planning.activities[0].responsibleIds, [nc])

  // …and after the fact, including clearing
  planning = setActivityResponsible(planning, [activityId], [])
  assert.equal(planning.activities[0].responsibleIds, undefined)
  planning = setActivityResponsible(planning, [activityId], [nc])
  assert.deepEqual(planning.activities[0].responsibleIds, [nc])

  // dangling references are refused, as everywhere in the model
  assert.throws(() => setActivityResponsible(planning, [activityId], ['nope']), /no Responsible/)
  assert.throws(() => setActivityResponsible(planning, ['nope'], [nc]), /no Activity/)
  assert.throws(
    () => addActivity(planning, {
      dayId: monday.id, trackId: monday.track, start: '11:00', end: '12:00', label: 'X', responsibleIds: ['nope'],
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
  planning = addResponsible(planning, { abbrev: 'ML', name: 'Marie Lefèvre' })
  const fresh = planning.responsibles[planning.responsibles.length - 1]
  planning = setActivityResponsible(planning, [activityId], [fresh.id])
  assert.deepEqual(planning.activities[0].responsibleIds, [fresh.id])
  assert.deepEqual(planning.responsibles.map((r) => r.name), ['Marie Lefèvre'])
})

test('renaming a Responsible shows through every referencing Activity', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  const nc = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleIds: [nc],
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand jeu', responsibleIds: [nc],
  })

  const renamed = renameResponsible(planning, nc, { abbrev: 'NoC', name: 'Noémie Charrière-Baumann' })
  // identity survives; nothing about the person is duplicated onto activities
  assert.deepEqual(renamed.responsibles, [{ id: nc, abbrev: 'NoC', name: 'Noémie Charrière-Baumann' }])
  for (const a of renamed.activities) {
    assert.deepEqual(a.responsibleIds, [nc])
    assert.deepEqual(Object.keys(a).filter((k) => k.includes('name') || k.includes('abbrev')), [])
    // resolving through the reference yields the NEW name, for both
    assert.equal(renamed.responsibles.find((r) => r.id === a.responsibleIds![0])?.name, 'Noémie Charrière-Baumann')
  }
  assert.throws(() => renameResponsible(planning, 'nope', { name: 'X' }), /no Responsible/)
})

test('responsible functions never touch their input document', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  const nc = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleIds: [nc],
  })
  const snapshot = structuredClone(planning)
  addResponsible(planning, { abbrev: 'ML', name: 'Marie Lefèvre' })
  renameResponsible(planning, nc, { name: 'Autre' })
  setActivityResponsible(planning, [planning.activities[0].id], [])
  assert.deepEqual(planning, snapshot)
})

/** A fully populated, well-formed planning: every collection non-empty and
 *  every kind of reference exercised (category, responsible, midnight span). */
function fullCamp() {
  const camp = campWithCategories()
  const { doc, monday, tuesday } = camp
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  const nc = planning.responsibles[0].id
  planning = addLibraryEntry(planning, { label: 'Déjeuner', categoryId: 'repas', defaultDurationMinutes: 45 })
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '12:00', end: '12:45',
    label: 'Déjeuner', categoryId: 'repas', responsibleIds: [nc],
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '00:00', end: '11:00',
    label: 'Raid — retour', categoryId: 'ac',
  })
  return { doc: planning, monday, tuesday, track1: camp.track1 }
}

test('a document produced by the model’s own functions validates clean', () => {
  assert.deepEqual(validatePlanning(createPlanning('Camp', { dayCount: 1 })), { ok: true, problems: [] })
  assert.deepEqual(validatePlanning(fullCamp().doc), { ok: true, problems: [] })
})

test('validatePlanning reports a broken top-level shape, precisely', () => {
  assert.deepEqual(validatePlanning(null), { ok: false, problems: [{ path: '', message: 'not an object' }] })
  assert.equal(validatePlanning([]).ok, false)

  const { grid, ...noGrid } = createPlanning('Camp', { dayCount: 1 })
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
    grid: { ...doc.grid, zoom: 2 },
    days: doc.days.map((d) => ({ ...d, weather: 'sunny' })),
    tracks: doc.tracks.map((t) => ({ ...t, color: '#123' })),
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
    days: [{ ...doc.days[0], hiddenTrackIds: 'toutes' }, { id: 7 }],
    tracks: [{ id: doc.tracks[0].id }, doc.tracks[1]],
    categories: [{ ...doc.categories[0], name: 7 }, doc.categories[1]],
    responsibles: [{ id: doc.responsibles[0].id, abbrev: 'NC' }],
    library: [{ ...doc.library[0], defaultDurationMinutes: '45' }],
  }
  const paths = validatePlanning(broken).problems.map((p) => p.path)
  for (const path of [
    'days[0].hiddenTrackIds', 'days[1].id', 'tracks[0].label', 'categories[0].name',
    'responsibles[0].name', 'library[0].defaultDurationMinutes',
  ]) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
})

test('validatePlanning reports times and dates that no renderer could place', () => {
  const doc = fullCamp().doc
  const bad = {
    ...doc,
    activities: [{ ...doc.activities[0], start: '25:00' }, { ...doc.activities[1], end: 'midi' }],
    grid: { ...doc.grid, startTime: '7h' },
    startDate: '01/07/2026',
  }
  const paths = validatePlanning(bad).problems.map((p) => p.path)
  for (const path of ['activities[0].start', 'activities[1].end', 'grid.startTime', 'startDate']) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
  // well-shaped but not a day on any calendar
  assert.ok(validatePlanning({ ...doc, startDate: '2026-02-30' }).problems.some((p) => p.path === 'startDate'))
  // absent, or explicitly null, is a generic planning
  assert.equal(validatePlanning({ ...doc, startDate: null }).ok, true)
})

test('a start date spelled null reads as a generic planning, not a crash', () => {
  // validatePlanning accepts null on an optional field, so everything that
  // reads the field must too — a file the validator let through must work
  const doc = { ...createPlanning('Modèle', { dayCount: 2 }), startDate: null }
  assert.equal(validatePlanning(doc).ok, true)
  const loaded = doc as unknown as ReturnType<typeof createPlanning>
  assert.deepEqual(loaded.days.map((d) => dateOfDay(loaded, d.id)), [null, null])
})

test('validatePlanning reports duplicate ids within a collection', () => {
  const doc = fullCamp().doc
  const clash = {
    ...doc,
    days: [doc.days[0], { ...doc.days[1], id: doc.days[0].id }],
    tracks: [doc.tracks[0], { ...doc.tracks[1], id: doc.tracks[0].id }],
    activities: [doc.activities[0], { ...doc.activities[1], id: doc.activities[0].id }],
    responsibles: [doc.responsibles[0], { ...doc.responsibles[0] }],
  }
  const problems = validatePlanning(clash).problems
  assert.equal(validatePlanning(clash).ok, false)
  const paths = problems.map((p) => p.path)
  for (const path of ['days[1].id', 'tracks[1].id', 'activities[1].id', 'responsibles[1].id']) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
  assert.match(problems.find((p) => p.path === 'activities[1].id')!.message, /duplicate/i)
})

test('validatePlanning reports every dangling reference', () => {
  const doc = fullCamp().doc
  const dangling = {
    ...doc,
    activities: [
      { ...doc.activities[0], categoryId: 'disparue', responsibleIds: ['parti'], trackId: 'inconnu' },
      { ...doc.activities[1], dayId: 'aucun-jour' },
    ],
    library: [{ ...doc.library[0], categoryId: 'disparue' }],
  }
  const problems = validatePlanning(dangling).problems
  const paths = problems.map((p) => p.path)
  assert.equal(validatePlanning(dangling).ok, false)
  for (const path of [
    'activities[0].categoryId', 'activities[0].responsibleIds[0]', 'activities[0].trackId',
    'activities[1].dayId', 'library[0].categoryId',
  ]) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
  assert.match(problems.find((p) => p.path === 'activities[0].categoryId')!.message, /no Category/)
  assert.match(problems.find((p) => p.path === 'activities[0].trackId')!.message, /no Track/)
  assert.match(problems.find((p) => p.path === 'activities[1].dayId')!.message, /no Day/)
})

test('validatePlanning reports a dangling Team, a dangling member and a team listing itself', () => {
  const { doc } = fullCamp()
  const nc = doc.responsibles[0].id
  let planning = addResponsible(doc, { abbrev: 'EThème', name: 'Équipe Thème', members: [nc] })
  planning = addTeam(planning, { name: 'Lynx' })
  planning = setActivityTeam(planning, [planning.activities[0].id], [planning.teams[0].id])
  assert.deepEqual(validatePlanning(planning), { ok: true, problems: [] })

  const team = planning.responsibles[1]
  const broken = {
    ...planning,
    responsibles: [planning.responsibles[0], { ...team, members: [nc, 'parti', team.id] }],
    activities: [{ ...planning.activities[0], teamIds: ['dissoute'] }, planning.activities[1]],
    teams: [{ id: planning.teams[0].id }],
  }
  const problems = validatePlanning(broken).problems
  const paths = problems.map((p) => p.path)
  for (const path of ['responsibles[1].members[1]', 'responsibles[1].members[2]', 'activities[0].teamIds[0]', 'teams[0].name']) {
    assert.ok(paths.includes(path), `missing ${path} — got ${paths.join(', ')}`)
  }
  assert.match(problems.find((p) => p.path === 'responsibles[1].members[1]')!.message, /no Responsible/)
  assert.match(problems.find((p) => p.path === 'responsibles[1].members[2]')!.message, /itself/)
  assert.match(problems.find((p) => p.path === 'activities[0].teamIds[0]')!.message, /no Team/)

  // a member listed twice, and an empty list — the model writes neither
  const repeated = { ...planning, responsibles: [planning.responsibles[0], { ...team, members: [nc, nc] }] }
  assert.deepEqual(validatePlanning(repeated).problems.map((p) => p.path), ['responsibles[1].members[1]'])
  assert.match(validatePlanning(repeated).problems[0].message, /twice/)
  const empty = { ...planning, responsibles: [planning.responsibles[0], { ...team, members: [] }] }
  assert.deepEqual(validatePlanning(empty).problems.map((p) => p.path), ['responsibles[1].members'])

  // members that aren't a list of ids are a shape problem
  const garbled = { ...planning, responsibles: [planning.responsibles[0], { ...team, members: 'tous' }] }
  assert.deepEqual(validatePlanning(garbled).problems.map((p) => p.path), ['responsibles[1].members'])
  // …and a file with no teams list at all is missing one
  const { teams: _, ...noTeams } = doc
  assert.deepEqual(validatePlanning(noTeams).problems.map((p) => p.path), ['teams'])
})

test('validatePlanning reports a dangling starting Day and a numbering outside its closed sets', () => {
  const { doc } = fullCamp()
  const [ac, repas] = doc.categories
  const anchored = { ...ac, numbering: { strategy: 'camp-number', scope: 'track', anchorDayId: doc.days[1].id } }
  assert.deepEqual(validatePlanning({ ...doc, categories: [anchored, repas] }), { ok: true, problems: [] })

  const broken = {
    ...doc,
    categories: [
      { ...ac, numbering: { strategy: 'roman', scope: 'patrol', anchorDayId: 'veille' } },
      { ...repas, numbering: 'par jour', prefix: 3 },
    ],
  }
  const problems = validatePlanning(broken).problems
  assert.deepEqual(problems.map((p) => p.path).sort(), [
    'categories[0].numbering.anchorDayId', 'categories[0].numbering.scope', 'categories[0].numbering.strategy',
    'categories[1].numbering', 'categories[1].prefix',
  ])
  assert.match(problems.find((p) => p.path === 'categories[0].numbering.strategy')!.message, /day-number/)
  assert.match(problems.find((p) => p.path === 'categories[0].numbering.anchorDayId')!.message, /no Day/)

  // a numbering must say how it counts; only the starting Day is optional
  const vague = { ...doc, categories: [{ ...ac, numbering: { anchorDayId: null, cadence: 'weekly' } }, repas] }
  assert.deepEqual(validatePlanning(vague).problems.map((p) => p.path).sort(),
    ['categories[0].numbering.scope', 'categories[0].numbering.strategy'])
})

test('validatePlanning accepts a common activity, and blames only the Day when the Day is missing', () => {
  const { doc } = fullCamp()
  const { trackId: _, ...common } = doc.activities[0]
  assert.deepEqual(validatePlanning({ ...doc, activities: [common, doc.activities[1]] }), { ok: true, problems: [] })
  assert.deepEqual(validatePlanning({ ...doc, activities: [{ ...common, trackId: null }] }), { ok: true, problems: [] })

  // a dangling Day with a perfectly good Track: the Day is the problem
  const orphan = { ...doc, activities: [{ ...doc.activities[0], dayId: 'aucun-jour' }] }
  assert.deepEqual(validatePlanning(orphan).problems.map((p) => p.path), ['activities[0].dayId'])
})

test('validatePlanning reports a planning with no Track, and a Day hiding one that doesn’t exist', () => {
  const { doc, track1 } = fullCamp()
  const hiding = hideTrack(doc, doc.days[0].id, track1)
  assert.deepEqual(validatePlanning(hiding), { ok: true, problems: [] })

  // both problems, and the unrelated broken start date, in ONE pass
  const broken = {
    ...hiding,
    startDate: '2026-7-1',
    days: [{ ...hiding.days[0], hiddenTrackIds: [track1, 'fantôme'] }, hiding.days[1]],
    tracks: [],
    activities: [],
  }
  const problems = validatePlanning(broken).problems
  const paths = problems.map((p) => p.path)
  assert.ok(paths.includes('tracks'), paths.join(', '))
  assert.ok(paths.includes('days[0].hiddenTrackIds[1]'), paths.join(', '))
  assert.ok(paths.includes('startDate'), paths.join(', '))
  assert.match(problems.find((p) => p.path === 'tracks')!.message, /at least one Track/)
  assert.match(problems.find((p) => p.path === 'days[0].hiddenTrackIds[1]')!.message, /fantôme/)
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


test('removeResponsible drops the person and unassigns their activities', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  planning = addResponsible(planning, { abbrev: 'ML', name: 'Marie Lefèvre' })
  const [nc, ml] = planning.responsibles.map((r) => r.id)
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleIds: [nc],
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track1, start: '14:00', end: '16:00',
    label: 'Grand jeu', responsibleIds: [ml],
  })
  planning = addActivity(planning, {
    dayId: tuesday.id, trackId: tuesday.track2, start: '14:00', end: '16:00',
    label: 'Atelier', responsibleIds: [nc],
  })

  const after = removeResponsible(planning, nc)
  assert.deepEqual(after.responsibles.map((r) => r.abbrev), ['ML'])
  // every activity that pointed at JG is now simply unassigned — the field
  // is gone, not left holding an id nothing answers to
  assert.deepEqual(after.activities.map((a) => a.responsibleIds), [undefined, [ml], undefined])
  assert.ok(!('responsibleIds' in after.activities[0]))
  // the rest of each activity is untouched
  assert.deepEqual(after.activities[1], planning.activities[1])
  const { responsibleIds, ...restOfConstructions } = planning.activities[0]
  assert.deepEqual(after.activities[0], restOfConstructions)

  // the result is a document the model itself considers valid — which is
  // exactly what leaving the dangling ids behind would have cost us
  assert.deepEqual(validatePlanning(after), { ok: true, problems: [] })
  assert.throws(() => removeResponsible(planning, 'nope'), /no Responsible/)
})

test('removeResponsible never touches its input document', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'NC', name: 'Noémie Charrière' })
  const nc = planning.responsibles[0].id
  planning = addActivity(planning, {
    dayId: monday.id, trackId: monday.track, start: '09:00', end: '10:30',
    label: 'Constructions', responsibleIds: [nc],
  })
  const snapshot = structuredClone(planning)
  removeResponsible(planning, nc)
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

test('a Day field holds a value per Day, and keeps them through a rename', () => {
  const { doc, monday, tuesday } = twoDayCamp()
  assert.deepEqual([doc.dayFields, doc.trackFields, doc.planningFields], [[], [], []])
  let planning = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  const field = planning.dayFields[0]
  assert.match(field.id, UUID)
  assert.deepEqual(field, { id: field.id, type: 'text', name: 'Remarque', content: {} })

  // most Days are empty, and that is the normal case
  planning = setDayFieldValue(planning, field.id, tuesday.id, 'Shabbat')
  assert.deepEqual(planning.dayFields[0].content, { [tuesday.id]: 'Shabbat' })
  // keyed: a second value for the same Day replaces the first
  planning = setDayFieldValue(planning, field.id, tuesday.id, 'Shabbat — pas de feu')
  assert.deepEqual(planning.dayFields[0].content, { [tuesday.id]: 'Shabbat — pas de feu' })
  planning = setDayFieldValue(planning, field.id, monday.id, 'Arrivée')

  const renamed = renameHeaderField(planning, field.id, 'Notes du jour')
  assert.equal(renamed.dayFields[0].name, 'Notes du jour')
  assert.equal(renamed.dayFields[0].id, field.id)
  assert.deepEqual(renamed.dayFields[0].content, planning.dayFields[0].content)

  // null clears a value, leaving no key behind
  assert.deepEqual(setDayFieldValue(planning, field.id, monday.id, null).dayFields[0].content,
    { [tuesday.id]: 'Shabbat — pas de feu' })
  assert.throws(() => setDayFieldValue(planning, field.id, 'nope', 'X'), /no Day/)
  assert.throws(() => setDayFieldValue(planning, 'nope', monday.id, 'X'), /no Day field/)
  assert.throws(() => renameHeaderField(planning, 'nope', 'X'), /no header field/)
})

test('a Track field holds a value per Day and Track — a Day leader per patrol', () => {
  const { doc, monday, tuesday, track1, track2 } = twoDayCamp()
  let planning = addHeaderField(doc, 'track', { name: 'Chef de jour', type: 'text' })
  const field = planning.trackFields[0].id
  planning = setTrackFieldValue(planning, field, monday.id, track1, 'LuB - CC')
  planning = setTrackFieldValue(planning, field, monday.id, track2, 'HuR')
  planning = setTrackFieldValue(planning, field, tuesday.id, track2, 'HuR')
  assert.deepEqual(planning.trackFields[0].content, {
    [monday.id]: { [track1]: 'LuB - CC', [track2]: 'HuR' },
    [tuesday.id]: { [track2]: 'HuR' },
  })
  assert.equal(renameHeaderField(planning, field, 'CdJ').trackFields[0].content, planning.trackFields[0].content)

  // clearing the last value of a Day leaves no empty map for it
  planning = setTrackFieldValue(planning, field, tuesday.id, track2, null)
  assert.deepEqual(Object.keys(planning.trackFields[0].content), [monday.id])
  assert.throws(() => setTrackFieldValue(planning, field, 'nope', track1, 'X'), /no Day/)
  assert.throws(() => setTrackFieldValue(planning, field, monday.id, 'nope', 'X'), /no Track/)
  // a field is set through the function for the list it is in
  assert.throws(() => setDayFieldValue(planning, field, monday.id, 'X'), /no Day field/)
})

test('a planning field holds one value', () => {
  let planning = addHeaderField(createPlanning('Camp', { dayCount: 1 }), 'planning', { name: 'Lieu', type: 'text' })
  const field = planning.planningFields[0]
  assert.deepEqual(field, { id: field.id, type: 'text', name: 'Lieu' })
  planning = setPlanningFieldValue(planning, field.id, 'Les Pléiades')
  assert.equal(planning.planningFields[0].content, 'Les Pléiades')
  assert.equal(renameHeaderField(planning, field.id, 'Endroit').planningFields[0].content, 'Les Pléiades')
  assert.ok(!('content' in setPlanningFieldValue(planning, field.id, null).planningFields[0]))
  assert.throws(() => setPlanningFieldValue(planning, 'nope', 'X'), /no planning field/)
})

test('a field typed Responsible or Team holds an id that must resolve', () => {
  const { doc, monday, track1 } = twoDayCamp()
  let planning = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie B.' })
  planning = addTeam(planning, { name: 'Lynx' })
  const jos = planning.responsibles[0].id
  const lynx = planning.teams[0].id
  planning = addHeaderField(planning, 'track', { name: 'Chef de jour', type: 'responsible' })
  planning = addHeaderField(planning, 'day', { name: 'Vaisselle', type: 'team' })
  planning = addHeaderField(planning, 'planning', { name: 'Coach', type: 'responsible' })
  const [chef, dishes, coach] = [planning.trackFields[0].id, planning.dayFields[0].id, planning.planningFields[0].id]

  planning = setTrackFieldValue(planning, chef, monday.id, track1, jos)
  planning = setDayFieldValue(planning, dishes, monday.id, lynx)
  planning = setPlanningFieldValue(planning, coach, jos)
  // the same person as on activities: a rename shows through the field
  const renamed = renameResponsible(planning, jos, { name: 'Jonas Schmid' })
  const leader = renamed.trackFields[0].content[monday.id][track1]
  assert.equal(renamed.responsibles.find((r) => r.id === leader)?.name, 'Jonas Schmid')

  // a value of the wrong kind for the field's type is refused
  assert.throws(() => setTrackFieldValue(planning, chef, monday.id, track1, 'Jonas'), /no Responsible/)
  assert.throws(() => setTrackFieldValue(planning, chef, monday.id, track1, lynx), /no Responsible/)
  assert.throws(() => setDayFieldValue(planning, dishes, monday.id, jos), /no Team/)
  assert.throws(() => setPlanningFieldValue(planning, coach, 'nope'), /no Responsible/)
})

test('deleting a field takes its values with it', () => {
  const { doc, monday } = twoDayCamp()
  let planning = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  planning = addHeaderField(planning, 'day', { name: 'Météo', type: 'text' })
  planning = addHeaderField(planning, 'planning', { name: 'Lieu', type: 'text' })
  const [note, weather] = planning.dayFields
  planning = setDayFieldValue(planning, note.id, monday.id, 'Arrivée')
  planning = setPlanningFieldValue(planning, planning.planningFields[0].id, 'Les Pléiades')

  const after = removeHeaderField(planning, note.id)
  assert.deepEqual(after.dayFields, [weather])
  assert.ok(!JSON.stringify(after).includes('Arrivée'))
  assert.deepEqual(removeHeaderField(after, after.planningFields[0].id).planningFields, [])
  assert.throws(() => removeHeaderField(planning, 'nope'), /no header field/)
})

/** A camp with one field of each kind, every one holding a value on
 *  Monday — and on Tuesday for the Day and Track fields. */
function campWithFields() {
  const camp = twoDayCamp()
  const { monday, tuesday, track1, track2 } = camp
  let doc = addResponsible(camp.doc, { abbrev: 'LuB', name: 'Lucie B.' })
  doc = addResponsible(doc, { abbrev: 'HuR', name: 'Hugo R.' })
  doc = addTeam(doc, { name: 'Lynx' })
  const [jos, alr] = doc.responsibles.map((r) => r.id)
  const lynx = doc.teams[0].id
  doc = addHeaderField(doc, 'track', { name: 'Chef de jour', type: 'responsible' })
  doc = addHeaderField(doc, 'day', { name: 'Vaisselle', type: 'team' })
  doc = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'Coach', type: 'responsible' })
  doc = addHeaderField(doc, 'planning', { name: 'Patrouille à l’honneur', type: 'team' })
  const chef = doc.trackFields[0].id
  const [dishes, note] = doc.dayFields.map((f) => f.id)
  const [coach, honour] = doc.planningFields.map((f) => f.id)
  doc = setTrackFieldValue(doc, chef, monday.id, track1, jos)
  doc = setTrackFieldValue(doc, chef, monday.id, track2, alr)
  doc = setTrackFieldValue(doc, chef, tuesday.id, track2, alr)
  doc = setDayFieldValue(doc, dishes, monday.id, lynx)
  doc = setDayFieldValue(doc, note, monday.id, 'Arrivée')
  doc = setDayFieldValue(doc, note, tuesday.id, 'Shabbat')
  doc = setPlanningFieldValue(doc, coach, jos)
  doc = setPlanningFieldValue(doc, honour, lynx)
  return { ...camp, doc, jos, alr, lynx }
}

test('removing a Day or a Track removes its values from every field', () => {
  const { doc, monday, tuesday, track1, track2, jos, alr } = campWithFields()
  const noMonday = removeDay(doc, monday.id)
  assert.deepEqual(noMonday.trackFields[0].content, { [tuesday.id]: { [track2]: alr } })
  assert.deepEqual(noMonday.dayFields.map((f) => f.content), [{}, { [tuesday.id]: 'Shabbat' }])
  assert.deepEqual(validatePlanning(noMonday), { ok: true, problems: [] })

  // Tuesday had a value on track2 only: removing track2 leaves Tuesday nothing
  const noTrack2 = removeTrack(doc, track2)
  assert.deepEqual(noTrack2.trackFields[0].content, { [monday.id]: { [track1]: jos } })
  assert.deepEqual(noTrack2.dayFields, doc.dayFields)
  assert.deepEqual(validatePlanning(noTrack2), { ok: true, problems: [] })
})

test('removing a Responsible or a Team clears the field values naming it', () => {
  const { doc, monday, tuesday, track2, jos, alr, lynx } = campWithFields()
  const noJos = removeResponsible(doc, jos)
  assert.deepEqual(noJos.trackFields[0].content, { [monday.id]: { [track2]: alr }, [tuesday.id]: { [track2]: alr } })
  assert.ok(!('content' in noJos.planningFields[0]))
  assert.deepEqual(noJos.planningFields[1], doc.planningFields[1])
  assert.deepEqual(validatePlanning(noJos), { ok: true, problems: [] })

  const noLynx = removeTeam(doc, lynx)
  assert.deepEqual(noLynx.dayFields[0].content, {})
  assert.ok(!('content' in noLynx.planningFields[1]))
  // a text field that happens to hold the same string is text, not a reference
  assert.deepEqual(removeTeam(setDayFieldValue(doc, doc.dayFields[1].id, monday.id, lynx), lynx).dayFields[1].content[monday.id], lynx)
  assert.deepEqual(validatePlanning(noLynx), { ok: true, problems: [] })
})

test('header field functions never touch their input document', () => {
  const { doc, monday, track1, jos, lynx } = campWithFields()
  const snapshot = structuredClone(doc)
  addHeaderField(doc, 'day', { name: 'X', type: 'text' })
  renameHeaderField(doc, doc.dayFields[0].id, 'Y')
  setDayFieldValue(doc, doc.dayFields[1].id, monday.id, null)
  setTrackFieldValue(doc, doc.trackFields[0].id, monday.id, track1, null)
  setPlanningFieldValue(doc, doc.planningFields[0].id, null)
  removeHeaderField(doc, doc.dayFields[0].id)
  removeDay(doc, monday.id)
  removeTrack(doc, track1)
  removeResponsible(doc, jos)
  removeTeam(doc, lynx)
  assert.deepEqual(doc, snapshot)
})

test('a planning with header fields validates clean, and keeps fields it doesn’t know', () => {
  const { doc } = campWithFields()
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
  const fromANewerApp = {
    ...doc,
    dayFields: doc.dayFields.map((f) => ({ ...f, width: 2 })),
    trackFields: doc.trackFields.map((f) => ({ ...f, hiddenOnPhone: true })),
    planningFields: doc.planningFields.map((f) => ({ ...f, printed: false })),
  }
  assert.deepEqual(validatePlanning(fromANewerApp), { ok: true, problems: [] })
})

test('validatePlanning reports every broken header field, with the path to it', () => {
  const { doc, monday, tuesday, track1 } = campWithFields()
  const [dishes, note] = doc.dayFields
  const [coach, honour] = doc.planningFields
  const chef = doc.trackFields[0]
  const at = (...keys: string[]) => keys.map((k) => `[${JSON.stringify(k)}]`).join('')
  const broken = {
    ...doc,
    dayFields: [
      { ...dishes, type: 'emoji' },
      { ...note, content: { [monday.id]: 7, veille: 'Préparatifs' } },
      { ...note, id: 'x', name: undefined, content: 'Arrivée' },
    ],
    trackFields: [
      { ...chef, content: { [monday.id]: { [track1]: 'parti', fantôme: chef.content[monday.id][track1] }, jadis: {}, [tuesday.id]: 'HuR' } },
    ],
    planningFields: [{ ...coach, content: 12 }, { ...honour, content: 'dissoute' }, { ...coach }],
  }
  const problems = validatePlanning(broken).problems
  const paths = problems.map((p) => p.path).sort()
  assert.deepEqual(paths, [
    'dayFields[0].type',
    `dayFields[1].content${at(monday.id)}`,
    `dayFields[1].content${at('veille')}`,
    'dayFields[2].content',
    'dayFields[2].name',
    `planningFields[0].content`,
    `planningFields[1].content`,
    `planningFields[2].id`,
    `trackFields[0].content${at('jadis')}`,
    `trackFields[0].content${at(monday.id, 'fantôme')}`,
    `trackFields[0].content${at(monday.id, track1)}`,
    `trackFields[0].content${at(tuesday.id)}`,
  ].sort())
  const message = (path: string) => problems.find((p) => p.path === path)!.message
  assert.match(message('dayFields[0].type'), /"text", "responsible", "team"/)
  assert.match(message(`dayFields[1].content${at('veille')}`), /no Day/)
  assert.match(message(`trackFields[0].content${at(monday.id, 'fantôme')}`), /no Track/)
  assert.match(message(`trackFields[0].content${at(monday.id, track1)}`), /no Responsible/)
  assert.match(message('planningFields[1].content'), /no Team/)
  assert.match(message('planningFields[2].id'), /duplicate/)

  // …and a file with no field lists at all is missing them
  const { dayFields: _d, trackFields: _t, planningFields: _p, ...bare } = doc
  assert.deepEqual(validatePlanning(bare).problems.map((p) => p.path), ['dayFields', 'trackFields', 'planningFields'])
})

test('a field’s type is checked when it is declared, not only when the file is read', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const fromASelect = 'emoji' as unknown as 'text'
  assert.throws(() => addHeaderField(doc, 'day', { name: 'X', type: fromASelect }), /type/)
  assert.throws(() => addHeaderField(doc, 'week' as unknown as 'day', { name: 'X', type: 'text' }), /list/)
})

test('validatePlanning reads a null field value as absent, as for every optional', () => {
  const { doc, monday, track1 } = campWithFields()
  const withNulls = {
    ...doc,
    dayFields: doc.dayFields.map((f) => ({ ...f, content: { ...f.content, [monday.id]: null } })),
    trackFields: doc.trackFields.map((f) => ({ ...f, content: { ...f.content, [monday.id]: { [track1]: null } } })),
  }
  assert.deepEqual(validatePlanning(withNulls), { ok: true, problems: [] })
})

test('a header field id is unique across the three lists', () => {
  const { doc } = campWithFields()
  const shared = { ...doc, trackFields: [{ ...doc.trackFields[0], id: doc.dayFields[0].id }] }
  const problems = validatePlanning(shared).problems
  assert.deepEqual(problems.map((p) => p.path), ['trackFields[0].id'])
  assert.match(problems[0].message, /duplicate/)
})

test('an id that is also an Object property name is still just a key', () => {
  // a hand-edited file may name a Day anything; the value must land on it
  const base = createPlanning('Camp', { dayCount: 1 })
  let doc = { ...base, days: [{ id: '__proto__' }], tracks: [{ id: 'constructor', label: '' }] }
  doc = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  doc = addHeaderField(doc, 'track', { name: 'CdJ', type: 'text' })
  doc = setDayFieldValue(doc, doc.dayFields[0].id, '__proto__', 'Arrivée')
  doc = setTrackFieldValue(doc, doc.trackFields[0].id, '__proto__', 'constructor', 'LuB')
  assert.deepEqual(Object.entries(doc.dayFields[0].content), [['__proto__', 'Arrivée']])
  assert.deepEqual(JSON.parse(JSON.stringify(doc.trackFields[0].content)), JSON.parse('{"__proto__":{"constructor":"LuB"}}'))
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
  const cleared = setTrackFieldValue(doc, doc.trackFields[0].id, '__proto__', 'constructor', null)
  assert.deepEqual(Object.keys(cleared.trackFields[0].content), [])
})

/** Three activities on Monday's Track, labelled A, B, C. */
function threeActivities() {
  const camp = campWithCategories()
  let doc = camp.doc
  for (const [label, start, end] of [['A', '08:00', '09:00'], ['B', '09:00', '10:00'], ['C', '10:00', '11:00']]) {
    doc = addActivity(doc, { dayId: camp.monday.id, trackId: camp.monday.track, start, end, label })
  }
  return { doc, ids: doc.activities.map((a) => a.id) }
}

test('setActivityLabel writes one label, and several at once', () => {
  const { doc, ids } = threeActivities()
  const one = setActivityLabel(doc, [ids[0]], 'Veillée')
  assert.deepEqual(one.activities.map((a) => a.label), ['Veillée', 'B', 'C'])
  const many = setActivityLabel(doc, [ids[0], ids[2]], 'Jeu')
  assert.deepEqual(many.activities.map((a) => a.label), ['Jeu', 'B', 'Jeu'])
  assert.deepEqual(doc.activities.map((a) => a.label), ['A', 'B', 'C'], 'the input is not mutated')
  assert.deepEqual(validatePlanning(many), { ok: true, problems: [] })
})

test('setActivityLabel: an empty label is legal, an empty list is a no-op, an unknown id throws', () => {
  const { doc, ids } = threeActivities()
  const blank = setActivityLabel(doc, [ids[1]], '')
  assert.equal(blank.activities[1].label, '')
  assert.deepEqual(validatePlanning(blank), { ok: true, problems: [] })
  assert.deepEqual(setActivityLabel(doc, [], 'X'), doc)
  assert.throws(() => setActivityLabel(doc, [ids[0], 'nope'], 'X'), /no Activity/)
})

test('setActivityLabel leaves the library and the version alone', () => {
  const { doc, ids } = threeActivities()
  const out = setActivityLabel(doc, ids, 'Z')
  assert.deepEqual(out.library, doc.library)
  assert.equal(out.version, 3)
})

test('the widened setters write to several activities, and clear with null', () => {
  const { doc, ids } = threeActivities()
  const some = [ids[0], ids[2]]

  let d = setActivityCategory(doc, some, 'ac')
  assert.deepEqual(d.activities.map((a) => a.categoryId), ['ac', undefined, 'ac'])
  d = setActivityCategory(d, some, null)
  assert.ok(d.activities.every((a) => !('categoryId' in a)))

  d = addResponsible(doc, { abbrev: 'ZX', name: 'Zed' })
  const r = d.responsibles[0].id
  d = setActivityResponsible(d, some, [r])
  assert.deepEqual(d.activities.map((a) => a.responsibleIds), [[r], undefined, [r]])
  d = setActivityResponsible(d, some, [])
  assert.ok(d.activities.every((a) => !('responsibleIds' in a)))

  d = addTeam(doc, { name: 'Lynx' })
  const t = d.teams[0].id
  d = setActivityTeam(d, some, [t])
  assert.deepEqual(d.activities.map((a) => a.teamIds), [[t], undefined, [t]])
  d = setActivityTeam(d, some, [])
  assert.ok(d.activities.every((a) => !('teamIds' in a)))
})

test('the widened setters refuse an unknown id without changing anything', () => {
  const { doc, ids } = threeActivities()
  assert.throws(() => setActivityCategory(doc, [ids[0], 'nope'], 'ac'), /no Activity/)
  assert.throws(() => setActivityTeam(doc, [ids[0], 'nope'], []), /no Activity/)
  assert.throws(() => setActivityResponsible(doc, [ids[0], 'nope'], []), /no Activity/)
  assert.equal(setActivityCategory(doc, [], 'ac'), doc)
})

import { mergeTeam, moveTeam, sortTeams, teamNameTaken, teamUsage } from '../src/model.ts'

test('mergeTeam re-points activities and header cells, once, and the loser goes', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  doc = addTeam(addTeam(addTeam(doc, { name: 'Lynx' }), { name: 'Lynxs' }), { name: '' })
  const [a, b, c] = doc.teams.map((t) => t.id)
  const at = (label: string, start: string, end: string) => {
    doc = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end, label })
    return doc.activities[doc.activities.length - 1].id
  }
  const one = at('un', '09:00', '10:00')
  const both = at('deux', '10:00', '11:00')
  at('trois', '11:00', '12:00')
  doc = setActivityTeam(doc, [one], [b])
  doc = setActivityTeam(doc, [both], [b, a])
  assert.equal(teamUsage(doc, b), 2)
  const merged = mergeTeam(doc, b, a)
  assert.deepEqual(merged.teams.map((t) => t.id), [a, c])
  assert.deepEqual(merged.activities[0].teamIds, [a])
  assert.deepEqual(merged.activities[1].teamIds, [a], 'a Team held twice is held once')
  assert.equal(teamUsage(merged, a), 2)
  assert.equal(validatePlanning(merged).ok, true)
  assert.throws(() => mergeTeam(doc, a, a))
  // an empty name of the survivor is filled from the loser
  assert.equal(mergeTeam(doc, a, c).teams.find((t) => t.id === c)!.name, 'Lynx')
  assert.equal(mergeTeam(doc, c, a).teams.find((t) => t.id === a)!.name, 'Lynx')
})

test('mergeTeam re-points a header field of type team, and only those', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  doc = addTeam(addTeam(doc, { name: 'A' }), { name: 'B' })
  const [a, b] = doc.teams.map((t) => t.id)
  doc = addHeaderField(doc, 'day', { name: 'Équipe du jour', type: 'team' })
  const field = doc.dayFields[0].id
  doc = setDayFieldValue(doc, field, doc.days[0].id, b)
  assert.deepEqual(mergeTeam(doc, b, a).dayFields[0].content, { [doc.days[0].id]: a })
})

test('moveTeam and sortTeams reorder the document; teamNameTaken is exact', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  for (const name of ['Zèbres', 'Alouettes', 'Élans']) doc = addTeam(doc, { name })
  const [z, a, e] = doc.teams.map((t) => t.id)
  assert.deepEqual(moveTeam(doc, z, 2).teams.map((t) => t.id), [a, e, z])
  assert.throws(() => moveTeam(doc, z, 3))
  assert.deepEqual(sortTeams(doc).teams.map((t) => t.id), [a, e, z])
  assert.equal(teamNameTaken(doc, 'Élans'), true)
  assert.equal(teamNameTaken(doc, 'élans'), false)
  assert.equal(teamNameTaken(doc, 'Élans', e), false, 'a Team does not clash with itself')
})

import {
  CATEGORY_PALETTE, categoryLibraryCount, categoryNameTaken, categoryUsage, moveCategory, nextCategoryColor,
  removeCategory, sortCategories,
} from '../src/model.ts'

test('removeCategory clears its activities and deletes its library entries, and only those', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  doc = addCategory(addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#d9534f', numbering: { strategy: 'day-number', scope: 'day' } }),
    { id: 'repas', name: 'Repas', color: '#37b26c' })
  const at = (label: string, start: string, end: string, categoryId: string) => {
    doc = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end, label, categoryId })
  }
  at('a', '09:00', '10:00', 'jeu')
  at('b', '10:00', '11:00', 'repas')
  doc = addLibraryEntry(doc, { label: 'Grand jeu', categoryId: 'jeu', defaultDurationMinutes: 60 })
  doc = addLibraryEntry(doc, { label: 'Dîner', categoryId: 'repas', defaultDurationMinutes: 60 })
  assert.equal(categoryUsage(doc, 'jeu'), 1)
  assert.equal(categoryLibraryCount(doc, 'jeu'), 1)
  const out = removeCategory(doc, 'jeu')
  assert.deepEqual(out.categories.map((c) => c.id), ['repas'])
  assert.equal(out.activities[0].categoryId, undefined)
  assert.equal('categoryId' in out.activities[0], false)
  assert.equal(out.activities[1].categoryId, 'repas')
  assert.deepEqual(out.library.map((e) => e.label), ['Dîner'])
  assert.equal(validatePlanning(out).ok, true)
  assert.throws(() => removeCategory(doc, 'nope'))
})

test('a new Category takes the next unused palette colour, and the palette goes round', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  assert.equal(nextCategoryColor(doc), CATEGORY_PALETTE[0])
  doc = addCategory(doc, { id: 'a', name: 'A', color: CATEGORY_PALETTE[0].toUpperCase() })
  doc = addCategory(doc, { id: 'b', name: 'B', color: '#123456' })
  assert.equal(nextCategoryColor(doc), CATEGORY_PALETTE[1])
  CATEGORY_PALETTE.forEach((c, i) => { doc = addCategory(doc, { id: `p${i}`, name: `P${i}`, color: c }) })
  assert.equal(nextCategoryColor(doc), CATEGORY_PALETTE[doc.categories.length % CATEGORY_PALETTE.length])
})

test('moveCategory and sortCategories reorder the document; categoryNameTaken is exact', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  for (const [id, name] of [['z', 'Zen'], ['a', 'Atelier'], ['e', 'Éveil']]) doc = addCategory(doc, { id, name, color: '#000000' })
  assert.deepEqual(moveCategory(doc, 'z', 2).categories.map((c) => c.id), ['a', 'e', 'z'])
  assert.throws(() => moveCategory(doc, 'z', 3))
  assert.deepEqual(sortCategories(doc).categories.map((c) => c.id), ['a', 'e', 'z'])
  assert.equal(categoryNameTaken(doc, 'Zen'), true)
  assert.equal(categoryNameTaken(doc, 'zen'), false)
  assert.equal(categoryNameTaken(doc, 'Zen', 'z'), false)
})

test('the four cells of the prefix/numbering table, on a box (editors 347)', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  const numbering = { strategy: 'day-number', scope: 'day' } as const
  doc = addCategory(doc, { id: 'both', name: 'Both', color: '#000000', prefix: 'AC', numbering })
  doc = addCategory(doc, { id: 'num', name: 'Num', color: '#000000', numbering })
  doc = addCategory(doc, { id: 'pre', name: 'Pre', color: '#000000', prefix: 'AC' })
  doc = addCategory(doc, { id: 'none', name: 'None', color: '#000000' })
  const ids = ['both', 'num', 'pre', 'none'].map((categoryId, i) => {
    doc = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: `0${i + 5}:00`, end: `0${i + 6}:00`, label: 'x', categoryId })
    return doc.activities[doc.activities.length - 1].id
  })
  assert.deepEqual(ids.map((id) => computeActivityPrefix(doc, id)), ['AC 1.1', '1.1', 'AC', null])
})

import {
  addResponsibleMember, mergeResponsible, moveResponsible, responsibleNameTaken, responsibleUsage, sortResponsibles,
} from '../src/model.ts'
import { upgradePlanning } from '../src/model.ts'

function staff() {
  let doc = createPlanning('Camp', { dayCount: 1 })
  doc = addResponsible(doc, { abbrev: 'MG', name: '' })
  doc = addResponsible(doc, { abbrev: '', name: 'Marion Gasser', role: 'Intendance' })
  doc = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie Borel' })
  doc = addResponsible(doc, { abbrev: 'ET', name: 'Équipe Thème', isTeam: true })
  const [mg, marion, lub, team] = doc.responsibles.map((r) => r.id)
  return { doc, mg, marion, lub, team }
}

test('a team is what isTeam says, not what its members say: an emptied team stays a team (editors 334)', () => {
  let { doc, lub, team } = staff()
  assert.equal(doc.responsibles[3].isTeam, true)
  assert.equal('members' in doc.responsibles[3], false)
  doc = addResponsibleMember(doc, team, lub)
  assert.deepEqual(doc.responsibles[3].members, [lub])
  assert.equal(addResponsibleMember(doc, team, lub), doc, 'adding a member already there is a no-op')
  assert.throws(() => addResponsibleMember(doc, lub, team), /only a team/)
  assert.throws(() => addResponsibleMember(doc, team, team))
  // removing the last member, and deleting the last member, both leave the team
  assert.equal(setResponsibleMembers(doc, team, []).responsibles[3].isTeam, true)
  const gone = removeResponsible(doc, lub)
  assert.equal(gone.responsibles.find((r) => r.id === team)?.isTeam, true)
  assert.equal('members' in gone.responsibles.find((r) => r.id === team)!, false)
  assert.equal(validatePlanning(gone).ok, true)
  // listing members makes a team of a person
  assert.equal(setResponsibleMembers(doc, lub, [team]).responsibles[2].isTeam, true)
})

test('mergeResponsible keeps the survivor, fills its empty fields, re-points everything and refuses the divide', () => {
  let { doc, mg, marion, lub, team } = staff()
  doc = addHeaderField(doc, 'day', { name: 'Chef du jour', type: 'responsible' })
  doc = setDayFieldValue(doc, doc.dayFields[0].id, doc.days[0].id, mg)
  doc = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'a', responsibleIds: [mg, marion] })
  doc = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '10:00', end: '11:00', label: 'b', responsibleIds: [mg] })
  doc = setResponsibleMembers(doc, team, [mg, lub])
  assert.equal(responsibleUsage(doc, mg), 2)
  const out = mergeResponsible(doc, mg, marion)
  assert.equal(out.responsibles.some((r) => r.id === mg), false)
  const survivor = out.responsibles.find((r) => r.id === marion)!
  assert.deepEqual([survivor.abbrev, survivor.name, survivor.role], ['MG', 'Marion Gasser', 'Intendance'])
  assert.deepEqual(out.activities.map((a) => a.responsibleIds), [[marion], [marion]])
  assert.deepEqual(out.responsibles.find((r) => r.id === team)!.members, [marion, lub])
  assert.deepEqual(out.dayFields[0].content, { [doc.days[0].id]: marion })
  assert.equal(responsibleUsage(out, marion), 2)
  assert.equal(validatePlanning(out).ok, true)
  assert.throws(() => mergeResponsible(doc, mg, mg))
  assert.throws(() => mergeResponsible(doc, mg, team), /person and a team/)
  assert.throws(() => mergeResponsible(doc, team, mg), /person and a team/)
})

test('merging a team into another unions members and never leaves a team its own member', () => {
  let { doc, mg, lub, team } = staff()
  doc = addResponsible(doc, { abbrev: 'ET2', name: 'Équipe Thème bis', isTeam: true })
  const bis = doc.responsibles[4].id
  doc = setResponsibleMembers(doc, team, [mg, bis])
  doc = setResponsibleMembers(doc, bis, [lub])
  const out = mergeResponsible(doc, bis, team)
  assert.deepEqual(out.responsibles.find((r) => r.id === team)!.members, [mg, lub], 'the winner is not a member of itself')
  assert.equal(validatePlanning(out).ok, true)
})

test('moveResponsible moves among its own kind, sortResponsibles sorts each kind in place', () => {
  let { doc, mg, marion, lub, team } = staff()
  doc = addResponsible(doc, { abbrev: 'A', name: 'Alpha', isTeam: true })
  const alpha = doc.responsibles[4].id
  assert.deepEqual(moveResponsible(doc, lub, 0).responsibles.map((r) => r.id), [lub, mg, marion, team, alpha])
  assert.deepEqual(moveResponsible(doc, alpha, 0).responsibles.map((r) => r.id), [mg, marion, lub, alpha, team])
  assert.throws(() => moveResponsible(doc, lub, 3))
  // MG has no name: it sorts by its abbreviation
  assert.deepEqual(sortResponsibles(doc).responsibles.map((r) => r.id), [lub, marion, mg, alpha, team])
  assert.equal(responsibleNameTaken(doc, 'Alpha'), true)
  assert.equal(responsibleNameTaken(doc, ''), false, 'an empty name is never « taken »')
})

test('upgradePlanning reads isTeam from members when the flag is absent, at the current version too', () => {
  const doc = { version: 3, responsibles: [{ id: 'a', abbrev: 'ET', name: 'Équipe', members: ['b'] }, { id: 'b', abbrev: 'B', name: 'B' }, { id: 'c', abbrev: 'C', name: 'C', isTeam: false, members: ['b'] }] }
  const out = upgradePlanning(doc) as typeof doc & { responsibles: { isTeam?: boolean }[] }
  assert.deepEqual(out.responsibles.map((r) => r.isTeam), [true, undefined, false])
  assert.equal(out.version, 3)
  const clean = { version: 3, responsibles: [{ id: 'b', abbrev: 'B', name: 'B' }] }
  assert.equal(upgradePlanning(clean), clean, 'nothing to fold: the same document back')
  assert.equal((upgradePlanning({ ...doc, version: 4 }) as typeof doc).responsibles, doc.responsibles, 'a newer file is untouched')
})
