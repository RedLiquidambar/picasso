// Black-box tests for overlapping activities sharing a column (spec:
// .scratch/picasso-board-render/, ticket 03): which lane each takes, and
// how many lanes its group of overlapping activities needs.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { boxOf, camp, place } from './board-fixtures.ts'

/** `[lane, lanes]` for each span, in the order given, all placed on one
 *  Track of one Day. */
function lanes(spans: Array<[string, string]>, doc: PlanningDoc = camp(1, [''])): Array<[number, number]> {
  const ids: string[] = []
  for (const [start, end] of spans) {
    let id: string
    ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end, label: `${start}` })
    ids.push(id)
  }
  return ids.map((id) => [boxOf(doc, id).lane, boxOf(doc, id).lanes])
}

test('an activity overlapping nothing keeps the whole column', () => {
  assert.deepEqual(lanes([['09:00', '10:00'], ['10:30', '11:00']]), [[0, 1], [0, 1]])
})

test('two overlapping activities halve the column, side by side', () => {
  assert.deepEqual(lanes([['09:00', '10:30'], ['10:00', '11:00']]), [[0, 2], [1, 2]])
})

test('three and four concurrent activities divide the column evenly', () => {
  // two identical spans take lanes 0 and 1; which is which is the next test's
  const [first, second, third] = lanes([['09:00', '10:00'], ['09:00', '10:00'], ['09:30', '10:00']])
  assert.deepEqual([first, second].sort(), [[0, 3], [1, 3]])
  assert.deepEqual(third, [2, 3])
  assert.deepEqual(lanes([['09:00', '12:00'], ['09:15', '10:00'], ['09:30', '10:00'], ['09:45', '11:00']]),
    [[0, 4], [1, 4], [2, 4], [3, 4]])
})

test('two identical spans: the one named first is on the left, whatever the list says', () => {
  const doc = camp(1, [''])
  const at = { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00' }
  const [d1, zebre] = place(doc, { ...at, label: 'Zèbre' })
  const [d2, atelier] = place(d1, { ...at, label: 'Atelier' }) // listed second
  assert.equal(boxOf(d2, atelier).lane, 0)
  assert.equal(boxOf(d2, zebre).lane, 1)
  const reversed = { ...d2, activities: [...d2.activities].reverse() }
  assert.equal(boxOf(reversed, atelier).lane, 0)
})

test('touching is not overlapping: one ending as the next starts', () => {
  assert.deepEqual(lanes([['09:00', '10:00'], ['10:00', '11:00']]), [[0, 1], [0, 1]])
})

test('a later activity reuses a freed lane rather than narrowing the column further', () => {
  // A runs all morning; B and then C sit beside it, C taking the lane B left
  assert.deepEqual(lanes([['09:00', '12:00'], ['09:00', '10:00'], ['10:30', '11:30']]), [[0, 2], [1, 2], [1, 2]])
})

test('lanes are assigned by start time, not by where the activity sits in the list', () => {
  // the same shape as above, entered backwards
  assert.deepEqual(lanes([['10:30', '11:30'], ['09:00', '10:00'], ['09:00', '12:00']]), [[1, 2], [1, 2], [0, 2]])
})

test('only the overlapping group splits: the rest of the column keeps its width', () => {
  assert.deepEqual(lanes([['09:00', '10:00'], ['09:30', '10:30'], ['14:00', '15:00']]), [[0, 2], [1, 2], [0, 1]])
})

test('a chain of overlaps is one group, as wide as its busiest moment', () => {
  // A overlaps B, B overlaps C, A and C never meet: two lanes, not three
  assert.deepEqual(lanes([['09:00', '10:00'], ['09:30', '11:00'], ['10:30', '12:00']]), [[0, 2], [1, 2], [0, 2]])
})

test('activities in different columns never share lanes', () => {
  let doc = camp(2, ['1B', '2B'])
  let a: string, b: string, c: string
  ;[doc, a] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'a' })
  ;[doc, b] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[1].id, start: '09:00', end: '10:00', label: 'b' })
  ;[doc, c] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'c' })
  for (const id of [a, b, c]) assert.deepEqual([boxOf(doc, id).lane, boxOf(doc, id).lanes], [0, 1])
})

test('an activity on a hidden Track takes no lane from the column beside it', () => {
  let doc = camp(1, ['1B', '2B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'caché' })
  let shown: string
  ;[doc, shown] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[1].id, start: '09:00', end: '10:00', label: 'vu' })
  assert.deepEqual([boxOf(doc, shown).lane, boxOf(doc, shown).lanes], [0, 1])
})
