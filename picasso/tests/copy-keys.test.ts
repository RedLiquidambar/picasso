// `C` and an arrow copy the selection (spec: .scratch/picasso-activity-editor/,
// ticket 10): the first arrow of a held `C` makes the copy one step away,
// further arrows move THAT copy, and letting go of `C` ends the run.
//
// Driven through the store the way the shell drives it: `copySelection` for
// each arrow pressed under `C`, `endCopy` for the keyup. Which key is held is
// the shell's, tried in a browser.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import type { Activity, PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['Castors', 'Hiboux', 'Salamandres'])
  const [day1] = doc.days.map((d) => d.id)
  const [castors, hiboux] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('atelier', { dayId: day1, trackId: castors, start: '09:00', end: '10:00', label: 'Atelier vannerie' })
  put('jeu', { dayId: day1, trackId: hiboux, start: '10:00', end: '11:00', label: 'Jeu de piste' })
  put('tot', { dayId: day1, trackId: castors, start: '07:00', end: '08:00', label: 'Lever' })
  return { doc, id }
}

function selecting(doc: PlanningDoc, ids: string[]): EditorStore {
  const store = createStore(doc, 'edit')
  ids.forEach((id, i) => {
    const column = layoutBoard(doc, SHOW).boxes.find((b) => b.activityId === id)?.column ?? 0
    store.clickBoard({ activityId: id, column, add: i > 0 })
  })
  return store
}

const find = (doc: PlanningDoc, id: string): Activity => {
  const a = doc.activities.find((x) => x.id === id)
  assert.ok(a, `no activity ${id}`)
  return a
}
const times = (a: Activity): string => `${a.start}-${a.end}`

test('C and an arrow copy the selection one step away and select the copy', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  assert.equal(store.copySelection('down'), true)
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
  assert.equal(times(find(store.doc, id.atelier)), '09:00-10:00', 'the original has not moved')
  assert.equal(store.selection.ids.length, 1)
  const copy = find(store.doc, store.selection.ids[0])
  assert.notEqual(copy.id, id.atelier)
  assert.equal(times(copy), '09:15-10:15')
  assert.equal(copy.label, 'Atelier vannerie')
})

test('further arrows of the same run move that copy and sow nothing', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  for (let i = 0; i < 4; i += 1) store.copySelection('down')
  assert.equal(store.doc.activities.length, doc.activities.length + 1, 'one copy, however many arrows')
  assert.equal(times(find(store.doc, store.selection.ids[0])), '10:00-11:00')
  assert.equal(times(find(store.doc, id.atelier)), '09:00-10:00')
})

test('letting go of C and pressing it again makes a new copy', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  store.copySelection('down')
  const first = store.selection.ids[0]
  store.endCopy()
  store.copySelection('down')
  assert.equal(store.doc.activities.length, doc.activities.length + 2)
  assert.notEqual(store.selection.ids[0], first)
  assert.equal(times(find(store.doc, first)), '09:15-10:15', 'the first copy stays where it was')
  assert.equal(times(find(store.doc, store.selection.ids[0])), '09:30-10:30', 'the second copies the first')
})

test('a selection of several is copied as a block, shape intact', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  store.copySelection('right')
  store.copySelection('down')
  assert.equal(store.doc.activities.length, doc.activities.length + 2)
  assert.equal(times(find(store.doc, id.atelier)), '09:00-10:00')
  assert.equal(times(find(store.doc, id.jeu)), '10:00-11:00')
  const copies = store.selection.ids.map((c) => find(store.doc, c))
  assert.deepEqual(copies.map(times).sort(), ['09:15-10:15', '10:15-11:15'])
  assert.ok(copies.every((c) => c.id !== id.atelier && c.id !== id.jeu))
})

test('each arrow is its own undo entry', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  store.copySelection('down')
  store.copySelection('down')
  store.undo()
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
  store.undo()
  assert.equal(store.doc.activities.length, doc.activities.length)
})

test('at the grid’s edge nothing is copied and no entry is made', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.tot])
  assert.equal(store.copySelection('up'), true, 'the key is taken')
  assert.equal(store.doc, doc)
  assert.equal(store.dirty, false)
})

test('inert in show mode and with nothing selected', () => {
  const { doc, id } = fixture()
  assert.equal(createStore(doc, 'show').copySelection('down'), false)
  assert.equal(createStore(doc, 'edit').copySelection('down'), false)
  void id
})

test('a run does not outlive its copy: after an undo, the next arrow copies afresh', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  store.copySelection('down')
  store.undo()
  store.clickBoard({ activityId: id.atelier, column: 0 })
  store.copySelection('down')
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
  assert.equal(times(find(store.doc, id.atelier)), '09:00-10:00')
})

test('undo and redo end a run: redoing the copy does not make the next arrow move it', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  store.copySelection('down')
  store.undo()
  store.redo()
  store.copySelection('down')
  assert.equal(store.doc.activities.length, doc.activities.length + 2)
})
