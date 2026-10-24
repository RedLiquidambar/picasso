// One card over several activities (spec: .scratch/picasso-activity-editor/, ticket 06).
// Driven at the store.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { EditorSession } from '../src/editor.ts'
import { addCategory, addResponsible } from '../src/model.ts'
import { boxOf, camp, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(1, ['Hiboux'])
  const [dayId] = doc.days.map((d) => d.id)
  const [trackId] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#e76f51' })
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  doc = addResponsible(doc, { abbrev: 'ALX', name: 'Alix Brun' })
  const alix = doc.responsibles[0].id
  const ids: string[] = []
  for (const [start, end, label, extra] of [
    ['08:00', '09:00', 'Repas', { categoryId: 'repas', responsibleId: alix }],
    ['12:00', '13:00', 'Repas', { responsibleId: alix }],
    ['19:00', '20:00', 'Repas', { categoryId: 'jeu' }],
  ] as const) {
    const [next, id] = place(doc, { dayId, trackId, start, end, label, ...extra })
    doc = next
    ids.push(id)
  }
  return { doc, ids, alix }
}

const session = (s: EditorStore) => s.editor as EditorSession
const act = (s: EditorStore, id: string) => s.doc.activities.find((x) => x.id === id)!
const select = (s: EditorStore, ids: string[]) =>
  ids.forEach((activityId, i) => s.clickBoard({ activityId, column: boxOf(s.doc, activityId).column, add: i > 0 }))

test('rows that agree show their value, rows that differ are mixed', () => {
  const { doc, ids } = fixture()
  const store = createStore(doc, 'edit')
  select(store, ids)
  assert.ok(store.openEditor(store.selection.ids))
  assert.deepEqual(session(store).activityIds, ids)
  assert.deepEqual(
    [session(store).mixed.label, session(store).mixed.category, session(store).mixed.responsible, session(store).mixed.team],
    [false, true, true, false],
  )
  assert.equal(session(store).draft.label, 'Repas')
})

test('setting only the Category of several leaves their Responsibles alone, in one undo entry', () => {
  const { doc, ids, alix } = fixture()
  const store = createStore(doc, 'edit')
  select(store, ids)
  const picked = store.selection.ids
  store.openEditor(picked)
  store.editorPress({ kind: 'field', step: 1 })
  store.editorPress({ kind: 'field', step: 1 })
  store.editorPress({ kind: 'text', value: 'Jeu' })
  store.editorPress({ kind: 'enter' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
  assert.deepEqual(ids.map((id) => act(store, id).categoryId), ['jeu', 'jeu', 'jeu'])
  assert.deepEqual(ids.map((id) => act(store, id).responsibleId), [alix, alix, undefined])
  store.undo()
  assert.deepEqual(ids.map((id) => act(store, id).categoryId), ['repas', undefined, 'jeu'])
  assert.deepEqual(store.selection.ids, picked)
  assert.equal(store.canUndo, false)
})

test('a mass rename carries the picked name\'s Category to every member', () => {
  let { doc, ids } = fixture()
  doc = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '21:00', end: '22:00', label: 'Dîner', categoryId: 'repas' })[0]
  const store = createStore(doc, 'edit')
  select(store, ids)
  const picked = store.selection.ids
  store.openEditor(picked)
  store.editorPress({ kind: 'text', value: 'Dîn' })
  store.editorPress({ kind: 'move', step: 1 })
  store.editorPress({ kind: 'complete' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
  assert.deepEqual(ids.map((id) => [act(store, id).label, act(store, id).categoryId]), [
    ['Dîner', 'repas'], ['Dîner', 'repas'], ['Dîner', 'repas'],
  ])
  store.undo()
  assert.deepEqual(ids.map((id) => [act(store, id).label, act(store, id).categoryId]), [
    ['Repas', 'repas'], ['Repas', undefined], ['Repas', 'jeu'],
  ])
  assert.deepEqual(store.selection.ids, picked)
})

test('abandoning the card writes nothing to any member', () => {
  const { doc, ids } = fixture()
  const store = createStore(doc, 'edit')
  select(store, ids)
  store.openEditor(store.selection.ids)
  store.editorPress({ kind: 'text', value: 'Autre' })
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(store.doc, doc)
  assert.equal(store.dirty, false)
})
