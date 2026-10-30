// Black-box tests for pulling a column's edge (spec:
// .scratch/picasso-grid-shape/, ticket 06): a new kind of the board's gesture
// machine, so the threshold, Escape, the undo entry and show mode are the
// machine's own, and this checks that they hold.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import { SHOW, camp } from './board-fixtures.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { WIDTH_RANGE } from '../src/model.ts'

const NO_COPY = { copy: false }
const CH = 8
const edges = [0, 100, 200, 300]
const metrics = { originX: 0, originY: 0, columnEdges: edges, pxPerMinute: 1.2 }

function fixture() {
  const doc = camp(1, ['A', 'B', 'C'])
  return { doc, tracks: doc.tracks.map((t) => t.id) }
}

/** A grip on the right edge of column `at` — or on the axis (null). */
function grab(store: EditorStore, trackId: string | null, at = 0): boolean {
  const subject = trackId === null
    ? { kind: 'width' as const, trackId, edgeX: 0, widthPx: 80, chPx: CH }
    : { kind: 'width' as const, trackId, edgeX: edges[at + 1], widthPx: 100, chPx: CH }
  return store.beginGesture(subject, metrics, { x: subject.edgeX, y: 0 })
}

const shownWidth = (store: EditorStore) => (store.preview?.kind === 'width' ? store.preview.width : null)

test('a press that does not travel eight pixels writes nothing and shows nothing', () => {
  const { doc, tracks } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(grab(store, tracks[0]), true)
  store.pointerAt({ x: 100 + 7, y: 0 }, NO_COPY)
  assert.equal(store.preview?.crossedThreshold, false)
  store.commitGesture()
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
})

test('a drag shows a guide at the edge as it would be left, and writes nothing until the release', () => {
  const { doc, tracks } = fixture()
  const store = createStore(doc, 'edit')
  grab(store, tracks[1], 1)
  store.pointerAt({ x: 200 + 40, y: 0 }, NO_COPY)
  assert.equal(store.preview?.kind === 'width' && store.preview.guideX, 240)
  assert.equal(shownWidth(store), 17.5)
  assert.equal(store.doc, doc, 'the board has not reflowed')
})

test('a release writes one undo entry, and undo gives the previous width back', () => {
  const { doc, tracks } = fixture()
  const store = createStore(doc, 'edit')
  grab(store, tracks[0])
  store.pointerAt({ x: 100 + 60, y: 0 }, NO_COPY)
  store.commitGesture()
  assert.equal(store.doc.tracks[0].width, 20)
  assert.equal(layoutBoard(store.doc, SHOW).columns[0].width, 20)
  store.undo()
  assert.equal(store.doc.tracks[0].width, undefined)
  assert.equal(store.canUndo, false)
})

test('Escape abandons: nothing written, nothing to undo', () => {
  const { doc, tracks } = fixture()
  const store = createStore(doc, 'edit')
  grab(store, tracks[0])
  store.pointerAt({ x: 100 + 60, y: 0 }, NO_COPY)
  store.cancelGesture()
  store.commitGesture()
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
})

test('a drag past the floor stops at the floor, and past the ceiling at the ceiling', () => {
  const { doc, tracks } = fixture()
  const store = createStore(doc, 'edit')
  grab(store, tracks[0])
  store.pointerAt({ x: -500, y: 0 }, NO_COPY)
  assert.equal(shownWidth(store), WIDTH_RANGE.min)
  assert.equal(store.preview?.kind === 'width' && store.preview.guideX, 100 + WIDTH_RANGE.min * CH - 100)
  store.pointerAt({ x: 99999, y: 0 }, NO_COPY)
  assert.equal(shownWidth(store), WIDTH_RANGE.max)
  store.commitGesture()
  assert.equal(store.doc.tracks[0].width, WIDTH_RANGE.max)
})

test('the time axis’s edge resizes the axis the same way', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  grab(store, null)
  store.pointerAt({ x: 40, y: 0 }, NO_COPY)
  store.commitGesture()
  assert.equal(store.doc.view?.axisWidth, 15)
  store.undo()
  assert.equal(store.doc.view, undefined)
})

test('the gesture cannot start in show mode', () => {
  const { doc, tracks } = fixture()
  assert.equal(grab(createStore(doc, 'show'), tracks[0]), false)
})
