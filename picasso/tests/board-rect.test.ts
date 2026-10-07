// Black-box tests for where a box is drawn (spec:
// .scratch/picasso-editing-foundation/, ticket 01): the forward half of the
// board's geometry, which every surface shares and which the editor's
// pointer arithmetic will one day be read back against.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { boxRect } from '../src/board/layout.ts'
import type { PlanningDoc } from '../src/model.ts'
import { boxOf, camp, place } from './board-fixtures.ts'

/** The planning with an activity on Track `track` of Day `day`. */
const onTrack = (doc: PlanningDoc, day: number, track: number, start: string, end: string) =>
  place(doc, { dayId: doc.days[day].id, trackId: doc.tracks[track].id, start, end, label: 'Rodéo' })

/** The planning with a common activity on Day `day`. */
const band = (doc: PlanningDoc, day: number, start: string, end: string) =>
  place(doc, { dayId: doc.days[day].id, start, end, label: 'Dîner' })

test('a box’s top and height are its minutes times the scale', () => {
  let doc = camp(1, ['1B'])
  let id: string
  ;[doc, id] = onTrack(doc, 0, 0, '09:00', '10:30')
  const rect = boxRect(boxOf(doc, id), 1.2)
  // the grid opens at 07:00: two hours down, an hour and a half tall
  assert.deepEqual([rect.top, rect.height], [120 * 1.2, 90 * 1.2])
})

test('the scale moves a box down the grid and nothing else', () => {
  let doc = camp(2, ['1B', '2B'])
  let id: string
  ;[doc, id] = onTrack(doc, 1, 1, '14:00', '15:00')
  const small = boxRect(boxOf(doc, id), 1)
  const large = boxRect(boxOf(doc, id), 3)
  assert.deepEqual([large.top, large.height], [small.top * 3, small.height * 3])
  // a column's width belongs to the surface, so the horizontal cannot move
  assert.deepEqual([small.column, small.span], [large.column, large.span])
  assert.deepEqual([small.column, small.span], [3, 1])
})

test('a band’s rectangle spans its Day’s columns', () => {
  let doc = camp(2, ['1B', '2B', '3B'])
  let id: string
  ;[doc, id] = band(doc, 1, '12:00', '13:00')
  const rect = boxRect(boxOf(doc, id), 1.2)
  assert.deepEqual([rect.column, rect.span], [3, 3])
})

test('two activities at the same hour each take their half of the column', () => {
  let doc = camp(1, ['1B'])
  let first: string, second: string
  ;[doc, first] = onTrack(doc, 0, 0, '09:00', '10:00')
  ;[doc, second] = onTrack(doc, 0, 0, '09:30', '10:30')
  assert.deepEqual(
    [boxRect(boxOf(doc, first), 1.2), boxRect(boxOf(doc, second), 1.2)].map((r) => [r.lane, r.lanes]),
    [[0, 2], [1, 2]],
  )
})

test('a band whose name moved shifts its text by a fraction of its own width', () => {
  let doc = camp(1, ['1B', '2B', '3B'])
  let lunch: string
  ;[doc, lunch] = band(doc, 0, '12:00', '13:00')
  assert.equal(boxRect(boxOf(doc, lunch), 1.2).labelShift, 0, 'nothing on it: the text starts at the left')
  // a test on 1B during lunch pushes the band's name one column right —
  // one of the three the band is wide
  ;[doc] = onTrack(doc, 0, 0, '12:00', '12:30')
  assert.equal(boxRect(boxOf(doc, lunch), 1.2).labelShift, 1 / 3)
})
