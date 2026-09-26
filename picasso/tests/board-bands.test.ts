// Black-box tests for common activities — drawn once across their Day as a
// band (spec: .scratch/picasso-board-render/, ticket 04): the columns a
// band spans, and what draws on top of what.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addCategory, hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, boxOf, camp, place } from './board-fixtures.ts'

/** The planning with a common activity on Day `day` (0-based). */
const band = (doc: PlanningDoc, day: number, start: string, end: string, extra: { categoryId?: string } = {}) =>
  place(doc, { dayId: doc.days[day].id, start, end, label: 'Dîner', ...extra })

/** The planning with an activity on Track `track` of Day `day`. */
const onTrack = (doc: PlanningDoc, day: number, track: number, start: string, end: string, extra: { categoryId?: string } = {}) =>
  place(doc, { dayId: doc.days[day].id, trackId: doc.tracks[track].id, start, end, label: 'Test', ...extra })

test('a common activity is one band spanning exactly its Day’s columns', () => {
  let doc = camp(2, ['1B', '2B', '3B'])
  let id: string
  ;[doc, id] = band(doc, 1, '12:00', '13:00')
  const box = boxOf(doc, id)
  assert.deepEqual([box.column, box.span, box.common], [3, 3, true])
  assert.equal(layoutBoard(doc, SHOW).boxes.length, 1)
})

test('a band spans only the columns its Day shows, and never bleeds into the next Day', () => {
  let doc = camp(3, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[1].id, doc.tracks[0].id)
  let id: string
  ;[doc, id] = band(doc, 1, '12:00', '13:00')
  assert.deepEqual([boxOf(doc, id).column, boxOf(doc, id).span], [3, 2])
  const next = layoutBoard(doc, SHOW).days[2]
  assert.equal(boxOf(doc, id).column + boxOf(doc, id).span, next.firstColumn)
})

test('a band on a Day showing no timeline has no box', () => {
  let doc = camp(1, ['1B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  ;[doc] = band(doc, 0, '12:00', '13:00')
  assert.deepEqual(layoutBoard(doc, SHOW).boxes, [])
})

test('a per-track box is one column wide and not common', () => {
  let doc = camp(1, ['1B', '2B'])
  let id: string
  ;[doc, id] = onTrack(doc, 0, 1, '09:00', '10:00')
  assert.deepEqual([boxOf(doc, id).span, boxOf(doc, id).common, boxOf(doc, id).inset], [1, false, false])
})

test('a per-track activity overlapping a band draws on top of it, inset', () => {
  let doc = camp(1, ['1B', '2B', '3B'])
  let lunch: string, during: string, later: string, touching: string
  ;[doc, lunch] = band(doc, 0, '12:00', '13:00')
  ;[doc, during] = onTrack(doc, 0, 2, '12:15', '12:45')
  ;[doc, later] = onTrack(doc, 0, 1, '14:00', '15:00')
  ;[doc, touching] = onTrack(doc, 0, 0, '13:00', '14:00')
  assert.equal(boxOf(doc, during).inset, true)
  assert.equal(boxOf(doc, later).inset, false)
  assert.equal(boxOf(doc, touching).inset, false, 'touching is not overlapping')
  // drawn after the band: the order of the boxes IS the drawing order
  const order = layoutBoard(doc, SHOW).boxes.map((b) => b.activityId)
  assert.ok(order.indexOf(lunch) < order.indexOf(during), 'the band must be drawn first')
  // the band itself keeps its full width, whatever sits on it
  assert.deepEqual([boxOf(doc, lunch).lane, boxOf(doc, lunch).lanes, boxOf(doc, lunch).inset], [0, 1, false])
})

test('a band only insets what overlaps it on its own Day', () => {
  let doc = camp(2, ['1B'])
  let other: string
  ;[doc] = band(doc, 0, '12:00', '13:00')
  ;[doc, other] = onTrack(doc, 1, 0, '12:00', '13:00')
  assert.equal(boxOf(doc, other).inset, false)
})

test('two bands overlapping each other share the Day’s width, side by side', () => {
  let doc = camp(1, ['1B', '2B'])
  let a: string, b: string
  ;[doc, a] = band(doc, 0, '12:00', '13:00')
  ;[doc, b] = band(doc, 0, '12:30', '13:30')
  assert.deepEqual([boxOf(doc, a).lane, boxOf(doc, a).lanes], [0, 2])
  assert.deepEqual([boxOf(doc, b).lane, boxOf(doc, b).lanes], [1, 2])
  // bands don't take lanes from the Tracks, nor Tracks from the bands
  let solo: string
  ;[doc, solo] = onTrack(doc, 0, 0, '12:00', '13:00')
  assert.deepEqual([boxOf(doc, solo).lane, boxOf(doc, solo).lanes], [0, 1])
})

test('a band carries its colour and its number, counted on its Day’s first visible timeline', () => {
  let doc = camp(1, ['1B', '2B'])
  doc = addCategory(doc, { id: 'ac', name: 'Activité', color: '#86a8e7', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'track' } })
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  let own: string, common: string
  ;[doc, own] = onTrack(doc, 0, 1, '09:00', '10:00', { categoryId: 'ac' })
  ;[doc, common] = band(doc, 0, '14:00', '15:00', { categoryId: 'ac' })
  // counted with 2B's own, since 1B is hidden that day
  assert.equal(boxOf(doc, own).number, 'AC 1.1')
  assert.deepEqual([boxOf(doc, common).number, boxOf(doc, common).color], ['AC 1.2', '#86a8e7'])
})

test('a band past the grid’s hours is drawn clamped, and reported', () => {
  let doc = camp(1, ['1B', '2B'])
  let id: string
  ;[doc, id] = band(doc, 0, '06:30', '07:30')
  assert.deepEqual([boxOf(doc, id).offset, boxOf(doc, id).height], [0, 30])
  assert.deepEqual(layoutBoard(doc, SHOW).outOfBounds.map((o) => o.activityId), [id])
})

test('a band’s label sits over its first column nothing covers', () => {
  let doc = camp(1, ['1B', '2B', '3B'])
  let lunch: string
  ;[doc, lunch] = band(doc, 0, '12:00', '13:00')
  assert.equal(boxOf(doc, lunch).labelColumn, 0, 'nothing on it: the label starts at the left')
  // 1B has a test during lunch, which would sit over the band's own name
  ;[doc] = onTrack(doc, 0, 0, '12:00', '12:30')
  assert.equal(boxOf(doc, lunch).labelColumn, 1)
  ;[doc] = onTrack(doc, 0, 1, '12:45', '13:00')
  assert.equal(boxOf(doc, lunch).labelColumn, 2)
  // every column covered: back to the left, the least surprising place
  ;[doc] = onTrack(doc, 0, 2, '12:00', '13:00')
  assert.equal(boxOf(doc, lunch).labelColumn, 0)
})

test('a timeline box has its label where it is', () => {
  let doc = camp(1, ['1B'])
  let id: string
  ;[doc, id] = onTrack(doc, 0, 0, '09:00', '10:00')
  assert.equal(boxOf(doc, id).labelColumn, 0)
})
