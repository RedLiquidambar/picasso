// A planning field's value typed in place in the À propos bloc (ruban slice,
// ticket 06, notes 310): a value replaced, nothing written until the session
// closes, one undo entry per cell, Tab to the next, a value never edited
// anywhere else.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { CellTarget } from '../src/board/header.ts'
import { addHeaderField, addResponsible, setPlanningFieldValue } from '../src/model.ts'
import { camp } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['Loutres'], '2026-07-06')
  doc = addResponsible(doc, { abbrev: 'SOL', name: 'Soline Marchand' })
  doc = addHeaderField(doc, 'planning', { name: 'Lieu', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'Thème', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'Aumônier', type: 'responsible' })
  const [lieu, theme, aumonier] = doc.planningFields.map((f) => f.id)
  return { doc, lieu, theme, aumonier, soline: doc.responsibles[0].id }
}
const at = (fieldId: string): CellTarget => ({ kind: 'planning', fieldId })
const type = (store: EditorStore, value: string) => store.cellPress({ kind: 'text', value })
const tab = (store: EditorStore, step: 1 | -1 = 1) => store.cellPress({ kind: 'tab', step })

test('a value is typed into the field, replacing what it held, and nothing is written before the session closes', () => {
  const { doc, lieu } = fixture()
  const store = createStore(setPlanningFieldValue(doc, lieu, 'Ancien lieu'), 'edit')
  assert.ok(store.openCell(at(lieu)))
  assert.equal(store.cell?.draft, 'Ancien lieu')
  type(store, 'Le Pré-aux-Bouleaux')
  assert.equal(store.doc.planningFields[0].content, 'Ancien lieu')
  store.cellPress({ kind: 'enter' })
  assert.equal(store.doc.planningFields[0].content, 'Le Pré-aux-Bouleaux')
  assert.equal(store.cell, null)
  assert.equal(store.undo(), true)
  assert.equal(store.doc.planningFields[0].content, 'Ancien lieu')
  assert.equal(store.undo(), false)
})

test('an emptied text clears the value, and Escape abandons without a trace', () => {
  const { doc, lieu } = fixture()
  const store = createStore(setPlanningFieldValue(doc, lieu, 'Ancien lieu'), 'edit')
  store.openCell(at(lieu))
  type(store, 'Autre')
  store.cellPress({ kind: 'escape' })
  assert.equal(store.doc.planningFields[0].content, 'Ancien lieu')
  assert.equal(store.canUndo, false)
  store.openCell(at(lieu))
  type(store, '  ')
  store.cellPress({ kind: 'enter' })
  assert.equal(store.doc.planningFields[0].content, undefined)
})

test('Tab carries on to the next field in the order the bloc lists them, one undo entry per cell', () => {
  const { doc, lieu, theme, aumonier } = fixture()
  const store = createStore(doc, 'edit')
  store.openCell(at(lieu))
  type(store, 'Les Mélèzes')
  tab(store)
  assert.deepEqual(store.cell?.target, at(theme))
  type(store, 'Western')
  tab(store)
  assert.deepEqual(store.cell?.target, at(aumonier))
  // a reference field takes the card's search: the first match on Tab
  type(store, 'sol')
  tab(store)
  // past the last field the hand leaves the bloc: nothing opens
  assert.equal(store.cell, null)
  assert.deepEqual(store.doc.planningFields.map((f) => f.content), ['Les Mélèzes', 'Western', store.doc.responsibles[0].id])
  let entries = 0
  while (store.undo()) entries += 1
  assert.equal(entries, 3)
})

test('Shift+Tab goes back, and stops at the first field', () => {
  const { doc, lieu, theme } = fixture()
  const store = createStore(doc, 'edit')
  store.openCell(at(theme))
  tab(store, -1)
  assert.deepEqual(store.cell?.target, at(lieu))
  tab(store, -1)
  assert.equal(store.cell, null)
})

test('a field the planning does not hold, or reading, opens nothing', () => {
  const { doc, lieu } = fixture()
  assert.equal(createStore(doc, 'edit').openCell(at('gone')), false)
  assert.equal(createStore(doc, 'show').openCell(at(lieu)), false)
})
