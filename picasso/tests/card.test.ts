// The activity card: open, type, commit, cancel
// (spec: .scratch/picasso-activity-editor/, ticket 02).
//
// Driven at the store, the way the shell drives it, asserting on the
// document, the selection, dirty and undo — never on markup.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { EditorSession } from '../src/editor.ts'
import { addCategory } from '../src/model.ts'
import { boxOf, camp, last, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [d1] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  const ids: string[] = []
  for (const [trackId, start, end, label] of [
    [hiboux, '09:00', '10:00', 'Jeu de piste'],
    [hiboux, '10:00', '11:00', 'Veillée'],
    [loutres, '09:00', '10:00', 'Veillée'],
  ] as const) {
    const [next, added] = place(doc, { dayId: d1, trackId, start, end, label })
    doc = next
    ids.push(added)
  }
  return { doc, a: ids[0], b: ids[1], c: ids[2] }
}

function select(store: EditorStore, ...ids: string[]) {
  ids.forEach((activityId, i) => store.clickBoard({ activityId, column: boxOf(store.doc, activityId).column, add: i > 0 }))
}

const draftOf = (store: EditorStore) => store.editor as EditorSession | null
const labelOf = (store: EditorStore, id: string) => store.doc.activities.find((x) => x.id === id)?.label

test('opening needs edit mode, a known activity and no card already open', () => {
  const { doc, a } = fixture()
  assert.equal(createStore(doc, 'show').openEditor([a]), false)
  const store = createStore(doc, 'edit')
  assert.equal(store.openEditor(['nope']), false)
  assert.equal(store.editor, null)
  assert.equal(store.openEditor([a]), true)
  assert.equal(draftOf(store)?.draft.label, 'Jeu de piste')
  assert.equal(store.openEditor([a]), false)
})

test('typing then Enter writes the label as one undo entry', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor(store.selection.ids)
  store.editorPress({ kind: 'text', value: 'Nettoyage' })
  assert.equal(labelOf(store, a), 'Jeu de piste', 'nothing is written while typing')
  assert.equal(store.dirty, false)
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Nettoyage')
  assert.equal(store.dirty, true)
  assert.deepEqual(store.selection.ids, [a])
  store.undo()
  assert.equal(labelOf(store, a), 'Jeu de piste')
  assert.equal(store.canUndo, false, 'the whole visit was one entry')
  assert.equal(store.dirty, false)
})

test('Escape puts everything back and writes nothing', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Autre chose' })
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Jeu de piste')
  assert.equal(store.dirty, false)
  assert.equal(store.canUndo, false)
})

test('committing with nothing changed pushes no undo entry', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.commitEditor()
  assert.equal(store.canUndo, false)
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Autre' })
  store.editorPress({ kind: 'text', value: 'Jeu de piste' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.canUndo, false, 'typed back to what it was')
})

test('an empty name is legal', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: '' })
  store.editorPress({ kind: 'enter' })
  assert.equal(labelOf(store, a), '')
})

test('the board is inert while the card is open', () => {
  const { doc, a, b } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor([a])
  assert.equal(store.walk('down'), false)
  assert.equal(store.moveSelection('down'), false)
  assert.equal(store.deleteSelection(), false)
  assert.equal(store.createAfterSelection(), false)
  assert.equal(store.copySelection(), false)
  assert.equal(store.undo(), false)
  store.clickBoard({ activityId: b, column: boxOf(store.doc, b).column })
  assert.deepEqual(store.selection.ids, [a])
  assert.equal(store.doc.activities.length, 3)
})

test('a click on another box commits, then selects it without opening its card', () => {
  const { doc, a, b } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Raid' })
  store.commitEditor()
  store.clickBoard({ activityId: b, column: boxOf(store.doc, b).column })
  assert.equal(labelOf(store, a), 'Raid')
  assert.deepEqual(store.selection.ids, [b])
  assert.equal(store.editor, null)
})

test('leaving edit mode writes what was typed, as a click away would', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Perdu' })
  store.setMode('show')
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Perdu')
})

test('several activities: a differing name shows mixed and writes only if touched', () => {
  const { doc, a, b, c } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a, b])
  assert.equal(draftOf(store)?.mixed.label, true)
  store.commitEditor()
  assert.equal(store.canUndo, false)
  store.openEditor([b, c])
  assert.equal(draftOf(store)?.mixed.label, false)
  store.editorPress({ kind: 'text', value: 'Feu de camp' })
  store.editorPress({ kind: 'enter' })
  assert.equal(labelOf(store, b), 'Feu de camp')
  assert.equal(labelOf(store, c), 'Feu de camp')
  assert.equal(labelOf(store, a), 'Jeu de piste')
  store.undo()
  assert.equal(labelOf(store, b), 'Veillée')
  assert.equal(labelOf(store, c), 'Veillée')
})

test('Tab and the arrows leave a one-field card as it is', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'X' })
  for (const key of [{ kind: 'field', step: 1 }, { kind: 'field', step: -1 }, { kind: 'move', step: 1 }, { kind: 'complete' }] as const) {
    assert.equal(store.editorPress(key), true)
  }
  assert.equal(draftOf(store)?.draft.label, 'X')
  assert.equal(last(store.doc.activities).id !== '', true)
})
