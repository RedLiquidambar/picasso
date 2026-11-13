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

import { hoursProblem } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { snapToStep, stepFrom } from '../src/board/landing.ts'
import { setStartDate } from '../src/model.ts'
import { SHOW } from './board-fixtures.ts'

test('the hours problem is what the refusal and the live count both read', () => {
  const doc = withActivity('08:00', '09:00')
  assert.equal(hoursProblem(doc, '07:00', '22:00'), null)
  assert.deepEqual(hoursProblem(doc, '09:00', '22:00'), { kind: 'outside', n: 1 })
  assert.deepEqual(hoursProblem(doc, '10:00', '10:59'), { kind: 'too-short' })
  assert.deepEqual(hoursProblem(doc, 'xx', '10:00'), { kind: 'format' })
  assert.deepEqual(hoursProblem(doc, '24:00', '24:00'), { kind: 'format' })
})

test('the store applies the hours as one entry, and refuses with the problem and no change', () => {
  const store = createStore(withActivity('08:00', '09:00'), 'edit')
  assert.deepEqual(store.setHours('09:00', '12:00'), { kind: 'outside', n: 1 })
  assert.equal(store.canUndo, false)
  assert.equal(store.setHours('06:30', '23:30'), null)
  assert.deepEqual([store.doc.grid.startTime, store.doc.grid.endTime], ['06:30', '23:30'])
  store.undo()
  assert.deepEqual([store.doc.grid.startTime, store.doc.grid.endTime], ['07:00', '23:00'])
  assert.notEqual(createStore(empty(), 'show').setHours('06:30', '23:30'), null)
})

test('a start date sets and clears as one entry each, and clearing returns the days to « Day N »', () => {
  const store = createStore(empty(), 'edit')
  assert.equal(store.setStartDate('2026-07-06'), true)
  assert.equal(store.setStartDate('2026-07-06'), false)
  assert.equal(store.setStartDate('2026-02-30'), false)
  assert.equal(store.setStartDate(null), true)
  assert.equal(store.doc.startDate, undefined)
  assert.equal(store.setStartDate(null), false)
  store.undo()
  assert.equal(store.doc.startDate, '2026-07-06')
  store.undo()
  assert.equal(store.doc.startDate, undefined)
  assert.equal(setStartDate(empty(), '2026-07-06').startDate, '2026-07-06')
})

test('hours off the row span leave a short last row at its true height, unlabelled; the hours survive a change of span', () => {
  let doc = setGridHours(empty(), '08:00', '09:30')
  for (const slot of [15, 20, 30] as const) {
    doc = setSlotMinutes(doc, slot)
    const layout = layoutBoard(doc, SHOW)
    assert.equal(layout.spanMinutes, 90)
    assert.deepEqual([doc.grid.startTime, doc.grid.endTime], ['08:00', '09:30'])
    // one line per step from the start; the last row is what is left
    const last = layout.gridlines[layout.gridlines.length - 1]
    assert.equal(last.offset, Math.ceil(90 / slot) * slot - slot)
    assert.ok(90 - last.offset <= slot)
    // only a line on the hour is labelled
    assert.ok(layout.gridlines.every((line) => line.hour === (line.time.endsWith(':00'))))
  }
  // 20 minutes: lines at 0, 20, 40, 60, 80 — the last row is 10 minutes high
  const twenty = layoutBoard(setSlotMinutes(doc, 20), SHOW)
  assert.deepEqual(twenty.gridlines.map((l) => l.offset), [0, 20, 40, 60, 80])
})

test('a grid opening off the hour keeps its lines on the clock: only the first row is shorter', () => {
  const doc = setGridHours(empty(), '06:10', '08:00')
  const lines = layoutBoard(doc, SHOW).gridlines
  // 15-minute lines at 06:10 (the edge), then 06:15, 06:30, 06:45, 07:00…
  assert.deepEqual(lines.slice(0, 6).map((l) => [l.offset, l.time, l.hour]), [
    [0, '06:10', false], [5, '06:15', false], [20, '06:30', false], [35, '06:45', false], [50, '07:00', true], [65, '07:15', false],
  ])
  // the hours are labelled where they fall, so the axis has its times
  assert.deepEqual(lines.filter((l) => l.hour).map((l) => l.time), ['07:00'])
  // the same at other steps: always the clock's multiples
  assert.deepEqual(layoutBoard(setSlotMinutes(doc, 30), SHOW).gridlines.map((l) => l.time), ['06:10', '06:30', '07:00', '07:30'])
  assert.deepEqual(layoutBoard(setSlotMinutes(doc, 20), SHOW).gridlines.slice(0, 3).map((l) => l.time), ['06:10', '06:20', '06:40'])
  // an aligned grid is what it always was
  assert.deepEqual(layoutBoard(setGridHours(empty(), '06:00', '07:00'), SHOW).gridlines.map((l) => l.time), ['06:00', '06:15', '06:30', '06:45'])
})

test('an activity snaps to the clock’s lines, not to the grid’s first minute', () => {
  const doc = setGridHours(empty(), '06:10', '12:00')
  assert.equal(snapToStep(doc, 6 * 60 + 40), 6 * 60 + 45)
  assert.equal(snapToStep(doc, 6 * 60 + 36), 6 * 60 + 30)
  assert.equal(stepFrom(doc, 7 * 60, 1), 7 * 60 + 15)
  assert.equal(stepFrom(doc, 7 * 60, -1), 6 * 60 + 45)
  // a stray minute steps onto the line
  assert.equal(stepFrom(doc, 7 * 60 + 7, 1), 7 * 60 + 15)
  assert.equal(stepFrom(doc, 7 * 60 + 7, -1), 7 * 60)
})

test('a step under a minute falls back to the hour rather than freezing the board with lines', () => {
  const doc = { ...empty(), grid: { ...empty().grid, slotMinutes: 0.01 } }
  const layout = layoutBoard(doc, SHOW)
  assert.equal(layout.slotMinutes, 60)
  assert.ok(layout.gridlines.length <= 24)
  assert.equal(snapToStep(doc, 7 * 60 + 20), 7 * 60)
})

test('a locked editor says so, instead of calling valid hours malformed', () => {
  const store = createStore(empty(), 'show')
  assert.deepEqual(store.setHours('06:30', '23:30'), { kind: 'locked' })
})
