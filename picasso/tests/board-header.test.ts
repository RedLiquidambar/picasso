// Black-box tests for the Board's header band (spec:
// .scratch/picasso-board-render/, ticket 05): its rows, its cells and the
// columns each cell spans — as plain data.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import type { DateNames } from '../src/board/layout.ts'
import type { HeaderCell } from '../src/board/header.ts'
import {
  addHeaderField, addResponsible, addTeam, createPlanning, hideTrack, setDateFormat, setDayFieldValue,
  setTrackFieldValue,
} from '../src/model.ts'
import type { DateFormat, PlanningDoc } from '../src/model.ts'
import { SHOW, camp, last } from './board-fixtures.ts'

const rowsOf = (doc: PlanningDoc) => layoutBoard(doc, SHOW).headerRows
/** The cells' place and words, without what they say about editing (cell.test.ts). */
const placed = (cells: HeaderCell[] | undefined) => cells?.map(({ edit: _edit, ...rest }) => rest)
const texts = (doc: PlanningDoc, kind: string) => rowsOf(doc).find((r) => r.kind === kind)?.cells.map((c) => c.text)

test('the first row dates each Day, spanning its Day’s columns', () => {
  const doc = camp(2, ['1B', '2B', '3B'], '2026-07-08')
  const hidden = hideTrack(doc, doc.days[1].id, doc.tracks[0].id)
  const [dates] = rowsOf(hidden)
  assert.equal(dates.kind, 'date')
  assert.deepEqual(dates.cells, [
    { firstColumn: 0, span: 3, text: 'Wednesday 08 July' },
    { firstColumn: 3, span: 2, text: 'Thursday 09 July' },
  ])
})

test('each date format renders as the document declares', () => {
  const doc = camp(2, [''], '2026-12-31')
  const as = (format: DateFormat) => texts(setDateFormat(doc, format), 'date')
  assert.deepEqual(as('dd/mm/yyyy'), ['31/12/2026', '01/01/2027'])
  assert.deepEqual(as('Monday dd mmmm'), ['Thursday 31 December', 'Friday 01 January'])
  assert.deepEqual(as('Monday'), ['Thursday', 'Friday'])
  assert.deepEqual(as('day N'), ['Day 1', 'Day 2'])
})

test('an undated planning shows the Day’s number, or weekdays from a Monday', () => {
  const doc = camp(3, [''])
  assert.deepEqual(texts(doc, 'date'), ['Day 1', 'Day 2', 'Day 3'])
  // "assumes the start of the week and hides the day and month numbers"
  assert.deepEqual(texts(setDateFormat(doc, 'Monday dd mmmm'), 'date'), ['Monday', 'Tuesday', 'Wednesday'])
  assert.deepEqual(texts(setDateFormat(doc, 'Monday'), 'date'), ['Monday', 'Tuesday', 'Wednesday'])
  assert.deepEqual(texts(setDateFormat(doc, 'dd/mm/yyyy'), 'date'), ['Day 1', 'Day 2', 'Day 3'])
})

test('the names come from the reader’s surface, the format from the document', () => {
  const FR: DateNames = {
    weekdays: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    day: (n) => `Jour ${n}`,
  }
  const doc = camp(1, [''], '2026-07-08')
  const [dates] = layoutBoard(doc, { mode: 'show', names: FR }).headerRows
  assert.equal(dates.cells[0].text, 'mercredi 08 juillet')
  const [numbered] = layoutBoard(camp(1, ['']), { mode: 'show', names: FR }).headerRows
  assert.equal(numbered.cells[0].text, 'Jour 1')
})

test('the timeline-name row is omitted for a single Track, named or not', () => {
  assert.equal(texts(camp(2, ['']), 'track'), undefined)
  // one Track has nothing to be told apart from; its name lives in the Tracks dialog
  assert.equal(texts(camp(1, ['Pionniers']), 'track'), undefined)
  // two Tracks, even unnamed, need telling apart
  assert.deepEqual(texts(camp(1, ['', '']), 'track'), ['', ''])
  assert.deepEqual(texts(camp(2, ['1B', '2B']), 'track'), ['1B', '2B', '1B', '2B'])
})

test('a Day hiding all but one Track still names it', () => {
  let doc = camp(1, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[2].id)
  assert.deepEqual(texts(doc, 'track'), ['2B'])
})

test('each Day field is its own row, on every Day, its value spanning the Day', () => {
  let doc = camp(3, ['1B', '2B'])
  doc = addHeaderField(doc, 'day', { name: 'Shabbat', type: 'text' })
  const shabbat = last(doc.dayFields).id
  doc = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  doc = setDayFieldValue(doc, shabbat, doc.days[1].id, 'Matin : ElJ')

  const rows = rowsOf(doc).filter((r) => r.kind === 'field')
  assert.deepEqual(rows.map((r) => r.label), ['Shabbat', 'Remarque'])
  // one Day fills it; the row is there for all three, empty where unset
  assert.deepEqual(placed(rows[0].cells), [
    { firstColumn: 0, span: 2, text: '' },
    { firstColumn: 2, span: 2, text: 'Matin : ElJ' },
    { firstColumn: 4, span: 2, text: '' },
  ])
  assert.deepEqual(rows[1].cells.map((c) => c.text), ['', '', ''])
})

test('a Track field’s value sits in its own column only', () => {
  let doc = camp(2, ['1B', '2B'])
  doc = addHeaderField(doc, 'track', { name: 'Chef de jour', type: 'text' })
  doc = setTrackFieldValue(doc, last(doc.trackFields).id, doc.days[1].id, doc.tracks[0].id, 'HuR')
  const row = rowsOf(doc).find((r) => r.kind === 'field')
  assert.deepEqual(placed(row?.cells), [
    { firstColumn: 0, span: 1, text: '' },
    { firstColumn: 1, span: 1, text: '' },
    { firstColumn: 2, span: 1, text: 'HuR' },
    { firstColumn: 3, span: 1, text: '' },
  ])
})

test('rows come in band order: dates, timelines, Day fields, then Track fields', () => {
  let doc = camp(1, ['1B', '2B'])
  doc = addHeaderField(doc, 'track', { name: 'Par patrouille', type: 'text' })
  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'text' })
  assert.deepEqual(rowsOf(doc).map((r) => [r.kind, r.label]),
    [['date', ''], ['track', ''], ['field', 'Chef de jour'], ['field', 'Par patrouille']])
})

test('a field holding a Responsible shows the abbreviation; one holding a Team, its name', () => {
  let doc = camp(1, [''])
  doc = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie Borel' })
  const jos = last(doc.responsibles).id
  doc = addTeam(doc, { name: 'Lynx' })
  const lynx = last(doc.teams).id
  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'responsible' })
  doc = setDayFieldValue(doc, last(doc.dayFields).id, doc.days[0].id, jos)
  doc = addHeaderField(doc, 'day', { name: 'Vaisselle', type: 'team' })
  doc = setDayFieldValue(doc, last(doc.dayFields).id, doc.days[0].id, lynx)
  assert.deepEqual(rowsOf(doc).filter((r) => r.kind === 'field').map((r) => r.cells[0].text), ['LuB', 'Lynx'])
})

test('a dangling reference in a field leaves the band drawn, with an empty cell', () => {
  let doc = camp(1, [''])
  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'responsible' })
  doc = { ...doc, dayFields: doc.dayFields.map((f) => ({ ...f, content: { [doc.days[0].id]: 'gone' } })) }
  assert.deepEqual(rowsOf(doc).find((r) => r.kind === 'field')?.cells.map((c) => c.text), [''])
})

test('a Day showing no Track has no cells, in any row', () => {
  let doc = camp(2, ['1B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  doc = addHeaderField(doc, 'day', { name: 'Note', type: 'text' })
  for (const row of rowsOf(doc)) assert.deepEqual(row.cells.map((c) => c.firstColumn), [0], row.kind)
})

test('a planning with no Days still has its rows, with no cells', () => {
  let doc = createPlanning('Vide', { dayCount: 0 })
  doc = addHeaderField(doc, 'day', { name: 'Note', type: 'text' })
  assert.deepEqual(rowsOf(doc).map((r) => [r.kind, r.cells.length]), [['date', 0], ['field', 0]])
})
