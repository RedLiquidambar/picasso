// Days at the ends of the camp, and the phantom Day that offers them (spec:
// .scratch/picasso-header/, ticket 07). The phantom is an edit-mode field of
// its own: it never enters `columns`, so no real column moves and a point over
// the first real column still resolves to column 0.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { hitBoard } from '../src/board/hit.ts'
import { menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf, MenuSub } from '../src/menu.ts'
import { addCategory, computeActivityPrefix, dateOfDay, removeDayAtStart } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { SHOW, camp, evenMetrics, place } from './board-fixtures.ts'

const EDIT = { mode: 'edit' } as const

function fixture() {
  let doc = camp(3, ['A', 'B'], '2026-07-06')
  const [d1, d2, d3] = doc.days.map((d) => d.id)
  const [a] = doc.tracks.map((t) => t.id)
  let x: string, y: string
  ;[doc, x] = place(doc, { dayId: d1, trackId: a, start: '09:00', end: '10:00', label: 'One' })
  ;[doc, y] = place(doc, { dayId: d1, start: '11:00', end: '12:00', label: 'Two' })
  return { doc, d1, d2, d3, a, x, y }
}
const undos = (store: ReturnType<typeof createStore>) => { let n = 0; while (store.undo()) n++; return n }
const bandMenu = (doc: ReturnType<typeof camp>) =>
  menuFor(doc, { selected: [], pointing: 'track', canPaste: false, trackId: doc.tracks[0].id, dayId: doc.days[0].id, measuredWidth: 15 })
const sub = (items: MenuItem[], label: string) => items.find((i): i is MenuSub => i.type === 'submenu' && i.label === label)!

test('the phantoms are an edit-mode field of their own, and no real column moves', () => {
  const { doc } = fixture()
  const shown = layoutBoard(doc, SHOW)
  const edited = layoutBoard(doc, EDIT)
  assert.equal(shown.phantomDays, undefined)
  assert.deepEqual(edited.phantomDays, [{ place: 'before' }, { place: 'after' }])
  assert.deepEqual(edited.columns, shown.columns)
  assert.deepEqual(edited.headerRows, shown.headerRows)
  assert.deepEqual(edited.boxes, shown.boxes)
  assert.equal(edited.columns[0].index, 0)
})

test('with a phantom at each end, a point over the first real column is column 0, and the last is the last', () => {
  const { doc } = fixture()
  const metrics = evenMetrics(100, 1, 6)
  const shown = layoutBoard(doc, SHOW)
  const edited = layoutBoard(doc, EDIT)
  for (const x of [1, 50, 99, 150, 599]) {
    assert.deepEqual(hitBoard(edited, metrics, { x, y: 10 }), hitBoard(shown, metrics, { x, y: 10 }))
  }
  assert.equal(hitBoard(edited, metrics, { x: 40, y: 0 })?.column, 0)
  assert.equal(hitBoard(edited, metrics, { x: 590, y: 0 })?.column, edited.columns.length - 1)
})

test('a Day removed from the front keeps every other Day on its date', () => {
  const { doc, d2, d3 } = fixture()
  const next = removeDayAtStart(doc)
  assert.equal(next.days.length, 2)
  assert.equal(next.startDate, '2026-07-07')
  assert.equal(dateOfDay(next, d2), dateOfDay(doc, d2))
  assert.equal(dateOfDay(next, d3), dateOfDay(doc, d3))
  assert.equal(next.activities.length, 0, 'its activities went with it')
  assert.equal(removeDayAtStart({ ...doc, startDate: undefined }).startDate, undefined)
  assert.throws(() => removeDayAtStart(camp(1, [''])), /last Day/)
})

test('addDay at the beginning keeps every date; at the end it appends; each is one undo entry', () => {
  const { doc, d1 } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.addDay('start'), true)
  assert.equal(store.doc.days.length, 4)
  assert.equal(store.doc.startDate, '2026-07-05')
  assert.equal(dateOfDay(store.doc, d1), '2026-07-06')
  assert.equal(store.addDay('end'), true)
  assert.equal(store.doc.days.length, 5)
  assert.equal(store.doc.days[4].id !== d1, true)
  assert.equal(undos(store), 2)
  assert.deepEqual(store.doc, doc)
})

test('removeDay at either end, as one entry; the only Day is refused; show mode is inert', () => {
  const { doc, d2, d3 } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.removeDay('end'), true)
  assert.deepEqual(store.doc.days.map((d) => d.id), [doc.days[0].id, d2])
  assert.equal(store.removeDay('start'), true)
  assert.deepEqual(store.doc.days.map((d) => d.id), [d2])
  assert.equal(store.doc.startDate, '2026-07-07')
  assert.equal(store.removeDay('end'), false)
  assert.equal(store.removeDay('start'), false)
  assert.equal(undos(store), 2)
  assert.equal(createStore(doc, 'show').addDay('end'), false)
  assert.equal(createStore(doc, 'show').removeDay('end'), false)
  void d3
})

test('the store counts what a removal would destroy, so the shell can ask first', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.dayActivityCount('start'), 2)
  assert.equal(store.dayActivityCount('end'), 0)
})

test('a Category anchored on the old first Day still counts from it after a Day is added in front', () => {
  let { doc, d1, a } = fixture()
  doc = addCategory(doc, { id: 'ac', name: 'AC', color: '#e07a00', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'day', anchorDayId: d1 } })
  let id: string
  ;[doc, id] = place(doc, { dayId: d1, trackId: a, start: '14:00', end: '15:00', label: 'Num', categoryId: 'ac' })
  const before = computeActivityPrefix(doc, id)
  const store = createStore(doc, 'edit')
  store.addDay('start')
  assert.equal(computeActivityPrefix(store.doc, id), before)
})

test('the band’s menu adds and deletes a Day through submenus of the two ends, and nothing else', () => {
  const { doc } = fixture()
  const items = bandMenu(doc)
  const add = sub(items, 'Add a day')
  const del = sub(items, 'Delete a day')
  assert.deepEqual(add.items.map((i) => (i as MenuLeaf).action), [{ kind: 'day-add', at: 'start' }, { kind: 'day-add', at: 'end' }])
  assert.deepEqual(add.items.map((i) => (i as MenuLeaf).label), ['At the beginning', 'At the end'])
  assert.deepEqual(del.items.map((i) => (i as MenuLeaf).action), [{ kind: 'day-remove', at: 'start' }, { kind: 'day-remove', at: 'end' }])
  assert.deepEqual(del.items.map((i) => (i as MenuLeaf).label), ['The first day', 'The last day'])
  // the only Day cannot be deleted
  const single = bandMenu(camp(1, ['A', 'B']))
  assert.deepEqual(sub(single, 'Delete a day').items.map((i) => (i as MenuLeaf).disabled), [true, true])
})

test('over a phantom stub the band’s menu is the camp’s, with no Track and no Day to speak for', () => {
  const { doc } = fixture()
  const labels = (items: MenuItem[]) => items.flatMap((i) => (i.type === 'separator' ? [] : [i.label]))
  assert.deepEqual(labels(menuFor(doc, { selected: [], pointing: 'camp', canPaste: false })), ['Add a day', 'Delete a day', 'Date format', 'Edit columns…'])
})
