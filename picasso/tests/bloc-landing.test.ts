// Black-box tests for where a dropped bloc lands (ruban ticket 08) and for
// the model's move it ends in.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { landBloc } from '../src/board/bloc-landing.ts'
import type { PanelRect, Rect } from '../src/board/bloc-landing.ts'
import { blocksInOrder, placeBloc, resolveView, setBlockView } from '../src/model.ts'
import type { ViewBlock } from '../src/model.ts'
import { camp } from './board-fixtures.ts'

const rect = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom })

// a 1000×600 page: top strip and bottom strip, a left and a right column,
// the board between them
const panel = (place: PanelRect['place'], r: Rect, blocs: [ViewBlock, Rect][] = []): PanelRect =>
  ({ place, ...r, blocs: blocs.map(([kind, rect]) => ({ kind, rect })) })

const page: PanelRect[] = [
  panel('top', rect(0, 0, 1000, 60), [['metadata', rect(0, 0, 300, 60)], ['notes', rect(300, 0, 600, 60)]]),
  panel('left', rect(0, 60, 150, 540)),
  panel('right', rect(850, 60, 1000, 540), [['responsibles', rect(850, 60, 1000, 200)], ['legend', rect(850, 200, 1000, 400)]]),
  panel('bottom', rect(0, 540, 1000, 600)),
]

test('a point in each panel lands in it', () => {
  assert.deepEqual(landBloc({ x: 500, y: 30 }, page, 'legend'), { kind: 'land', place: 'top', index: 2 })
  assert.deepEqual(landBloc({ x: 70, y: 300 }, page, 'legend'), { kind: 'land', place: 'left', index: 0 })
  assert.deepEqual(landBloc({ x: 900, y: 500 }, page, 'notes'), { kind: 'land', place: 'right', index: 2 })
  assert.deepEqual(landBloc({ x: 500, y: 570 }, page, 'legend'), { kind: 'land', place: 'bottom', index: 0 })
})

test('a point between two blocs lands between them, along the panel’s own axis', () => {
  // top is a row: before the first, between, after the last
  assert.equal((landBloc({ x: 100, y: 30 }, page, 'legend') as { index: number }).index, 0)
  assert.equal((landBloc({ x: 400, y: 30 }, page, 'legend') as { index: number }).index, 1)
  // right is a column
  assert.equal((landBloc({ x: 900, y: 100 }, page, 'notes') as { index: number }).index, 0)
  assert.equal((landBloc({ x: 900, y: 250 }, page, 'notes') as { index: number }).index, 1)
})

test('the dragged bloc does not count among its own panel’s blocs', () => {
  // metadata dragged within the top panel: only notes is "another", so
  // the far right of the strip is position 1, not 2
  assert.deepEqual(landBloc({ x: 900, y: 30 }, page, 'metadata'), { kind: 'land', place: 'top', index: 1 })
})

test('a point over the board, or off every panel, lands nowhere', () => {
  assert.equal(landBloc({ x: 500, y: 300 }, page, 'legend'), null)
  assert.equal(landBloc({ x: -5, y: 300 }, page, 'legend'), null)
})

test('a panel holding three other blocs refuses a fourth', () => {
  const crowded = [panel('left', rect(0, 0, 100, 300), [
    ['legend', rect(0, 0, 100, 100)], ['responsibles', rect(0, 100, 100, 200)], ['metadata', rect(0, 200, 100, 300)],
  ])]
  assert.deepEqual(landBloc({ x: 50, y: 150 }, crowded, 'notes'), { kind: 'full', place: 'left' })
  // …but one of its own may move within it
  assert.deepEqual(landBloc({ x: 50, y: 250 }, crowded, 'legend'), { kind: 'land', place: 'left', index: 1 })
})

const order = (doc: ReturnType<typeof camp>, place: string): ViewBlock[] => {
  const view = resolveView(doc)
  return blocksInOrder(view).filter((b) => view.blocks[b].place === place)
}

test('placing a bloc puts it in the panel at the position, one change', () => {
  const doc = camp(1, [''])
  // defaults: metadata top, legend bottom, responsibles right
  const moved = placeBloc(doc, 'legend', 'top', 0)
  assert.deepEqual(order(moved, 'top'), ['legend', 'metadata'])
  assert.deepEqual(order(placeBloc(doc, 'legend', 'top', 1), 'top'), ['metadata', 'legend'])
  assert.deepEqual(order(placeBloc(doc, 'legend', 'top', 9), 'top'), ['metadata', 'legend'])
  assert.deepEqual(order(moved, 'bottom'), [])
})

test('moving within a panel reorders it, and the order survives the tie-break', () => {
  let doc = setBlockView(camp(1, ['']), 'legend', { place: 'top' })
  assert.deepEqual(order(doc, 'top'), ['legend', 'metadata'])
  doc = placeBloc(doc, 'legend', 'top', 1)
  assert.deepEqual(order(doc, 'top'), ['metadata', 'legend'])
})

test('a hidden bloc keeps its place while others are placed around it', () => {
  let doc = setBlockView(camp(1, ['']), 'notes', { place: 'top', show: false })
  doc = placeBloc(doc, 'legend', 'top', 0)
  assert.deepEqual(order(doc, 'top'), ['legend', 'metadata', 'notes'])
})
