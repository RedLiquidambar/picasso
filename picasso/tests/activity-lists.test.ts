// An Activity holds LISTS of Responsibles and Teams
// (spec: .scratch/picasso-activity-says/, ticket 01): the format, the fold of
// an older file into it, validation, the cascades, the setters and toggles,
// and the clipboard. What the box says of them is board-activities.test.ts.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { planningFrom } from '../src/boot.ts'
import { createStore } from '../src/store.ts'
import {
  addResponsible, addTeam, removeResponsible, removeTeam, setActivityResponsible, setActivityTeam,
  toggleActivityResponsible, toggleActivityTeam, upgradePlanning, validatePlanning,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { boxOf, camp, last, place } from './board-fixtures.ts'

/** Two Responsibles, two Teams, and three Activities: `both` names two of
 *  each, `one` names the first of each, `none` names nobody. */
function fixture() {
  let doc = camp(1, ['Hiboux'])
  for (const [abbrev, name] of [['SM', 'Soline Marchal'], ['BT', 'Bastien Thorel']]) doc = addResponsible(doc, { abbrev, name })
  const [soline, bastien] = doc.responsibles.map((r) => r.id)
  for (const name of ['Écureuils', 'Lynx']) doc = addTeam(doc, { name })
  const [ecureuils, lynx] = doc.teams.map((t) => t.id)
  const at = { dayId: doc.days[0].id, trackId: doc.tracks[0].id }
  let both: string, one: string, none: string
  ;[doc, both] = place(doc, { ...at, start: '09:00', end: '10:00', label: 'Both', responsibleIds: [bastien, soline], teamIds: [lynx, ecureuils] })
  ;[doc, one] = place(doc, { ...at, start: '10:00', end: '11:00', label: 'One', responsibleIds: [soline], teamIds: [ecureuils] })
  ;[doc, none] = place(doc, { ...at, start: '11:00', end: '12:00', label: 'None' })
  const get = (d: PlanningDoc, id: string) => d.activities.find((a) => a.id === id)!
  return { doc, both, one, none, soline, bastien, ecureuils, lynx, get }
}

test('a list keeps the order it was given, and an empty one is not written', () => {
  const { doc, both, none, soline, bastien, lynx, ecureuils, get } = fixture()
  assert.deepEqual(get(doc, both).responsibleIds, [bastien, soline])
  assert.deepEqual(get(doc, both).teamIds, [lynx, ecureuils])
  assert.ok(!('responsibleIds' in get(doc, none)) && !('teamIds' in get(doc, none)))
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
})

test('upgradePlanning folds a version 1 single id into a one-element list', () => {
  const { doc, one, soline, ecureuils, get } = fixture()
  const { responsibleIds: _r, teamIds: _t, ...rest } = get(doc, one)
  const legacy = { ...doc, version: 1, activities: [{ ...rest, responsibleId: soline, teamId: ecureuils }] }
  const up = upgradePlanning(legacy) as PlanningDoc
  assert.equal(up.version, 2)
  assert.deepEqual(up.activities[0].responsibleIds, [soline])
  assert.deepEqual(up.activities[0].teamIds, [ecureuils])
  assert.ok(!('responsibleId' in up.activities[0]) && !('teamId' in up.activities[0]))
  assert.deepEqual(validatePlanning(up), { ok: true, problems: [] })
  assert.equal(legacy.version, 1, 'the input is not modified')
})

test('upgradePlanning reads a legacy null as none, and each field on its own', () => {
  const { doc, one, soline, get } = fixture()
  const { responsibleIds: _r, teamIds: _t, ...rest } = get(doc, one)
  const up = upgradePlanning({ ...doc, version: 1, activities: [{ ...rest, responsibleId: soline, teamId: null }] }) as PlanningDoc
  assert.deepEqual(up.activities[0].responsibleIds, [soline])
  assert.ok(!('teamIds' in up.activities[0]) && !('teamId' in up.activities[0]))
})

test('upgradePlanning leaves alone a document already in the new shape, one holding neither, and a newer one', () => {
  const { doc } = fixture()
  assert.equal(upgradePlanning(doc), doc)
  const plain = { ...doc, version: 1, activities: doc.activities.map((a) => ({ id: a.id, dayId: a.dayId, label: a.label, start: a.start, end: a.end })) }
  assert.deepEqual((upgradePlanning(plain) as PlanningDoc).activities, plain.activities)
  const newer = { ...doc, version: 9 }
  assert.equal(upgradePlanning(newer), newer)
  assert.equal(upgradePlanning('not a planning'), 'not a planning')
})

test('a file saved by an older build opens with its Responsible and Team intact', () => {
  const { doc, one, soline, ecureuils, get } = fixture()
  const { responsibleIds: _r, teamIds: _t, ...rest } = get(doc, one)
  const text = JSON.stringify({ ...doc, version: 1, activities: [{ ...rest, responsibleId: soline, teamId: ecureuils }] })
  const result = planningFrom(text, 'Sans titre')
  assert.ok(result.ok)
  assert.deepEqual(boxOf(result.doc, one).responsibles, ['SM'])
  assert.deepEqual(boxOf(result.doc, one).teams, ['Écureuils'])
})

test('validation reports a non-array, an unknown id, a repeat and an empty list, each at its own path', () => {
  const { doc, one, soline, ecureuils, get } = fixture()
  const with_ = (change: Record<string, unknown>) => ({ ...doc, activities: [{ ...get(doc, one), ...change }] })
  const paths = (d: unknown) => {
    const verdict = validatePlanning(d)
    return verdict.ok ? [] : verdict.problems.map((p) => p.path)
  }
  assert.deepEqual(paths(with_({ responsibleIds: soline })), ['activities[0].responsibleIds'])
  assert.deepEqual(paths(with_({ responsibleIds: [] })), ['activities[0].responsibleIds'])
  assert.deepEqual(paths(with_({ responsibleIds: [soline, 'gone'] })), ['activities[0].responsibleIds[1]'])
  assert.deepEqual(paths(with_({ teamIds: [ecureuils, ecureuils] })), ['activities[0].teamIds[1]'])
  assert.deepEqual(paths(with_({ teamIds: [3] })), ['activities[0].teamIds[0]'])
  assert.deepEqual(paths(with_({ responsibleIds: undefined, teamIds: undefined })), [])
})

test('removing a Responsible or a Team filters every list, and leaves the field absent when nobody else is named', () => {
  const { doc, both, one, none, soline, bastien, ecureuils, lynx, get } = fixture()
  const noSoline = removeResponsible(doc, soline)
  assert.deepEqual(get(noSoline, both).responsibleIds, [bastien])
  assert.ok(!('responsibleIds' in get(noSoline, one)))
  assert.ok(!('responsibleIds' in get(noSoline, none)))
  assert.deepEqual(validatePlanning(noSoline), { ok: true, problems: [] })
  const noEcureuils = removeTeam(doc, ecureuils)
  assert.deepEqual(get(noEcureuils, both).teamIds, [lynx])
  assert.ok(!('teamIds' in get(noEcureuils, one)))
  assert.deepEqual(validatePlanning(noEcureuils), { ok: true, problems: [] })
})

test('the setters replace the whole list over a list of Activities, and an empty list clears it', () => {
  const { doc, both, one, none, soline, bastien, ecureuils, get } = fixture()
  const set = setActivityResponsible(doc, [one, none], [bastien, soline])
  assert.deepEqual(get(set, one).responsibleIds, [bastien, soline])
  assert.deepEqual(get(set, none).responsibleIds, [bastien, soline])
  assert.deepEqual(get(set, both).responsibleIds, get(doc, both).responsibleIds)
  assert.ok(!('responsibleIds' in get(setActivityResponsible(doc, [one], []), one)))
  assert.deepEqual(get(setActivityTeam(doc, [none], [ecureuils]), none).teamIds, [ecureuils])
  assert.ok(!('teamIds' in get(setActivityTeam(doc, [one], []), one)))
  assert.throws(() => setActivityResponsible(doc, [one], ['gone']), /no Responsible/)
  assert.throws(() => setActivityResponsible(doc, [one], [soline, soline]), /twice/)
  assert.throws(() => setActivityTeam(doc, [one], ['gone']), /no Team/)
})

test('the toggles add at the end if absent and remove if present, and refuse an unknown Activity', () => {
  const { doc, both, one, none, soline, bastien, lynx, ecureuils, get } = fixture()
  const added = toggleActivityResponsible(doc, [both, one, none], bastien, true)
  assert.deepEqual(get(added, both).responsibleIds, [bastien, soline], 'already there: unchanged, same place')
  assert.deepEqual(get(added, one).responsibleIds, [soline, bastien])
  assert.deepEqual(get(added, none).responsibleIds, [bastien])
  const removed = toggleActivityResponsible(added, [both, one, none], bastien, false)
  assert.deepEqual(get(removed, both).responsibleIds, [soline])
  assert.ok(!('responsibleIds' in get(removed, none)))
  assert.deepEqual(get(toggleActivityTeam(doc, [one], lynx, true), one).teamIds, [ecureuils, lynx])
  assert.ok(!('teamIds' in get(toggleActivityTeam(doc, [one], ecureuils, false), one)))
  assert.throws(() => toggleActivityResponsible(doc, ['nope'], soline, true), /no Activity/)
  assert.throws(() => toggleActivityTeam(doc, [one], 'gone', true), /no Team/)
})

test('the clipboard carries both lists', () => {
  const { doc, both, bastien, soline, lynx, ecureuils } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: both, column: boxOf(doc, both).column, add: false })
  assert.equal(store.copySelection(), true)
  assert.equal(store.pasteClipboard(), true)
  const copy = last(store.doc.activities)
  assert.notEqual(copy.id, both)
  assert.deepEqual(copy.responsibleIds, [bastien, soline])
  assert.deepEqual(copy.teamIds, [lynx, ecureuils])
})
