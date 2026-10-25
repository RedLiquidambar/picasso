// The store's half of the context menu
// (spec: .scratch/picasso-activity-editor/, ticket 09): a direct change of a
// reference field on the selection, and the two verbs that take the POINT
// CLICKED rather than the selection's end.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { addCategory, addResponsible, addTeam, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import type { BoardSpot } from '../src/board/hit.ts'
import { boxOf, camp, last, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [d1, d2] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#33cc33' })
  doc = addResponsible(doc, { abbrev: 'LM', name: 'Lou Marin' })
  const responsibleId = last(doc.responsibles).id
  doc = addTeam(doc, { name: 'Castors' })
  const teamId = last(doc.teams).id
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('un', { dayId: d1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Un' })
  put('deux', { dayId: d1, trackId: hiboux, start: '11:00', end: '12:00', label: 'Deux', categoryId: 'jeu' })
  put('trois', { dayId: d1, trackId: loutres, start: '09:00', end: '10:30', label: 'Trois' })
  put('repas', { dayId: d1, start: '12:00', end: '13:00', label: 'Repas' })
  return { doc, id, responsibleId, teamId, days: { d1, d2 }, tracks: { hiboux, loutres } }
}

const click = (store: ReturnType<typeof createStore>, id: string, add = false) =>
  store.clickBoard({ activityId: id, column: boxOf(store.doc, id).column, add })

/** The spot at `minutes` in the `index`th column of the board as it is. */
function spotAt(doc: PlanningDoc, index: number, minutes: number): BoardSpot {
  const column = layoutBoard(doc, { mode: 'edit' }).columns[index]
  return { column: column.index, dayId: column.dayId, trackId: column.trackId, minutes }
}

test('setting a field changes every selected activity as one undo entry', () => {
  const { doc, id, responsibleId, teamId } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.un)
  click(store, id.trois, true)
  assert.equal(store.setReference('category', 'repas'), true)
  assert.equal(store.setReference('responsible', responsibleId), true)
  assert.equal(store.setReference('team', teamId), true)
  const get = (what: string) => store.doc.activities.find((a) => a.id === id[what])
  assert.deepEqual([get('un')?.categoryId, get('trois')?.categoryId], ['repas', 'repas'])
  assert.deepEqual(get('trois')?.responsibleIds, [responsibleId])
  assert.deepEqual(get('un')?.teamIds, [teamId])
  assert.deepEqual(store.selection.ids, [id.un, id.trois])
  store.undo()
  assert.equal(get('un')?.teamIds, undefined)
  assert.deepEqual(get('un')?.responsibleIds, [responsibleId])
  store.undo(); store.undo()
  assert.equal(store.doc, doc)
})

test('null clears a field, and a field already so is no undo entry', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.deux)
  assert.equal(store.setReference('category', 'jeu'), true)
  assert.equal(store.canUndo, false)
  assert.equal(store.setReference('category', null), true)
  assert.equal(store.doc.activities.find((a) => a.id === id.deux)?.categoryId, undefined)
  store.undo()
  assert.equal(store.doc, doc)
  click(store, id.un)
  assert.equal(store.setReference('team', null), true)
  assert.equal(store.canUndo, false)
})

test('setting a field is refused in show mode, with nothing selected, and for an unknown id', () => {
  const { doc, id } = fixture()
  const shown = createStore(doc, 'show')
  assert.equal(shown.setReference('category', 'jeu'), false)
  const store = createStore(doc, 'edit')
  assert.equal(store.setReference('category', 'jeu'), false)
  click(store, id.un)
  assert.equal(store.setReference('category', 'ghost'), false)
  assert.equal(store.doc, doc)
})

test('a new activity lands at the clicked minute, on the clicked column, and opens its card', () => {
  const { doc, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.createHere(spotAt(doc, 1, 14 * 60 + 20)), true)
  const made = store.doc.activities[store.doc.activities.length - 1]
  assert.deepEqual([made.dayId, made.trackId, made.start, made.end, made.label], [days.d1, tracks.loutres, '14:15', '15:15', ''])
  assert.deepEqual(store.selection.ids, [made.id])
  assert.deepEqual(store.selection.cursor, { dayId: days.d1, trackId: tracks.loutres })
  assert.deepEqual(store.editor?.activityIds, [made.id])
  assert.deepEqual(validatePlanning(store.doc).problems, [])
  store.cancelEditor()
  assert.equal(store.doc, doc)
})

test('a new activity here ignores the selection: it is the pointer\'s rule, not N\'s', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.un)
  store.createHere(spotAt(doc, 0, 16 * 60))
  const made = store.doc.activities[store.doc.activities.length - 1]
  assert.deepEqual([made.dayId, made.trackId, made.start], [days.d1, tracks.hiboux, '16:00'])
})

test('a new activity here is refused in show mode and while a card is open', () => {
  const { doc, id } = fixture()
  assert.equal(createStore(doc, 'show').createHere(spotAt(doc, 0, 600)), false)
  const store = createStore(doc, 'edit')
  click(store, id.un)
  store.openEditor([id.un])
  assert.equal(store.createHere(spotAt(doc, 0, 600)), false)
})

test('paste at a point puts the copy there, with nothing selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.deux)
  assert.equal(store.canPaste, false)
  store.copySelection()
  assert.equal(store.canPaste, true)
  store.clickBoard({ activityId: null, column: 0 })
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.pasteAt(spotAt(doc, 1, 15 * 60)), true)
  const [pasted] = store.selection.ids
  const a = store.doc.activities.find((x) => x.id === pasted)
  assert.deepEqual([a?.dayId, a?.trackId, a?.start, a?.end, a?.label, a?.categoryId],
    [days.d1, tracks.loutres, '15:00', '16:00', 'Deux', 'jeu'])
  store.undo()
  assert.equal(store.doc, doc)
})

test('paste at a point keeps a block\'s shape, the earliest-leftmost member at the point', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.un)
  click(store, id.trois, true)
  store.copySelection()
  // `un` (Hiboux 09:00) is the lead; `trois` is one column right, same time
  store.pasteAt(spotAt(doc, 0, 14 * 60))
  const made = store.selection.ids.map((m) => store.doc.activities.find((a) => a.id === m))
  assert.deepEqual(made.map((a) => [a?.dayId, a?.trackId, a?.start]), [
    [days.d1, tracks.hiboux, '14:00'],
    [days.d1, tracks.loutres, '14:00'],
  ])
})

test('paste at a point is refused with an empty clipboard and in show mode', () => {
  const { doc } = fixture()
  assert.equal(createStore(doc, 'edit').pasteAt(spotAt(doc, 0, 600)), false)
  assert.equal(createStore(doc, 'show').pasteAt(spotAt(doc, 0, 600)), false)
})

test('a toggle adds to those lacking the entry and removes from those holding it, whatever else each has', () => {
  let { doc, id, responsibleId, teamId } = fixture()
  doc = addResponsible(doc, { abbrev: 'SM', name: 'Soline Marchal' })
  const soline = last(doc.responsibles).id
  doc = { ...doc, activities: doc.activities.map((a) => (a.id === id.un ? { ...a, responsibleIds: [soline] } : a)) }
  const store = createStore(doc, 'edit')
  click(store, id.un)
  click(store, id.trois, true)
  const get = (what: string) => store.doc.activities.find((a) => a.id === id[what])
  assert.equal(store.toggleReference('responsible', responsibleId, true), true)
  assert.deepEqual(get('un')?.responsibleIds, [soline, responsibleId], 'Soline is kept')
  assert.deepEqual(get('trois')?.responsibleIds, [responsibleId])
  assert.equal(store.toggleReference('responsible', responsibleId, false), true)
  assert.deepEqual(get('un')?.responsibleIds, [soline])
  assert.equal(get('trois')?.responsibleIds, undefined)
  assert.equal(store.toggleReference('team', teamId, true), true)
  assert.deepEqual([get('un')?.teamIds, get('trois')?.teamIds], [[teamId], [teamId]])
  assert.deepEqual(validatePlanning(store.doc).problems, [])
})

test('a toggle that changes nothing, in show mode, with nothing selected, or for an unknown entry, is no edit', () => {
  const { doc, id, responsibleId } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.toggleReference('responsible', responsibleId, true), false)
  click(store, id.un)
  assert.equal(store.toggleReference('responsible', responsibleId, false), true)
  assert.equal(store.canUndo, false, 'already without it')
  assert.equal(store.toggleReference('team', 'ghost', true), false)
  assert.equal(createStore(doc, 'show').toggleReference('team', 'x', true), false)
})

test('a run of ticks in one menu is one undo entry; a menu with no tick costs none; the next menu starts afresh', () => {
  const { doc, id, responsibleId, teamId } = fixture()
  const store = createStore(doc, 'edit')
  click(store, id.un)
  store.beginMenu(); store.endMenu()
  assert.equal(store.canUndo, false)

  store.beginMenu()
  store.toggleReference('responsible', responsibleId, true)
  store.toggleReference('team', teamId, true)
  store.toggleReference('responsible', responsibleId, false)
  store.endMenu()
  const get = () => store.doc.activities.find((a) => a.id === id.un)
  assert.deepEqual([get()?.responsibleIds, get()?.teamIds], [undefined, [teamId]])

  store.beginMenu()
  store.toggleReference('responsible', responsibleId, true)
  store.endMenu()
  assert.deepEqual(get()?.responsibleIds, [responsibleId])
  store.undo()
  assert.equal(get()?.responsibleIds, undefined, 'the second menu is its own entry')
  assert.deepEqual(get()?.teamIds, [teamId])
  store.undo()
  assert.equal(store.doc, doc, 'and the first one entry covers all three ticks')
  assert.equal(store.canUndo, false)
})
