// What dropping a row of a camp's list would do: reorder, merge, add as
// member, refuse or nothing (editors ticket 01, notes 338–344).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { MERGE_DWELL_MS, dropOnRow } from '../src/board/list-drop.ts'
import type { ListRow } from '../src/board/list-drop.ts'

// three rows of 20 high in the 'a' list, two in the 'b' list below them
const row = (id: string, list: string, top: number): ListRow => ({ id, list, top, bottom: top + 20 })
const rows = [row('x', 'a', 0), row('y', 'a', 20), row('z', 'a', 40), row('p', 'b', 60), row('q', 'b', 80)]
const [x, y, z, p] = rows
const merging = { merge: true }

test('the upper half of a row, before the dwell, is a reorder to the gap before it', () => {
  assert.deepEqual(dropOnRow(x, 21, rows, 0, merging), { kind: 'reorder', index: 0 })
  assert.deepEqual(dropOnRow(x, 59, rows, 0, merging), { kind: 'reorder', index: 2 })
})

test('the same edge point with the dwell elapsed is still a reorder: it is not centred', () => {
  assert.deepEqual(dropOnRow(x, 21, rows, MERGE_DWELL_MS * 4, merging), { kind: 'reorder', index: 0 })
  assert.deepEqual(dropOnRow(x, 39, rows, MERGE_DWELL_MS * 4, merging), { kind: 'reorder', index: 1 })
})

test('centred on a row, before the dwell, is a reorder; after it, a merge', () => {
  assert.deepEqual(dropOnRow(x, 30, rows, MERGE_DWELL_MS - 1, merging), { kind: 'reorder', index: 1 })
  assert.deepEqual(dropOnRow(x, 30, rows, MERGE_DWELL_MS, merging), { kind: 'merge', into: 'y' })
})

test('a list that does not merge never does, however long the pointer rests', () => {
  assert.deepEqual(dropOnRow(x, 30, rows, 9999, { merge: false }), { kind: 'reorder', index: 1 })
})

test('on the grabbed row itself, or off every row, nothing', () => {
  assert.deepEqual(dropOnRow(y, 30, rows, 9999, merging), { kind: 'nothing' })
  assert.deepEqual(dropOnRow(y, 500, rows, 0, merging), { kind: 'nothing' })
})

test('a row of another list is refused, unless the rules make it a team to join', () => {
  assert.deepEqual(dropOnRow(x, 70, rows, 0, merging), { kind: 'refused', on: 'p' })
  const joining = { merge: true, member: { a: 'b' } }
  assert.deepEqual(dropOnRow(x, 70, rows, 0, joining), { kind: 'member', of: 'p' })
  // and not the other way round
  assert.deepEqual(dropOnRow(p, 10, rows, 0, joining), { kind: 'refused', on: 'x' })
  void z
})

test('the index counts the rows without the grabbed one, as the model reads it', () => {
  // grabbing x and dropping in the lower half of z: after all three, so index 2 among the two others
  assert.deepEqual(dropOnRow(x, 58, rows, 0, merging), { kind: 'reorder', index: 2 })
  // grabbing z and dropping in the upper half of x: first
  assert.deepEqual(dropOnRow(z, 1, rows, 0, merging), { kind: 'reorder', index: 0 })
})
