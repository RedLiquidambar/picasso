// Black-box tests for the camp's hours — `setGridHours` and the count the
// hours control reads while a leader types (ruban slice, ticket 01; notes
// 313–316). Plain data in, plain data out.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { activitiesOutsideHours, addActivity, addHeaderField, createPlanning, setGridHours, setSlotMinutes, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

const empty = () => createPlanning('Camp', { dayCount: 2 })

function withActivity(start: string, end: string): PlanningDoc {
  const doc = empty()
  return addActivity(doc, { dayId: doc.days[0].id, start, end, label: 'Jeu' })
}

test('the hours are changed in place and the rest of the grid is left alone', () => {
  const doc = setSlotMinutes(empty(), 30)
  const next = setGridHours(doc, '06:30', '23:30')
  assert.deepEqual(next.grid, { startTime: '06:30', endTime: '23:30', slotMinutes: 30 })
  assert.equal(doc.grid.startTime, '07:00')
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
  // the resolution never moves the hours (notes 315)
  assert.deepEqual(setSlotMinutes(next, 20).grid.startTime, '06:30')
})

test('the span is at least an hour: 59 minutes is refused, 60 accepted', () => {
  const doc = empty()
  assert.throws(() => setGridHours(doc, '10:00', '10:59'), /less than an hour/)
  assert.equal(setGridHours(doc, '10:00', '11:00').grid.endTime, '11:00')
  assert.throws(() => setGridHours(doc, '10:00', '10:00'), /less than an hour/)
  assert.throws(() => setGridHours(doc, '12:00', '08:00'), /less than an hour/)
})

test('the span is at most a day, and a day is one calendar day', () => {
  const doc = empty()
  assert.equal(setGridHours(doc, '00:00', '24:00').grid.endTime, '24:00')
  // 24 h + 1 minute cannot be written within one day at all…
  assert.throws(() => setGridHours(doc, '00:00', '24:01'), /not an "HH:MM"/)
  assert.throws(() => setGridHours(doc, '24:00', '24:00'), /24:00/)
  // …and nothing reaches past midnight: 01:00 → 02:00 next day is not a span
  assert.throws(() => setGridHours(doc, '01:00', '02:00-next'), /not an "HH:MM"/)
  assert.throws(() => setGridHours(doc, '25:00', '26:00'), /not an "HH:MM"/)
})

test('a narrowing that would exclude an activity is refused, naming how many', () => {
  let doc = withActivity('08:00', '09:00')
  doc = addActivity(doc, { dayId: doc.days[1].id, start: '08:30', end: '10:00', label: 'Grand jeu' })
  doc = addActivity(doc, { dayId: doc.days[1].id, start: '20:00', end: '21:00', label: 'Veillée' })
  assert.throws(() => setGridHours(doc, '09:00', '22:00'), /would leave 2 activities outside/)
  assert.throws(() => setGridHours(doc, '07:00', '20:30'), /would leave 1 activity outside/)
  assert.equal(activitiesOutsideHours(doc, '09:00', '22:00'), 2)
  assert.equal(activitiesOutsideHours(doc, '07:00', '22:00'), 0)
})

test('an activity exactly on the edge is inside', () => {
  const doc = withActivity('08:00', '09:00')
  const next = setGridHours(doc, '08:00', '09:00')
  assert.deepEqual([next.grid.startTime, next.grid.endTime], ['08:00', '09:00'])
  assert.equal(activitiesOutsideHours(doc, '08:01', '09:00'), 1)
  assert.equal(activitiesOutsideHours(doc, '08:00', '08:59'), 1)
  // widening never refuses
  assert.equal(setGridHours(doc, '00:00', '24:00').grid.startTime, '00:00')
})

test('a refusal leaves the document untouched, and a copy carries the change', () => {
  const doc = withActivity('08:00', '09:00')
  const snapshot = structuredClone(doc)
  assert.throws(() => setGridHours(doc, '09:00', '12:00'))
  setGridHours(doc, '06:00', '12:00')
  assert.deepEqual(doc, snapshot)
})

test('the planning scope is one a header field can be added to', () => {
  const doc = addHeaderField(empty(), 'planning', { name: 'Lieu', type: 'text' })
  assert.equal(doc.planningFields.length, 1)
})
