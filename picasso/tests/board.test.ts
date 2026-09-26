// Black-box tests for the Board's layout — the geometry every surface
// (screen, phone, print) reads, as plain data in minutes and column indices
// (spec: .scratch/picasso-board-render/, ticket 01). Public API only: a
// planning in, plain data out, never markup, never pixels.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addTrack, createPlanning, hideTrack, insertDay, renameTrack, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { sampleCamp } from '../dev/sample-camp.ts'

const SHOW = { mode: 'show' } as const

/** A planning of `dayCount` Days and Tracks labelled `labels`, in order. */
function camp(dayCount: number, labels: string[]): PlanningDoc {
  let doc = createPlanning('Camp', { dayCount })
  doc = renameTrack(doc, doc.tracks[0].id, labels[0])
  for (const label of labels.slice(1)) doc = addTrack(doc, { label })
  return doc
}

/** A column as a short readable pair: the Day's position and the Track's label. */
const columnsOf = (doc: PlanningDoc) =>
  layoutBoard(doc, SHOW).columns.map((c) => `${c.dayOrdinal}:${c.trackLabel}`)

test('every Day lays out its Tracks side by side, Days in order, Tracks in the camp’s order', () => {
  const doc = camp(3, ['1B', '2B', '3B'])
  assert.deepEqual(columnsOf(doc), ['1:1B', '1:2B', '1:3B', '2:1B', '2:2B', '2:3B', '3:1B', '3:2B', '3:3B'])

  const layout = layoutBoard(doc, SHOW)
  // indices are positions, and each column names the ids it stands for
  assert.deepEqual(layout.columns.map((c) => c.index), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(layout.columns[4].dayId, doc.days[1].id)
  assert.equal(layout.columns[4].trackId, doc.tracks[1].id)
})

test('each Day is one group: where its columns start and how many it has', () => {
  const doc = camp(3, ['1B', '2B', '3B'])
  const { days } = layoutBoard(doc, SHOW)
  assert.deepEqual(days.map(({ dayId, ordinal, firstColumn, columnCount }) => ({ dayId, ordinal, firstColumn, columnCount })), [
    { dayId: doc.days[0].id, ordinal: 1, firstColumn: 0, columnCount: 3 },
    { dayId: doc.days[1].id, ordinal: 2, firstColumn: 3, columnCount: 3 },
    { dayId: doc.days[2].id, ordinal: 3, firstColumn: 6, columnCount: 3 },
  ])
})

test('a Day that hides a Track is narrower, and the Days after it move left', () => {
  let doc = camp(3, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[1].id, doc.tracks[1].id)
  assert.deepEqual(columnsOf(doc), ['1:1B', '1:2B', '1:3B', '2:1B', '2:3B', '3:1B', '3:2B', '3:3B'])
  assert.deepEqual(layoutBoard(doc, SHOW).days.map((d) => [d.firstColumn, d.columnCount]), [[0, 3], [3, 2], [5, 3]])
})

test('each column says whether it opens its Day, where the Day’s edge is drawn', () => {
  let doc = camp(3, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[1].id, doc.tracks[0].id)
  assert.deepEqual(layoutBoard(doc, SHOW).columns.map((c) => c.dayStart),
    [true, false, false, true, false, true, false, false])
})

test('a Day that hides all but one Track keeps that one, whichever it is', () => {
  let doc = camp(2, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[2].id)
  assert.deepEqual(columnsOf(doc), ['1:2B', '2:1B', '2:2B', '2:3B'])
})

test('a Day hiding every Track is still a Day of the board, with no columns', () => {
  let doc = camp(3, ['1B'])
  doc = hideTrack(doc, doc.days[1].id, doc.tracks[0].id)
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.days.map((d) => [d.ordinal, d.firstColumn, d.columnCount]), [[1, 0, 1], [2, 1, 0], [3, 1, 1]])
  assert.deepEqual(columnsOf(doc), ['1:1B', '3:1B'])
})

test('a Track added to the camp appears in every Day', () => {
  let doc = camp(2, ['2B', '3B'])
  doc = addTrack(doc, { label: '1B' })
  assert.deepEqual(columnsOf(doc), ['1:2B', '1:3B', '1:1B', '2:2B', '2:3B', '2:1B'])
})

test('a Day inserted between two others takes its place in the columns', () => {
  let doc = camp(2, ['1B'])
  doc = insertDay(doc, 1)
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.days.map((d) => d.dayId), doc.days.map((d) => d.id))
  assert.deepEqual(layout.days.map((d) => d.ordinal), [1, 2, 3])
})

test('the time axis spans the declared bounds, one gridline per step, hours labelled', () => {
  const doc = camp(1, [''])
  // the default axis: 07:00–23:00 every 15 minutes
  const layout = layoutBoard(doc, SHOW)
  assert.equal(layout.startTime, '07:00')
  assert.equal(layout.endTime, '23:00')
  assert.equal(layout.spanMinutes, 16 * 60)
  assert.equal(layout.gridlines.length, 16 * 4)
  assert.deepEqual(layout.gridlines.slice(0, 5), [
    { offset: 0, time: '07:00', hour: true },
    { offset: 15, time: '07:15', hour: false },
    { offset: 30, time: '07:30', hour: false },
    { offset: 45, time: '07:45', hour: false },
    { offset: 60, time: '08:00', hour: true },
  ])
  assert.deepEqual(layout.gridlines.at(-1), { offset: 945, time: '22:45', hour: false })
  assert.equal(layout.gridlines.filter((g) => g.hour).length, 16)
})

test('a non-default step and non-default bounds set the gridlines', () => {
  const doc: PlanningDoc = { ...camp(1, ['']), grid: { startTime: '06:30', endTime: '24:00', slotMinutes: 30 } }
  const layout = layoutBoard(doc, SHOW)
  assert.equal(layout.spanMinutes, 17 * 60 + 30)
  assert.equal(layout.gridlines.length, 35)
  assert.deepEqual(layout.gridlines.slice(0, 3), [
    { offset: 0, time: '06:30', hour: false },
    { offset: 30, time: '07:00', hour: true },
    { offset: 60, time: '07:30', hour: false },
  ])
  assert.deepEqual(layout.gridlines.at(-1), { offset: 1020, time: '23:30', hour: false })
})

test('a step that does not divide the hour labels only the lines that land on one', () => {
  const doc: PlanningDoc = { ...camp(1, ['']), grid: { startTime: '08:00', endTime: '10:00', slotMinutes: 40 } }
  assert.deepEqual(layoutBoard(doc, SHOW).gridlines, [
    { offset: 0, time: '08:00', hour: true },
    { offset: 40, time: '08:40', hour: false },
    { offset: 80, time: '09:20', hour: false },
  ])
})

test('a hand-edited axis the model lets through never hangs or inverts the board', () => {
  // validatePlanning checks slotMinutes is a number, not that it is a
  // usable one — and nothing checks the bounds' order
  const base = camp(1, [''])
  for (const slotMinutes of [0, -15, Number.NaN]) {
    const doc: PlanningDoc = { ...base, grid: { startTime: '07:00', endTime: '09:00', slotMinutes } }
    assert.deepEqual(layoutBoard(doc, SHOW).gridlines.map((g) => g.time), ['07:00', '08:00'],
      `slotMinutes ${slotMinutes} should fall back to hour lines`)
  }
  const inverted: PlanningDoc = { ...base, grid: { startTime: '12:00', endTime: '08:00', slotMinutes: 15 } }
  assert.equal(layoutBoard(inverted, SHOW).spanMinutes, 0)
  assert.deepEqual(layoutBoard(inverted, SHOW).gridlines, [])
})

test('a planning with no Days lays out an empty board that is still well-formed', () => {
  const layout = layoutBoard(createPlanning('Vide', { dayCount: 0 }), SHOW)
  assert.deepEqual(layout.days, [])
  assert.deepEqual(layout.columns, [])
  // the axis is the planning's, Days or not
  assert.equal(layout.gridlines.length, 64)
})

test('the layout reads the document without changing it', () => {
  const doc = camp(2, ['1B', '2B'])
  const before = structuredClone(doc)
  layoutBoard(doc, SHOW)
  assert.deepEqual(doc, before)
})

test('the development camp is a valid planning the size of a real one', () => {
  const doc = sampleCamp()
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
  assert.equal(doc.days.length, 12)
  assert.equal(doc.tracks.length, 3)
  assert.ok(doc.activities.length >= 200, `only ${doc.activities.length} activities`)
  // it exercises the narrower Day: the first days show fewer tracks
  const widths = layoutBoard(doc, SHOW).days.map((d) => d.columnCount)
  assert.ok(widths.includes(2) && widths.includes(3), `day widths ${widths.join(',')}`)
})
