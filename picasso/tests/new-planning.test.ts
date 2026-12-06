// What « Nouveau picasso… » asks a leader, and what their answer makes
// (slice 11, ticket 03). The dialog's DOM, the file picker and the window
// switching documents have no test seam — these are the decisions those
// three only carry out.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { CARRY_BOXES, carryOver, copyPlanningForm, copyPlanningOf, newPlanningForm, newPlanningOf, readSeed } from '../src/new-planning.ts'
import type { SeedBoxId } from '../src/new-planning.ts'
import { BROWSERS_HELP_URL, noSavePickerMessage } from '../src/messages.ts'
import { addActivity, addCategory, addHeaderField, addResponsible, addTeam, addTrack, createPlanning, setNotes } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

/** Last year's camp: four days, two Tracks, a troop, a Category and a board
 *  with something on it. */
function lastYear(): PlanningDoc {
  let doc = createPlanning('Camp de la Dent Jaune 2026', { dayCount: 4, startDate: '2026-07-18' })
  doc = addTrack(doc, { label: 'Éclaireurs' })
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#88c0d0' })
  doc = addResponsible(doc, { abbrev: 'MV', name: 'Mireille Vauthey' })
  doc = addTeam(doc, { name: 'Patrouille des Hérons' })
  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'responsible' })
  doc = setNotes(doc, 'Prévoir la pharmacie.')
  return addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:30', label: 'Grand jeu' })
}

test('the form offers the untitled name, no date, and the Day count of the planning on screen', () => {
  const form = newPlanningForm(lastYear(), 'Planning sans titre')
  assert.equal(form.title, 'Planning sans titre')
  assert.equal(form.startDate, '')
  assert.equal(form.dayCount, 4)
  assert.equal(form.heading, 'New picasso')
})

test('every box of the form is unchecked, and they are the five parts of the carry-over table', () => {
  const form = newPlanningForm(lastYear(), 'Untitled planning')
  assert.deepEqual(form.boxes.map((b) => b.id), ['categories', 'responsibles', 'teams', 'fields', 'tracks'])
  assert.deepEqual(form.boxes.map((b) => b.checked), [false, false, false, false, false])
  assert.equal(CARRY_BOXES.every((b) => !b.checked), true)
  // each box says what it brings, as an English source string for the catalog
  for (const box of form.boxes) assert.match(box.label, /^[A-Z]/)
})

test('a planning with no Day at all still offers one, which is the smallest the form accepts', () => {
  const form = newPlanningForm(createPlanning('Vide', { dayCount: 0 }), 'Untitled planning')
  assert.equal(form.dayCount, 1)
})

test('what was typed becomes a choice: a trimmed title, no date for an empty field, a whole number of days', () => {
  const read = readSeed({ title: '  Camp 2027 ', startDate: '', dayCount: '6' }, [])
  assert.equal(read.ok, true)
  assert.ok(read.ok)
  assert.deepEqual(read.choice, { title: 'Camp 2027', startDate: null, dayCount: 6, ticked: [] })
  const dated = readSeed({ title: 'Camp', startDate: '2027-07-10', dayCount: '1' }, [])
  assert.ok(dated.ok)
  assert.equal(dated.choice.startDate, '2027-07-10')
})

test('a nameless planning, a date that is not one and a camp of no days are each refused, by field', () => {
  assert.deepEqual(readSeed({ title: '   ', startDate: '', dayCount: '3' }, []), { ok: false, field: 'title' })
  assert.deepEqual(readSeed({ title: 'Camp', startDate: '2027-02-30', dayCount: '3' }, []), { ok: false, field: 'startDate' })
  for (const bad of ['0', '-2', '', '   ', '2.5', 'trois']) {
    assert.deepEqual(readSeed({ title: 'Camp', startDate: '', dayCount: bad }, []), { ok: false, field: 'dayCount' }, bad)
  }
  // no upper bound is invented: a leader who asks for a long camp gets one
  const long = readSeed({ title: 'Camp', startDate: '', dayCount: '120' }, [])
  assert.ok(long.ok)
  assert.equal(long.choice.dayCount, 120)
})

test('a form that does not ask for a Day count — a copy’s — says nothing about one', () => {
  const read = readSeed({ title: 'Camp 2026 (copie)', startDate: '2026-07-18', dayCount: null }, ['clear-activities'])
  assert.ok(read.ok)
  assert.equal(read.choice.dayCount, null)
  assert.deepEqual(read.choice.ticked, ['clear-activities'])
})

test('the ticked boxes are flags for the model, and an untouched box is no flag at all', () => {
  assert.deepEqual(carryOver([]), {})
  assert.deepEqual(carryOver(['categories', 'tracks']), { categories: true, tracks: true })
  // the copy's own box is not a carry-over flag and never reaches the model as one
  assert.deepEqual(carryOver(['clear-activities']), {})
  assert.deepEqual(carryOver(['categories', 'responsibles', 'teams', 'fields', 'tracks']), {
    categories: true, responsibles: true, teams: true, fields: true, tracks: true,
  })
})

const choice = (ticked: readonly SeedBoxId[] = []) =>
  ({ title: 'Camp 2027', startDate: null, dayCount: 3, ticked })

test('the planning the answer makes has the shape asked for, an empty board and an identity of its own', () => {
  const source = lastYear()
  const next = newPlanningOf(source, choice())
  assert.equal(next.title, 'Camp 2027')
  assert.equal(next.days.length, 3)
  assert.equal(next.startDate, undefined)
  assert.equal(next.activities.length, 0)
  assert.notEqual(next.docId, source.docId)
  // nothing was asked for, so nothing but the always-carried came over
  assert.deepEqual(next.categories, [])
  assert.deepEqual(next.responsibles, [])
  assert.deepEqual(next.teams, [])
  assert.deepEqual(next.dayFields, [])
  assert.equal(next.notes, undefined)
  // the planning on screen is untouched
  assert.equal(source.activities.length, 1)
})

test('a ticked box brings its part, and only its part', () => {
  const source = lastYear()
  const cats = newPlanningOf(source, choice(['categories']))
  assert.deepEqual(cats.categories.map((c) => c.id), source.categories.map((c) => c.id))
  assert.deepEqual(cats.responsibles, [])
  const people = newPlanningOf(source, choice(['responsibles', 'fields']))
  assert.deepEqual(people.responsibles.map((r) => r.name), ['Mireille Vauthey'])
  assert.deepEqual(people.dayFields.map((f) => f.name), ['Chef de jour'])
  assert.deepEqual(people.categories, [])
  const tracks = newPlanningOf(source, choice(['tracks']))
  assert.deepEqual(tracks.tracks.map((tr) => tr.id), source.tracks.map((tr) => tr.id))
})

test('the start date asked for is the one the planning gets', () => {
  const next = newPlanningOf(lastYear(), { title: 'Camp 2027', startDate: '2027-07-10', dayCount: 2, ticked: [] })
  assert.equal(next.startDate, '2027-07-10')
})

test('a browser with no save picker is recommended one, with a page saying why', () => {
  const message = noSavePickerMessage()
  assert.equal(message.persistent, true)
  assert.match(message.key, /Chromium/)
  assert.equal(message.links?.length, 1)
  assert.equal(message.links?.[0].href, BROWSERS_HELP_URL)
  assert.match(BROWSERS_HELP_URL, /^https:\/\/[^ ]+\/aide\/navigateurs\.html$/)
})

// ── « Éditer une copie… » (ticket 04) ────────────────────────────────────

test('the copy’s form arrives named, dated and with one box: it asks for no Day count', () => {
  const source = lastYear()
  const form = copyPlanningForm(source, '(copie)')
  assert.equal(form.heading, 'Edit a copy')
  assert.equal(form.title, 'Camp de la Dent Jaune 2026 (copie)')
  // the old date is offered, so clearing it is a decision and not an accident
  assert.equal(form.startDate, '2026-07-18')
  // a copy keeps the Days it has: the dialog does not ask
  assert.equal(form.dayCount, null)
  assert.deepEqual(form.boxes.map((b) => b.id), ['clear-activities'])
  assert.deepEqual(form.boxes.map((b) => b.checked), [false])
  // one box standing alone needs no legend above it
  assert.equal(form.boxesLabel, undefined)
})

test('a title already ending in the suffix is not suffixed twice, and a planning with no date offers none', () => {
  const twice = copyPlanningForm({ ...lastYear(), title: 'Camp 2026 (copie)' }, '(copie)')
  assert.equal(twice.title, 'Camp 2026 (copie)')
  const undated = copyPlanningForm(createPlanning('Camp', { dayCount: 2 }), '(copie)')
  assert.equal(undated.startDate, '')
})

const copyChoice = (ticked: readonly SeedBoxId[] = [], startDate: string | null = '2026-07-18') =>
  ({ title: 'Camp de la Dent Jaune 2027', startDate, dayCount: null, ticked })

test('the copy carries everything, Activities included, under an identity of its own', () => {
  const source = lastYear()
  const next = copyPlanningOf(source, copyChoice())
  assert.equal(next.title, 'Camp de la Dent Jaune 2027')
  assert.equal(next.days.length, source.days.length)
  assert.deepEqual(next.activities.map((a) => a.label), ['Grand jeu'])
  assert.deepEqual(next.categories.map((c) => c.id), source.categories.map((c) => c.id))
  assert.deepEqual(next.responsibles.map((r) => r.name), ['Mireille Vauthey'])
  assert.equal(next.notes, 'Prévoir la pharmacie.')
  assert.notEqual(next.docId, source.docId)
  assert.equal(next.collab, undefined)
  // the planning on screen is untouched, identity and all
  assert.equal(source.title, 'Camp de la Dent Jaune 2026')
  assert.equal(source.activities.length, 1)
})

test('« vider les activités » empties the board and takes nothing else away', () => {
  const next = copyPlanningOf(lastYear(), copyChoice(['clear-activities']))
  assert.deepEqual(next.activities, [])
  assert.deepEqual(next.annotations, [])
  assert.equal(next.days.length, 4)
  assert.deepEqual(next.categories.map((c) => c.name), ['Jeu'])
  assert.deepEqual(next.teams.map((tm) => tm.name), ['Patrouille des Hérons'])
})

test('a date cleared in the dialog leaves the copy without one', () => {
  const next = copyPlanningOf(lastYear(), copyChoice([], null))
  assert.equal(next.startDate, undefined)
})
