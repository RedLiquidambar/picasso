// Cut, copy and paste inside one planning
// (spec: .scratch/picasso-activity-editor/, ticket 08).
//
// Driven at the store, the way the shell drives it: click to select, then the
// verb. Which chord means which verb is the shell's half.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { addCategory, validatePlanning } from '../src/model.ts'
import type { Activity, PlanningDoc } from '../src/model.ts'
import { boxOf, camp, last, place } from './board-fixtures.ts'

/**
 * Three Days of three Tracks. Day 1 holds a morning of three overlapping
 * activities — `un` and `deux` on Hiboux, `trois` on Loutres — and a common
 * `repas`; Day 3 holds `fin` on Castors; Day 2 is empty.
 */
function fixture() {
  let doc = camp(3, ['Hiboux', 'Loutres', 'Castors'])
  const [d1, d2, d3] = doc.days.map((d) => d.id)
  const [hiboux, loutres, castors] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  const categoryId = last(doc.categories).id
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('un', { dayId: d1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Un', categoryId })
  put('deux', { dayId: d1, trackId: hiboux, start: '09:30', end: '11:00', label: 'Deux' })
  put('trois', { dayId: d1, trackId: loutres, start: '09:15', end: '10:15', label: 'Trois' })
  put('repas', { dayId: d1, start: '12:00', end: '13:00', label: 'Repas' })
  put('fin', { dayId: d3, trackId: castors, start: '16:00', end: '17:00', label: 'Fin' })
  return { doc, id, categoryId, days: { d1, d2, d3 }, tracks: { hiboux, loutres, castors } }
}

/** A store in edit mode with `ids` selected, the first by a plain click and
 *  the rest by Ctrl-click. */
function select(doc: PlanningDoc, ...ids: string[]) {
  const store = createStore(doc, 'edit')
  ids.forEach((activityId, i) => click(store, activityId, i > 0))
  return store
}

function click(store: ReturnType<typeof createStore>, activityId: string, add = false) {
  store.clickBoard({ activityId, column: boxOf(store.doc, activityId).column, add })
}

const byId = (store: ReturnType<typeof createStore>, activityId: string): Activity => {
  const found = store.doc.activities.find((a) => a.id === activityId)
  assert.ok(found)
  return found
}

test('copy then paste lands after the selection, on its Track, at its end, selected', () => {
  const { doc, id, tracks, days, categoryId } = fixture()
  const store = select(doc, id.un)
  assert.equal(store.copySelection(), true)
  assert.equal(store.pasteClipboard(), true)
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
  const [pasted] = store.selection.ids
  assert.notEqual(pasted, id.un)
  const a = byId(store, pasted)
  assert.deepEqual(
    [a.dayId, a.trackId, a.start, a.end, a.label, a.categoryId],
    [days.d1, tracks.hiboux, '10:00', '11:00', 'Un', categoryId],
  )
  assert.deepEqual(store.selection.ids, [pasted])
  assert.deepEqual(validatePlanning(store.doc).problems, [])
})

test('pasted activities get fresh ids', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un)
  store.copySelection()
  store.pasteClipboard()
  store.pasteClipboard()
  const ids = store.doc.activities.map((a) => a.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('pasting twice in a row walks down the Track', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un)
  store.copySelection()
  store.pasteClipboard()
  store.pasteClipboard()
  const [second] = store.selection.ids
  assert.deepEqual([byId(store, second).start, byId(store, second).end], ['11:00', '12:00'])
})

test('a block pastes with its relative offsets, across Tracks', () => {
  const { doc, id, tracks, days } = fixture()
  const store = select(doc, id.un, id.deux, id.trois)
  store.copySelection()
  // after the last-ending member (deux, 11:00, Hiboux): the earliest-and-
  // leftmost (un) lands at 11:00 and the rest keep their gaps
  store.pasteClipboard()
  const made = store.selection.ids.map((i) => byId(store, i))
  const shape = made.map((a) => [a.label, a.dayId, a.trackId, a.start, a.end]).sort()
  assert.deepEqual(shape, [
    ['Deux', days.d1, tracks.hiboux, '11:30', '13:00'],
    ['Trois', days.d1, tracks.loutres, '11:15', '12:15'],
    ['Un', days.d1, tracks.hiboux, '11:00', '12:00'],
  ])
})

test('a block keeps its Day offsets', () => {
  const { doc, id, days } = fixture()
  // un is on Day 1 and fin on Day 3; a copy of both, pasted after a Day-1
  // activity, keeps them two Days apart
  const store = select(doc, id.un)
  click(store, id.fin, true)
  store.copySelection()
  click(store, id.repas)
  store.pasteClipboard()
  const made = store.selection.ids.map((i) => byId(store, i))
  const at = made.map((a) => store.doc.days.findIndex((d) => d.id === a.dayId)).sort()
  assert.deepEqual(at, [0, 2])
  void days
})

test('a paste that would pass the last Day is clamped and creates none', () => {
  const { doc, id, days } = fixture()
  const store = select(doc, id.un)
  click(store, id.fin, true)
  store.copySelection()
  // anchor on fin itself (Day 3): the block would span Days 3 and 5
  click(store, id.fin)
  store.pasteClipboard()
  assert.equal(store.doc.days.length, 3)
  const made = store.selection.ids.map((i) => byId(store, i))
  assert.equal(made.length, 2)
  assert.ok(made.every((a) => store.doc.days.some((d) => d.id === a.dayId)))
  assert.ok(made.some((a) => a.dayId === days.d3))
  assert.deepEqual(validatePlanning(store.doc).problems, [])
})

test('a common activity pastes as a common activity', () => {
  const { doc, id, days } = fixture()
  const store = select(doc, id.repas)
  store.copySelection()
  store.pasteClipboard()
  const [pasted] = store.selection.ids
  const a = byId(store, pasted)
  assert.equal(a.trackId, undefined)
  assert.equal(a.dayId, days.d1)
  assert.deepEqual([a.start, a.end], ['13:00', '14:00'])
})

test('cut removes at once, and one undo restores activities and selection', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un, id.deux)
  assert.equal(store.cutSelection(), true)
  assert.ok(!store.doc.activities.some((a) => a.id === id.un || a.id === id.deux))
  assert.equal(store.undo(), true)
  assert.equal(store.doc, doc)
  assert.deepEqual([...store.selection.ids].sort(), [id.un, id.deux].sort())
})

test('cut then paste moves the activity under a fresh id, fields kept', () => {
  const { doc, id, categoryId } = fixture()
  const store = select(doc, id.un)
  store.cutSelection()
  click(store, id.deux)
  store.pasteClipboard()
  const [pasted] = store.selection.ids
  assert.notEqual(pasted, id.un)
  assert.equal(byId(store, pasted).label, 'Un')
  assert.equal(byId(store, pasted).categoryId, categoryId)
  assert.ok(!store.doc.activities.some((a) => a.id === id.un))
})

test('paste with nothing selected does nothing', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un)
  store.copySelection()
  store.clickBoard({ activityId: null, column: 0 })
  const before = store.doc
  assert.equal(store.pasteClipboard(), false)
  assert.equal(store.doc, before)
})

test('paste with an empty clipboard does nothing', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un)
  assert.equal(store.pasteClipboard(), false)
  assert.equal(store.canUndo, false)
})

test('nothing works in show mode', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'show')
  assert.equal(store.copySelection(), false)
  assert.equal(store.cutSelection(), false)
  assert.equal(store.pasteClipboard(), false)
})

test('a paste is one undo entry', () => {
  const { doc, id } = fixture()
  const store = select(doc, id.un, id.deux, id.trois)
  store.copySelection()
  store.pasteClipboard()
  assert.equal(store.undo(), true)
  assert.equal(store.doc, doc)
  assert.equal(store.selection.ids.length, 3)
})
