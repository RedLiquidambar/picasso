// Chaining from one card to the next
// (spec: .scratch/picasso-activity-editor/, ticket 05), driven at the store.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import { addCategory } from '../src/model.ts'
import { boxOf, camp, place } from './board-fixtures.ts'

/** Two Days, two Tracks. Reading order: d1/Hiboux (a, b), d1/Loutres (c),
 *  d2/Hiboux (d). */
function fixture() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [d1, d2] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  const ids: string[] = []
  for (const [dayId, trackId, start, end, label] of [
    [d1, hiboux, '09:00', '10:00', 'A'],
    [d1, hiboux, '10:00', '11:00', 'B'],
    [d1, loutres, '09:00', '10:00', 'C'],
    [d2, hiboux, '09:00', '10:00', 'D'],
  ] as const) {
    const [next, added] = place(doc, { dayId, trackId, start, end, label })
    doc = next
    ids.push(added)
  }
  return { doc, d1, ids: ids as [string, string, string, string] }
}

function open(store: EditorStore, id: string) {
  store.clickBoard({ activityId: id, column: boxOf(store.doc, id).column, add: false })
  assert.equal(store.openEditor([id]), true)
}
const label = (store: EditorStore, id: string) => store.doc.activities.find((a) => a.id === id)?.label

test('Ctrl+Enter commits and opens the next activity of the column', () => {
  const { doc, ids: [a, b] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  store.editorPress({ kind: 'text', value: 'Un' })
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.equal(label(store, a), 'Un')
  assert.deepEqual(store.editor?.activityIds, [b])
  assert.deepEqual(store.selection.ids, [b])
})

test('the chain crosses the end of a column, then a Day, in reading order', () => {
  const { doc, ids: [, b, c, d] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, b)
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [c])
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [d])
  assert.deepEqual(store.selection.ids, [d])
})

test('at the very last activity it commits and leaves no card open', () => {
  const { doc, ids: [, , , d] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, d)
  store.editorPress({ kind: 'text', value: 'Fin' })
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.equal(store.editor, null)
  assert.equal(label(store, d), 'Fin')
})

test('backwards crosses into the previous Day', () => {
  const { doc, ids: [, , c, d] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, d)
  store.editorPress({ kind: 'enter', chain: -1 })
  assert.deepEqual(store.editor?.activityIds, [c])
})

test('at the very first activity backwards it commits and stops', () => {
  const { doc, ids: [a] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  store.editorPress({ kind: 'text', value: 'Un' })
  store.editorPress({ kind: 'enter', chain: -1 })
  assert.equal(store.editor, null)
  assert.equal(label(store, a), 'Un')
})

test('each hop is its own undo entry', () => {
  const { doc, ids: [a, b, c] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  store.editorPress({ kind: 'text', value: 'Un' })
  store.editorPress({ kind: 'enter', chain: 1 })
  store.editorPress({ kind: 'text', value: 'Deux' })
  store.editorPress({ kind: 'enter', chain: 1 })
  store.editorPress({ kind: 'escape' })
  assert.deepEqual([label(store, a), label(store, b), label(store, c)], ['Un', 'Deux', 'C'])
  store.undo()
  assert.deepEqual([label(store, a), label(store, b)], ['Un', 'B'])
  store.undo()
  assert.equal(label(store, a), 'A')
})

test('with the suggestion list open, the highlighted row is accepted, then it chains', () => {
  const { doc, ids: [a, b] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  store.editorPress({ kind: 'focus', field: 'category' })
  store.editorPress({ kind: 'text', value: 'Je' })
  store.editorPress({ kind: 'move', step: 1 })
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [b])
  assert.equal(store.doc.activities.find((x) => x.id === a)?.categoryId, 'jeu')
})

test('a refused reference field neither commits nor chains', () => {
  const { doc, ids: [a] } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  store.editorPress({ kind: 'focus', field: 'category' })
  store.editorPress({ kind: 'text', value: 'zzz' })
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [a])
  assert.equal(store.editor?.refused, true)
})

test('a band across the Day is visited once, where its first column reads it', () => {
  const { doc: base, d1, ids: [, b, c] } = fixture()
  const [doc, meal] = place(base, { dayId: d1, start: '12:00', end: '13:00', label: 'Repas' })
  const store = createStore(doc, 'edit')
  open(store, b)
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [meal])
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.deepEqual(store.editor?.activityIds, [c])
})
