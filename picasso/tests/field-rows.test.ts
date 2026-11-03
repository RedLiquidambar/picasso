// Declaring and managing the band's rows (spec: .scratch/picasso-header/,
// ticket 04): the corner's menu as data, and the store's field verbs — each
// one undo entry, none when it changes nothing.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf, MenuSub } from '../src/menu.ts'
import { addHeaderField, addResponsible, setDayFieldValue } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { camp } from './board-fixtures.ts'

function fixture() {
  let doc = camp(3, ['A', 'B'], '2026-07-06')
  doc = addResponsible(doc, { abbrev: 'SOL', name: 'Soline Marchand' })
  doc = addHeaderField(doc, 'day', { name: 'Chef', type: 'text' })
  doc = addHeaderField(doc, 'day', { name: 'Garde', type: 'responsible' })
  doc = addHeaderField(doc, 'track', { name: 'Équipe', type: 'team' })
  const [chef, garde] = doc.dayFields.map((f) => f.id)
  const [equipe] = doc.trackFields.map((f) => f.id)
  doc = setDayFieldValue(doc, chef, doc.days[0].id, 'Marion')
  doc = setDayFieldValue(doc, chef, doc.days[1].id, 'Paul')
  return { doc, chef, garde, equipe }
}

const labels = (items: MenuItem[]) => items.flatMap((i) => (i.type === 'separator' ? [] : [i.label]))
const leafOf = (items: MenuItem[], label: string) => items.find((i): i is MenuLeaf => i.type === 'item' && i.label === label)!
const corner = (doc: ReturnType<typeof camp>, fieldId?: string) =>
  menuFor(doc, { selected: [], pointing: 'corner', canPaste: false, measuredWidth: 8, ...(fieldId === undefined ? {} : { fieldId }) })
const undos = (store: ReturnType<typeof createStore>) => { let n = 0; while (store.undo()) n++; return n }

test('the band says which field each row is, for the corner to ask', () => {
  const { doc, chef, equipe } = fixture()
  const rows = layoutBoard(doc, { mode: 'show' }).headerRows
  assert.deepEqual(rows.map((r) => r.fieldId), [undefined, undefined, chef, doc.dayFields[1].id, equipe])
})

test('the corner offers the two add items everywhere, and fields only', () => {
  const { doc } = fixture()
  const items = corner(doc)
  assert.deepEqual(labels(items), ['Time column width', 'Add a Day row', 'Add a Track row'])
  assert.deepEqual(leafOf(items, 'Add a Day row').action, { kind: 'field-add', scope: 'day' })
  assert.deepEqual(leafOf(items, 'Add a Track row').action, { kind: 'field-add', scope: 'track' })
})

test('on a row’s label the corner also offers rename, retype, remove, up and down', () => {
  const { doc, chef, garde } = fixture()
  const items = corner(doc, chef)
  assert.deepEqual(labels(items), [
    'Time column width', 'Add a Day row', 'Add a Track row', 'Rename', 'Restrict values', 'Move up', 'Move down', 'Remove',
  ])
  assert.deepEqual(leafOf(items, 'Rename').action, { kind: 'field-rename', fieldId: chef })
  assert.deepEqual(leafOf(items, 'Remove').action, { kind: 'field-remove', fieldId: chef })
  const type = items.find((i): i is MenuSub => i.type === 'submenu')!
  assert.deepEqual(type.items.map((i) => [(i as MenuLeaf).label, (i as MenuLeaf).checked]), [
    ['Free text', true], ['Responsibles', false], ['Teams', false],
  ])
  assert.deepEqual((type.items[1] as MenuLeaf).action, { kind: 'field-type', fieldId: chef, type: 'responsible' })
  // up and down are disabled at the ends of the field's own list, not across scopes
  assert.equal(leafOf(items, 'Move up').disabled, true)
  assert.equal(leafOf(items, 'Move down').disabled, false)
  assert.deepEqual(leafOf(corner(doc, garde), 'Move up').action, { kind: 'field-move', fieldId: garde, step: -1 })
  assert.equal(leafOf(corner(doc, garde), 'Move down').disabled, true)
  const [equipe] = doc.trackFields
  const alone = corner(doc, equipe.id)
  assert.deepEqual([leafOf(alone, 'Move up').disabled, leafOf(alone, 'Move down').disabled], [true, true])
})

test('addField declares a row at the scope asked, with its type, as one undo entry', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  const id = store.addField('track', 'Mascotte', 'team')
  assert.ok(id)
  assert.deepEqual(store.doc.trackFields.map((f) => [f.name, f.type]), [['Équipe', 'team'], ['Mascotte', 'team']])
  assert.equal(store.doc.trackFields[1].id, id)
  assert.equal(store.doc.dayFields.length, 2)
  assert.equal(undos(store), 1)
  assert.deepEqual(store.doc, doc)
})

test('addField refuses an empty title, and everything outside edit mode', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.addField('day', '   ', 'text'), null)
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
  assert.equal(createStore(doc, 'show').addField('day', 'X', 'text'), null)
  store.openCell({ kind: 'day', fieldId: doc.dayFields[0].id, dayId: doc.days[0].id })
  assert.equal(store.addField('day', 'X', 'text'), null)
})

test('a title is trimmed; renaming keeps the id and every value', () => {
  const { doc, chef } = fixture()
  const store = createStore(doc, 'edit')
  const id = store.addField('day', '  Matin  ', 'text')!
  assert.equal(store.doc.dayFields.find((f) => f.id === id)!.name, 'Matin')
  assert.equal(store.renameField(chef, 'Chef de jour'), true)
  const renamed = store.doc.dayFields.find((f) => f.id === chef)!
  assert.equal(renamed.name, 'Chef de jour')
  assert.deepEqual(Object.values(renamed.content), ['Marion', 'Paul'])
  assert.equal(store.renameField(chef, '  '), false)
  assert.equal(store.renameField(chef, 'Chef de jour'), true)
  assert.equal(undos(store), 2, 'the unchanged rename cost none')
})

test('retyping drops the values with the retype in one undo entry, and counts them first', () => {
  const { doc, chef } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.fieldValueCount(chef), 2)
  assert.equal(store.retypeField(chef, 'text'), true)
  assert.equal(store.canUndo, false, 'same type: no entry, nothing dropped')
  assert.equal(store.retypeField(chef, 'responsible'), true)
  assert.equal(store.doc.dayFields[0].type, 'responsible')
  assert.deepEqual(store.doc.dayFields[0].content, {})
  assert.equal(store.fieldValueCount(chef), 0)
  assert.equal(undos(store), 1)
  assert.equal(store.fieldValueCount(chef), 2)
})

test('removing a row takes its values with it, as one undo entry', () => {
  const { doc, chef } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.removeField(chef), true)
  assert.deepEqual(store.doc.dayFields.map((f) => f.name), ['Garde'])
  assert.equal(store.removeField('nope'), false)
  assert.equal(undos(store), 1)
  assert.deepEqual(store.doc, doc)
})

test('moving a row stays in its own list, and at the end it is no entry', () => {
  const { doc, chef, garde, equipe } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.moveField(chef, -1), false)
  assert.equal(store.canUndo, false)
  assert.equal(store.moveField(chef, 1), true)
  assert.deepEqual(store.doc.dayFields.map((f) => f.id), [garde, chef])
  assert.equal(store.moveField(equipe, 1), false)
  assert.equal(undos(store), 1)
})

test('a row’s name can be edited in place, and an empty name is refused', () => {
  const { doc, chef } = fixture()
  const store = createStore(doc, 'edit')
  assert.ok(store.openCell({ kind: 'field-name', fieldId: chef }))
  assert.equal(store.cell!.draft, 'Chef')
  store.cellPress({ kind: 'text', value: 'Chef de jour' })
  store.cellPress({ kind: 'enter' })
  assert.equal(store.doc.dayFields[0].name, 'Chef de jour')
  store.openCell({ kind: 'field-name', fieldId: chef })
  store.cellPress({ kind: 'text', value: '   ' })
  store.cellPress({ kind: 'enter' })
  assert.equal(store.doc.dayFields[0].name, 'Chef de jour')
  assert.equal(undos(store), 1)
})
