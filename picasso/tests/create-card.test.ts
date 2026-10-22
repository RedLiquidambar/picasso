// A created activity opens its card
// (spec: .scratch/picasso-activity-editor/, ticket 07), driven at the store.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics } from '../src/store.ts'
import { minutesOf } from '../src/board/clock.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { SHOW, boxOf, camp, place } from './board-fixtures.ts'

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }
const NO_MODS = { copy: false }

function fixture() {
  const doc0 = camp(1, ['Hiboux', 'Loutres'])
  const [day] = doc0.days.map((d) => d.id)
  const [hiboux] = doc0.tracks.map((t) => t.id)
  const [doc, a] = place(doc0, { dayId: day, trackId: hiboux, start: '09:00', end: '10:00', label: 'Jeu' })
  return { doc, a }
}

/** Drag out of empty grid in column 0, from 14:00 down an hour. */
function dragCreate(store: ReturnType<typeof createStore>) {
  const layout = layoutBoard(store.doc, SHOW)
  const column = layout.columns[0]
  const y = (m: number) => (m - minutesOf(layout.startTime)) * METRICS.pxPerMinute
  const at = { x: 56, y: y(minutesOf('14:00')) }
  store.clickBoard({ activityId: null, column: 0 })
  store.beginGesture({ kind: 'create', spot: { column: 0, dayId: column.dayId, trackId: column.trackId, minutes: minutesOf('14:00') } }, METRICS, at)
  for (const part of [1 / 3, 2 / 3, 1]) store.pointerAt({ x: at.x, y: at.y + 60 * METRICS.pxPerMinute * part }, NO_MODS)
  store.commitGesture()
}

function made(store: ReturnType<typeof createStore>, count: number) {
  assert.equal(store.doc.activities.length, count)
  return store.doc.activities[store.doc.activities.length - 1]
}

function selected(store: ReturnType<typeof createStore>, doc: ReturnType<typeof fixture>['doc'], a: string) {
  store.clickBoard({ activityId: a, column: boxOf(doc, a).column })
}

test('N creates the activity and opens its card on it', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  assert.equal(store.createAfterSelection(), true)
  const added = made(store, 2)
  assert.deepEqual(store.editor?.activityIds, [added.id])
  assert.equal(store.editor?.created, true)
  assert.deepEqual(store.selection.ids, [added.id])
  assert.notEqual(store.selection.cursor, null)
})

test('a drag out of empty grid opens the card on release', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  dragCreate(store)
  const added = made(store, 2)
  assert.deepEqual(store.editor?.activityIds, [added.id])
  assert.equal(store.editor?.created, true)
})

test('Escape removes the created activity and leaves nothing to undo', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  store.createAfterSelection()
  store.editorPress({ kind: 'text', value: 'Oups' })
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.deepEqual(store.doc.activities, doc.activities)
  assert.deepEqual(store.selection.ids, [a])
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
})

test('Escape after a drag create also removes it', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  dragCreate(store)
  store.editorPress({ kind: 'escape' })
  assert.deepEqual(store.doc.activities, doc.activities)
  assert.equal(store.canUndo, false)
})

test('Enter on a name keeps the activity, and one Ctrl+Z undoes create and name', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  store.createAfterSelection()
  store.editorPress({ kind: 'text', value: 'Veillée' })
  store.editorPress({ kind: 'enter' })
  assert.equal(made(store, 2).label, 'Veillée')
  store.undo()
  assert.deepEqual(store.doc.activities, doc.activities)
  assert.equal(store.canUndo, false)
})

test('Enter on an empty name keeps the activity, unnamed, as one undo entry', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  store.createAfterSelection()
  store.editorPress({ kind: 'enter' })
  assert.equal(made(store, 2).label, '')
  store.undo()
  assert.deepEqual(store.doc.activities, doc.activities)
  assert.equal(store.canUndo, false)
})

test('N, type, Enter, N chains down the Track', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  store.createAfterSelection()
  store.editorPress({ kind: 'text', value: 'Un' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.createAfterSelection(), true)
  const two = made(store, 3)
  assert.equal(two.start, '11:00')
  assert.equal(store.editor?.created, true)
})

test('a paste opens no card', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  selected(store, doc, a)
  store.copySelection()
  store.pasteClipboard()
  assert.equal(store.doc.activities.length, 2)
  assert.equal(store.editor, null)
})
