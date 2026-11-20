// The annexe sheet (print slice, ticket 06): one extra sheet laid out by hand,
// positions in whole millimetres snapped to 5, exclusive with the grid sheets,
// and the one accepted risk — a paper change removes what it orphans — held to
// one undo entry by a test, not a comment.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { planSheets } from '../src/board/print.ts'
import {
  ANNEXE_GRID_MM, DEFAULT_PAPER, DEFAULT_PRINT, addAnnexe, annexeBounds, createPlanning, landOnAnnexe, placeOnAnnexe,
  placeOnPaper, removeAnnexe, removeFromPaper, resolveView, setBlockView, setPaper, setPaperKeepingAnnexe, setPrint,
  snapMm, unusedBlocs, validatePlanning,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { camp } from './board-fixtures.ts'

const doc = () => createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
const withAnnexe = () => addAnnexe(doc())
const at = (d: PlanningDoc, block: 'legend' | 'responsibles' | 'metadata' | 'notes' | 'teams') => resolveView(d).print.annexe?.blocs[block]

test('there is one annexe sheet at most, added from nothing and added once', () => {
  const base = doc()
  assert.equal(resolveView(base).print.annexe, null)
  const added = addAnnexe(base)
  assert.deepEqual(resolveView(added).print.annexe, { blocs: {} })
  assert.equal(addAnnexe(added), added, 'a second one is the first')
  assert.deepEqual(validatePlanning(JSON.parse(JSON.stringify(added))).problems, [])
})

test('positions snap to the 5 mm grid, whole numbers every one', () => {
  assert.equal(ANNEXE_GRID_MM, 5)
  assert.deepEqual([snapMm(0), snapMm(2.4), snapMm(2.6), snapMm(47), snapMm(48)], [0, 0, 5, 45, 50])
  const bounds = annexeBounds(DEFAULT_PAPER)
  assert.deepEqual(landOnAnnexe(33.3, 71.9, bounds), { kind: 'land', x: 35, y: 70 })
  const placed = placeOnAnnexe(withAnnexe(), 'legend', 33.3, 71.9)
  assert.deepEqual(at(placed, 'legend'), { x: 35, y: 70 })
  for (const v of Object.values(at(placed, 'legend')!)) assert.ok(Number.isInteger(v) && v % 5 === 0)
})

test('the room is the paper less its margins, from the margin', () => {
  assert.deepEqual(annexeBounds(DEFAULT_PAPER), { width: 277, height: 190 })
  assert.deepEqual(annexeBounds({ ...DEFAULT_PAPER, margins: { top: 20, right: 5, bottom: 20, left: 5 } }), { width: 287, height: 170 })
})

test('a bloc whose top-left is off the sheet is removed; one that is merely too big is kept', () => {
  const bounds = annexeBounds(DEFAULT_PAPER)
  assert.deepEqual(landOnAnnexe(-10, 20, bounds), { kind: 'removed' })
  assert.deepEqual(landOnAnnexe(20, -10, bounds), { kind: 'removed' })
  assert.deepEqual(landOnAnnexe(300, 20, bounds), { kind: 'removed' })
  assert.deepEqual(landOnAnnexe(20, 195, bounds), { kind: 'removed' })
  // right at the edge it is on the sheet; the sheet clips what runs over
  assert.deepEqual(landOnAnnexe(275, 185, bounds), { kind: 'land', x: 275, y: 185 })
  assert.deepEqual(landOnAnnexe(-1, 0, bounds), { kind: 'land', x: 0, y: 0 }, '-1 mm snaps to 0 and is on the sheet')
})

test('letting a bloc go off the sheet puts it in the tray, and that is the one action of « retirer du papier »', () => {
  const placed = placeOnAnnexe(withAnnexe(), 'legend', 20, 20)
  const off = placeOnAnnexe(placed, 'legend', -50, 20)
  assert.equal(at(off, 'legend'), undefined)
  assert.ok(unusedBlocs(off).includes('legend'))
  const menu = removeFromPaper(placed, 'legend')
  assert.deepEqual(menu, off)
})

test('a bloc that did not print starts to when it is put on the annexe, and one that did keeps its setting', () => {
  const fromTray = placeOnAnnexe(withAnnexe(), 'notes', 10, 10)
  assert.ok(!unusedBlocs(fromTray).includes('notes'))
  assert.equal(resolveView(fromTray).blocks.notes.printOn, 'first-page')
  const printed = setBlockView(withAnnexe(), 'legend', { printOn: 'every-page' })
  assert.equal(resolveView(placeOnAnnexe(printed, 'legend', 10, 10)).blocks.legend.printOn, 'every-page')
})

test('without an annexe sheet, nothing can be put on it', () => {
  const base = doc()
  assert.equal(placeOnAnnexe(base, 'legend', 10, 10), base)
})

test('a bloc is on the annexe or on the grid, never both: putting it on a panel takes it off the annexe', () => {
  const onAnnexe = placeOnAnnexe(withAnnexe(), 'legend', 10, 10)
  const onGrid = placeOnPaper(onAnnexe, 'legend', 'left')
  assert.equal(at(onGrid, 'legend'), undefined)
  assert.equal(resolveView(onGrid).blocks.legend.paperPlace, 'left')
})

test('taking the annexe away sends its blocs back to the grid as they were set to print, losing none', () => {
  let d = setBlockView(withAnnexe(), 'legend', { printOn: 'every-page' })
  d = placeOnAnnexe(placeOnAnnexe(d, 'legend', 10, 10), 'notes', 50, 50)
  const gone = removeAnnexe(d)
  assert.equal(resolveView(gone).print.annexe, null)
  assert.equal(resolveView(gone).blocks.legend.printOn, 'every-page')
  assert.ok(!unusedBlocs(gone).includes('legend') && !unusedBlocs(gone).includes('notes'))
  assert.equal(removeAnnexe(doc()).view, undefined)
})

test('a drop a hair from the sheet\'s end is still on it', () => {
  const bounds = annexeBounds(DEFAULT_PAPER)
  assert.deepEqual(landOnAnnexe(bounds.width - 2, 10, bounds), { kind: 'land', x: 275, y: 10 })
  assert.deepEqual(landOnAnnexe(10, bounds.height - 1, bounds), { kind: 'land', x: 10, y: 185 })
  assert.deepEqual(landOnAnnexe(bounds.width, 10, bounds), { kind: 'removed' })
})

// ── the sheets and the layout ──

test('the annexe prints after every grid sheet, last in the one numbering', () => {
  const base = camp(14, ['A'], '2026-07-06')
  const without = planSheets(layoutBoard(base, { mode: 'show', surface: 'paper' }), DEFAULT_PAPER, 0.6, { ...DEFAULT_PRINT, fitHours: false, fitDays: false })
  const withIt = planSheets(layoutBoard(addAnnexe(base), { mode: 'show', surface: 'paper' }), DEFAULT_PAPER, 0.6, { ...DEFAULT_PRINT, fitHours: false, fitDays: false, annexe: { blocs: {} } })
  assert.equal(withIt.sheets.length, without.sheets.length + 1)
  const last = withIt.sheets[withIt.sheets.length - 1]
  assert.equal(last.annexe, true)
  assert.equal(last.index, withIt.sheets.length - 1)
  assert.ok(withIt.sheets.slice(0, -1).every((s) => !s.annexe))
  assert.deepEqual(withIt.sheets.map((s) => s.index), withIt.sheets.map((_, i) => i))
})

test('a bloc on the annexe is not on the grid sheets, and is in the layout\'s annexe with its place', () => {
  let d = camp(1, ['A'], '2026-07-06')
  d = setBlockView(d, 'notes', { printOn: 'every-page' })
  d = { ...d, notes: 'Bring boots' }
  d = placeOnAnnexe(addAnnexe(d), 'notes', 30, 40)
  const layout = layoutBoard(d, { mode: 'show', surface: 'paper' })
  assert.ok(!layout.blocks.some((b) => b.kind === 'notes'))
  assert.deepEqual(layout.annexe?.map((a) => [a.block.kind, a.x, a.y]), [['notes', 30, 40]])
})

test('the note is printable on the annexe, and an empty bloc is dropped from it as from the grid', () => {
  let d = setBlockView(camp(1, ['A'], '2026-07-06'), 'notes', { printOn: 'none' })
  d = placeOnAnnexe(addAnnexe({ ...d, notes: 'Briefing at nine' }), 'notes', 10, 10)
  assert.equal(layoutBoard(d, { mode: 'show', surface: 'paper' }).annexe?.length, 1)
  const empty = placeOnAnnexe(addAnnexe(camp(1, ['A'], '2026-07-06')), 'legend', 10, 10)
  assert.equal(layoutBoard(empty, { mode: 'show', surface: 'paper' }).annexe?.length, 0, 'a legend with nothing to say is not printed')
})

test('without an annexe the layout has none, whatever the surface', () => {
  assert.equal(layoutBoard(doc(), { mode: 'show', surface: 'paper' }).annexe ?? null, null)
  assert.equal(layoutBoard(withAnnexe(), { mode: 'show' }).annexe ?? null, null, 'the screen has no annexe')
})

// ── the one accepted risk ──

const arranged = () => {
  let d = setPaper(withAnnexe(), { size: 'A3' })
  d = setBlockView(d, 'legend', { printOn: 'every-page' })
  d = placeOnAnnexe(d, 'legend', 20, 20)
  d = placeOnAnnexe(d, 'responsibles', 380, 100)
  d = placeOnAnnexe(d, 'notes', 100, 270)
  return d
}

test('a smaller paper removes the blocs it orphans, and keeps the others', () => {
  const small = setPaperKeepingAnnexe(arranged(), { size: 'A4' })
  assert.deepEqual(at(small, 'legend'), { x: 20, y: 20 })
  assert.equal(at(small, 'responsibles'), undefined, 'x = 380 is off an A4 landscape sheet')
  assert.equal(at(small, 'notes'), undefined, 'y = 270 is off it too')
  assert.ok(unusedBlocs(small).includes('responsibles') && unusedBlocs(small).includes('notes'))
})

test('landscape to portrait and bigger margins remove what no longer fits, and a larger paper removes nothing', () => {
  const d = arranged()
  assert.equal(at(setPaperKeepingAnnexe(d, { orientation: 'portrait' }), 'responsibles'), undefined)
  assert.equal(at(setPaperKeepingAnnexe(d, { margins: { left: 60 } }), 'legend') !== undefined, true)
  const grown = setPaperKeepingAnnexe(d, { size: 'A2' })
  assert.deepEqual(resolveView(grown).print.annexe, resolveView(d).print.annexe)
})

test('A PAPER CHANGE AND THE REMOVALS IT CAUSES ARE ONE UNDO ENTRY: one press gives back the paper and the whole arrangement', () => {
  const store = createStore(arranged(), 'edit')
  const before = store.doc
  assert.equal(store.setPaper({ size: 'A4' }), true)
  assert.equal(resolveView(store.doc).paper.size, 'A4')
  assert.equal(at(store.doc, 'responsibles'), undefined)
  assert.equal(at(store.doc, 'notes'), undefined)
  assert.equal(store.undo(), true, 'ONE undo…')
  assert.deepEqual(store.doc, before, '…and the paper, the positions and the printing of every bloc are back')
  assert.equal(store.undo(), false, 'and it was a single step: there is nothing left to undo')
})

test('the store adds the annexe, places a bloc, and removes it, each its own entry, and does nothing in Lecture', () => {
  const store = createStore(doc(), 'edit')
  assert.equal(store.addAnnexe(), true)
  assert.equal(store.addAnnexe(), false, 'only one')
  assert.equal(store.placeBlocOnAnnexe('legend', 20, 20), true)
  assert.deepEqual(at(store.doc, 'legend'), { x: 20, y: 20 })
  assert.equal(store.placeBlocOnAnnexe('legend', 25, 20), true)
  assert.equal(store.undo(), true)
  assert.deepEqual(at(store.doc, 'legend'), { x: 20, y: 20 })
  assert.equal(store.removeAnnexe(), true)
  assert.equal(resolveView(store.doc).print.annexe, null)
  assert.equal(store.undo(), true)
  assert.deepEqual(at(store.doc, 'legend'), { x: 20, y: 20 })
  const reading = createStore(doc(), 'show')
  assert.equal(reading.addAnnexe(), false)
  assert.equal(reading.placeBlocOnAnnexe('legend', 20, 20), false)
})

test('a hand-edited annexe is reported, and unplaceable blocs read as absent', () => {
  const base = doc()
  const bad = { ...base, view: { print: { annexe: { blocs: { legend: { x: 2.5, y: 10 }, nonsense: { x: 1, y: 1 } } } } } }
  assert.deepEqual(validatePlanning(bad).problems.map((p) => p.path), ['view.print.annexe'])
  assert.deepEqual(resolveView(bad as never).print.annexe, { blocs: {} })
  assert.throws(() => setPrint(base, { annexe: { blocs: { legend: { x: -5, y: 0 } } } }), /annexe/)
})
