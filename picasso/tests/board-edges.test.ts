// Black-box tests for the Board's edge states (spec:
// .scratch/picasso-board-render/, ticket 07): the cases where a board
// would otherwise lie by omission, and the structural extremes.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addCategory, hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, boxOf, camp, place } from './board-fixtures.ts'

/** A one-Day, one-Track planning on a 07:00–23:00 axis. */
const oneDay = () => camp(1, [''])

const onTrack = (doc: PlanningDoc, start: string, end: string, label = 'x') =>
  place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end, label })

test('an activity inside the bounds is not out of bounds, even touching both edges', () => {
  let doc = oneDay()
  ;[doc] = onTrack(doc, '07:00', '23:00')
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds, [])
})

test('an activity starting before the first hour is reported, and drawn from the top', () => {
  let doc = camp(2, [''])
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[0].id, start: '06:30', end: '07:15', label: 'Réveil bivouac' })
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds, [
    { activityId: id, dayOrdinal: 2, trackLabel: '', number: null, label: 'Réveil bivouac', start: '06:30', end: '07:15' },
  ])
  // what IS on the board is still drawn, clamped to the grid
  assert.deepEqual([boxOf(doc, id).offset, boxOf(doc, id).height], [0, 15])
})

test('an activity ending after the last hour is reported, and drawn to the bottom', () => {
  let doc = oneDay()
  let id: string
  ;[doc, id] = onTrack(doc, '22:30', '24:00', 'Jeu de nuit')
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.outOfBounds.map((o) => o.label), ['Jeu de nuit'])
  assert.deepEqual([boxOf(doc, id).offset, boxOf(doc, id).height], [930, 30])
  assert.equal(boxOf(doc, id).offset + boxOf(doc, id).height, layout.spanMinutes)
})

test('an activity wholly outside the bounds is reported and has no box', () => {
  let doc = oneDay()
  let id: string
  ;[doc, id] = onTrack(doc, '05:00', '06:00', 'Lever du soleil')
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.outOfBounds.map((o) => o.activityId), [id])
  assert.deepEqual(layout.boxes, [])
})

test('the report names a numbered activity by its number too, in the order the picasso reads', () => {
  let doc = camp(2, [''])
  doc = addCategory(doc, { id: 'ac', name: 'AC', color: '#86a8e7', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'day' } })
  ;[doc] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[0].id, start: '23:00', end: '24:00', label: 'tard' })
  ;[doc] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[0].id, start: '06:00', end: '07:30', label: 'tôt', categoryId: 'ac' })
  ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '06:00', end: '06:30', label: 'veille' })
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds.map((o) => [o.dayOrdinal, o.number, o.label]),
    [[1, null, 'veille'], [2, 'AC 2.1', 'tôt'], [2, null, 'tard']])
})

test('a common activity out of bounds is reported too', () => {
  let doc = oneDay()
  ;[doc] = place(doc, { dayId: doc.days[0].id, start: '06:30', end: '07:00', label: 'Réveil chefs' })
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds.map((o) => [o.trackLabel, o.label]), [[null, 'Réveil chefs']])
})

test('the report names the timeline, so two same-named activities on one Day are told apart', () => {
  let doc = camp(1, ['1B', '2B'])
  for (const track of doc.tracks) {
    ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: track.id, start: '06:30', end: '07:30', label: 'Réveil' })
  }
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds.map((o) => o.trackLabel), ['1B', '2B'])
})

test('an activity on a hidden Track is not reported: it isn’t drawn anywhere', () => {
  let doc = camp(1, ['1B', '2B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  ;[doc] = onTrack(doc, '05:00', '06:00')
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds, [])
})

test('an activity running to midnight reaches the bottom of a grid ending at midnight exactly', () => {
  let doc: PlanningDoc = { ...oneDay(), grid: { startTime: '07:00', endTime: '24:00', slotMinutes: 15 } }
  let id: string
  ;[doc, id] = onTrack(doc, '22:30', '24:00')
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.outOfBounds, [])
  assert.equal(boxOf(doc, id).offset + boxOf(doc, id).height, layout.spanMinutes)
})

test('an activity one step long is one step tall', () => {
  let doc = oneDay()
  let id: string
  ;[doc, id] = onTrack(doc, '07:45', '08:00')
  assert.equal(boxOf(doc, id).height, doc.grid.slotMinutes)
})

test('one Day and one unnamed timeline: one column, no timeline-name row', () => {
  const layout = layoutBoard(oneDay(), SHOW)
  assert.equal(layout.columns.length, 1)
  assert.deepEqual(layout.headerRows.map((r) => r.kind), ['date'])
})
