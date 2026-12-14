// Black-box tests for the measured metrics (spec: .scratch/picasso-grid-shape/,
// ticket 01): the inverse geometry reads the columns' real edges, so it must
// answer right on a board whose columns are NOT all the same width, and
// identically to the old average on one whose are.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { boxRect, boxRows, hitBoard, layoutBoard } from '../src/board/layout.ts'
import type { BoardMetrics } from '../src/board/layout.ts'
import { columnPosition, edgeOf, hitRect, nearestBox } from '../src/board/hit.ts'
import { SHOW, boxOf, camp, evenMetrics, place } from './board-fixtures.ts'

// three columns of 100, 50 and 150
const metrics = (edges: number[]): BoardMetrics => ({ originX: 0, originY: 0, columnEdges: edges, pxPerMinute: 1.2 })
const UNEVEN = metrics([0, 100, 150, 300])

test('a position and its pixel are each other’s inverse, past the edges too', () => {
  for (const x of [-60, 0, 30, 100, 125, 149, 150, 299, 300, 450]) {
    assert.ok(Math.abs(edgeOf(UNEVEN, columnPosition(UNEVEN, x)) - x) < 1e-9, `x = ${x}`)
  }
  assert.equal(columnPosition(UNEVEN, 125), 1.5)
  assert.equal(edgeOf(UNEVEN, 2.5), 225)
})

test('a point finds its column by the real edges, and the board’s edge is a wall', () => {
  const doc = camp(1, ['A', 'B', 'C'])
  const layout = layoutBoard(doc, SHOW)
  const at = (x: number) => hitBoard(layout, UNEVEN, { x, y: 0 })?.column
  assert.deepEqual([at(-500), at(0), at(99), at(100), at(149), at(150), at(299), at(9000)], [0, 0, 0, 1, 1, 2, 2, 2])
})

test('a board with no column answers nothing', () => {
  const layout = { ...layoutBoard(camp(1, ['A']), SHOW), columns: [] }
  assert.equal(hitBoard(layout, metrics([]), { x: 10, y: 10 }), null)
})

test('a lasso and the nearest box read the real edges', () => {
  let doc = camp(1, ['A', 'B', 'C'])
  const [day] = doc.days.map((d) => d.id)
  const [a, b, c] = doc.tracks.map((t) => t.id)
  const id: string[] = []
  for (const trackId of [a, b, c]) {
    let made: string
    ;[doc, made] = place(doc, { dayId: day, trackId, start: '09:00', end: '10:00', label: 'Jeu' })
    id.push(made)
  }
  const layout = layoutBoard(doc, SHOW)
  const row = { top: 0, bottom: 2000 }
  // x 110..140 is wholly inside the 50-wide middle column
  assert.deepEqual(hitRect(layout, UNEVEN, { left: 110, right: 140, ...row }), [id[1]])
  // the board's own order is by identifier, not the list's (sync, ticket 02)
  assert.deepEqual(hitRect(layout, UNEVEN, { left: 90, right: 160, ...row }).sort(), [...id].sort())
  assert.equal(nearestBox(layout, UNEVEN, id, { x: 160, y: 200 }), id[2])
  assert.equal(nearestBox(layout, UNEVEN, id, { x: 120, y: 200 }), id[1])
})

test('equal edges answer as the old single width did', () => {
  const even = evenMetrics(112, 1.2)
  for (const x of [0, 55, 111, 112, 168, 336.5]) assert.equal(columnPosition(even, x), x / 112)
})

test('rows times the row height are the inverse geometry’s pixels (notes 240)', () => {
  let doc = camp(1, ['A'])
  const step = doc.grid.slotMinutes
  const rowHeight = 1.2 * step
  for (const [start, end] of [['09:00', '10:30'], ['09:10', '10:25']]) {
    let id: string
    ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end, label: 'Jeu' })
    const box = boxOf(doc, id)
    const rect = boxRect(box, 1.2)
    assert.ok(Math.abs((box.offset / step) * rowHeight - rect.top) < 1e-9)
    assert.ok(Math.abs((box.height / step) * rowHeight - rect.height) < 1e-9)
  }
})

test('the painter’s rows are the minutes over the step, fractional off the grid (notes 240)', () => {
  let doc = camp(1, ['A'])
  doc = { ...doc, grid: { ...doc.grid, slotMinutes: 30 } }
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '15:45', end: '16:30', label: 'Jeu' })
  const rows = boxRows(boxOf(doc, id), layoutBoard(doc, SHOW).slotMinutes)
  // the grid opens at 07:00: 15:45 is 525 minutes down, row 17.5 of 30
  assert.deepEqual([rows.top, rows.height], [17.5, 1.5])
})
