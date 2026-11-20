// Black-box tests for the paper a picasso declares (print slice, ticket 01):
// size, orientation and four margins in `view.paper`, optional and additive.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_PAPER, PAPER_SIZES, createPlanning, paperMillimetres, resolveView, setPaper, validatePlanning,
} from '../src/model.ts'

const doc = () => createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })

test('a planning that says nothing about paper reads as A4 landscape with 10 mm margins', () => {
  const view = resolveView(doc())
  assert.deepEqual(view.paper, { size: 'A4', orientation: 'landscape', margins: { top: 10, right: 10, bottom: 10, left: 10 } })
  assert.deepEqual(view.paper, DEFAULT_PAPER)
})

test('sizes run from A1 to A5, and their dimensions are the ISO ones, portrait', () => {
  assert.deepEqual([...PAPER_SIZES], ['A1', 'A2', 'A3', 'A4', 'A5'])
  assert.deepEqual(paperMillimetres({ ...DEFAULT_PAPER, size: 'A1', orientation: 'portrait' }), { width: 594, height: 841 })
  assert.deepEqual(paperMillimetres({ ...DEFAULT_PAPER, size: 'A4', orientation: 'portrait' }), { width: 210, height: 297 })
})

test('landscape swaps the two dimensions', () => {
  assert.deepEqual(paperMillimetres(DEFAULT_PAPER), { width: 297, height: 210 })
})

test('setPaper writes only what is given, and survives a JSON round trip', () => {
  const next = setPaper(doc(), { size: 'A3', margins: { left: 20 } })
  assert.deepEqual(next.view?.paper, { size: 'A3', margins: { left: 20 } })
  assert.deepEqual(resolveView(next).paper, { size: 'A3', orientation: 'landscape', margins: { top: 10, right: 10, bottom: 10, left: 20 } })
  const again = JSON.parse(JSON.stringify(next))
  assert.deepEqual(resolveView(again).paper, resolveView(next).paper)
  assert.deepEqual(validatePlanning(again).problems, [])
})

test('setPaper never touches its input', () => {
  const before = doc()
  const snapshot = JSON.stringify(before)
  setPaper(before, { orientation: 'portrait' })
  assert.equal(JSON.stringify(before), snapshot)
})

test('giving the paper back to the default leaves no trace in the file', () => {
  const original = doc()
  const changed = setPaper(original, { size: 'A5', orientation: 'portrait', margins: { top: 5 } })
  assert.deepEqual(setPaper(changed, null), original)
})

test('a size or orientation outside the closed sets is refused', () => {
  assert.throws(() => setPaper(doc(), { size: 'A0' as never }), /paper size/)
  assert.throws(() => setPaper(doc(), { orientation: 'diagonal' as never }), /orientation/)
  assert.throws(() => setPaper(doc(), { margins: { top: -1 } }), /margin/)
  assert.throws(() => setPaper(doc(), { margins: { top: Number.NaN } }), /margin/)
})

test('a hand-edited paper is reported by validation and reads as its default', () => {
  const bad = { ...doc(), view: { paper: { size: 'Letter', orientation: 'tilted', margins: { top: -4, left: 'wide' } } } }
  const problems = validatePlanning(bad).problems.map((p) => p.path)
  assert.ok(problems.includes('view.paper.size'))
  assert.ok(problems.includes('view.paper.orientation'))
  assert.ok(problems.includes('view.paper.margins.top'))
  assert.ok(problems.includes('view.paper.margins.left'))
  assert.deepEqual(resolveView(bad as never).paper, DEFAULT_PAPER)
})

test('paper does not bump the format: a file from before the slice opens unchanged', () => {
  const old = doc()
  assert.ok(!('view' in old))
  assert.deepEqual(validatePlanning(old).problems, [])
})

// ── how it falls onto paper (ticket 02) ──

import { AXIS_REPEATS, BAND_REPEATS, DEFAULT_PRINT, setPrint } from '../src/model.ts'

test('the band and the axis each repeat as the leader chose, both defaulting to repeated', () => {
  assert.deepEqual([...BAND_REPEATS], ['every-row', 'first-row'])
  assert.deepEqual([...AXIS_REPEATS], ['every-sheet', 'first-sheet', 'both-edges'])
  assert.equal(resolveView(doc()).print.band, 'every-row')
  assert.equal(resolveView(doc()).print.axis, 'every-sheet')
})

test('setPrint writes only what is given, clears one field with null, and leaves no trace at the end', () => {
  const base = doc()
  const a = setPrint(base, { axis: 'both-edges' })
  assert.deepEqual(a.view?.print, { axis: 'both-edges' })
  const b = setPrint(a, { band: 'first-row' })
  assert.deepEqual(resolveView(b).print, { ...DEFAULT_PRINT, band: 'first-row', axis: 'both-edges' })
  assert.deepEqual(setPrint(setPrint(b, { band: null }), { axis: null }), base)
  assert.throws(() => setPrint(doc(), { axis: 'nowhere' as never }), /axis repeat/)
  assert.throws(() => setPrint(doc(), { band: 'sometimes' as never }), /band repeat/)
  assert.deepEqual(validatePlanning(JSON.parse(JSON.stringify(b))).problems, [])
})

test('a hand-edited print block is reported by validation and reads as the default', () => {
  const bad = { ...doc(), view: { print: { band: 'never', axis: 'left', scale: 5 } } }
  const paths = validatePlanning(bad).problems.map((p) => p.path)
  assert.deepEqual(paths.sort(), ['view.print.axis', 'view.print.band', 'view.print.scale'])
  const flags = { ...doc(), view: { print: { fitHours: 'yes', fitDays: 1 } } }
  assert.deepEqual(validatePlanning(flags).problems.map((p) => p.path).sort(), ['view.print.fitDays', 'view.print.fitHours'])
  assert.deepEqual(resolveView(bad as never).print, DEFAULT_PRINT)
})

test('the two fit flags are optional, default to hours fit and days free, and clear with null', () => {
  const base = doc()
  assert.equal(resolveView(base).print.fitHours, true)
  assert.equal(resolveView(base).print.fitDays, false)
  const both = setPrint(base, { fitHours: false, fitDays: true })
  assert.equal(resolveView(both).print.fitHours, false)
  assert.equal(resolveView(both).print.fitDays, true)
  assert.deepEqual(setPrint(setPrint(both, { fitHours: null }), { fitDays: null }), base)
  assert.throws(() => setPrint(base, { fitDays: 'yes' as never }), /fitDays/)
  assert.throws(() => setPrint(base, { scale: 5 }), /scale/)
})

// ── through the store: one undo entry per act, and inert in Lecture ──

import { createStore } from '../src/store.ts'

test('each change of paper or print settings is its own undo entry', () => {
  const store = createStore(doc(), 'edit')
  assert.equal(store.setPaper({ orientation: 'portrait' }), true)
  assert.equal(store.setPrint({ fitDays: true }), true)
  assert.equal(store.setPrint({ fitDays: true }), false, 'a change that changes nothing writes nothing')
  assert.equal(resolveView(store.doc).paper.orientation, 'portrait')
  assert.equal(store.undo(), true)
  assert.equal(resolveView(store.doc).print.fitDays, false)
  assert.equal(resolveView(store.doc).paper.orientation, 'portrait')
  assert.equal(store.undo(), true)
  assert.equal(resolveView(store.doc).paper.orientation, 'landscape')
})

test('in Lecture the paper and the print settings cannot be changed', () => {
  const store = createStore(doc(), 'show')
  assert.equal(store.setPaper({ size: 'A3' }), false)
  assert.equal(store.setPrint({ scale: 60 }), false)
  assert.equal(store.dirty, false)
})

test('a paper change that gives nothing writes no empty object', () => {
  const base = doc()
  assert.deepEqual(setPaper(base, {}), base)
  assert.deepEqual(setPaper(base, { margins: {} }), base)
})

// ── the furniture (ticket 04) ──

test('the header and the footer are both on by default, their free slots empty, and each switch clears with null', () => {
  const base = doc()
  const print = resolveView(base).print
  assert.equal(print.header, true)
  assert.equal(print.footer, true)
  assert.deepEqual(print.headerTexts, { center: '', right: '' })
  const off = setPrint(base, { header: false, footer: false })
  assert.equal(resolveView(off).print.header, false)
  assert.equal(resolveView(off).print.footer, false)
  assert.deepEqual(setPrint(setPrint(off, { header: null }), { footer: null }), base)
})

test('the header\'s free slots are kept as typed, and an empty one leaves no trace', () => {
  const base = doc()
  const typed = setPrint(base, { headerTexts: { center: 'Édition du 12 mai' } })
  assert.equal(resolveView(typed).print.headerTexts.center, 'Édition du 12 mai')
  const both = setPrint(typed, { headerTexts: { right: 'Patrouille des loups' } })
  assert.deepEqual(resolveView(both).print.headerTexts, { center: 'Édition du 12 mai', right: 'Patrouille des loups' })
  assert.deepEqual(setPrint(setPrint(both, { headerTexts: { center: '' } }), { headerTexts: { right: '' } }), base)
  assert.deepEqual(setPrint(both, { headerTexts: null }), base)
  assert.deepEqual(validatePlanning(JSON.parse(JSON.stringify(both))).problems, [])
  assert.deepEqual(validatePlanning({ ...base, view: { print: { header: 'yes', headerTexts: { center: 4 } } } }).problems.map((p) => p.path).sort(),
    ['view.print.header', 'view.print.headerTexts.center'])
})

test('where a bloc prints is one undo entry, and inert in Lecture', () => {
  const store = createStore(doc(), 'edit')
  assert.equal(store.setBlockPrint('legend', 'none'), true)
  assert.equal(resolveView(store.doc).blocks.legend.printOn, 'none')
  assert.equal(store.setBlockPrint('legend', 'none'), false)
  assert.equal(store.undo(), true)
  assert.equal(resolveView(store.doc).blocks.legend.printOn, 'every-page')
  assert.equal(createStore(doc(), 'show').setBlockPrint('legend', 'none'), false)
})

// ── the blocs on paper (ticket 05) ──

import { placeOnPaper, setBlockView, unusedBlocs } from '../src/model.ts'

test('the unused area lists exactly the blocs that do not print, whatever the screen shows', () => {
  const base = doc()
  assert.deepEqual(unusedBlocs(base), ['notes', 'teams'])
  const hidden = setBlockView(base, 'legend', { show: false })
  assert.deepEqual(unusedBlocs(hidden), ['notes', 'teams'], 'hidden on screen but printed: not unused')
  const shown = setBlockView(base, 'notes', { show: true })
  assert.deepEqual(unusedBlocs(shown), ['notes', 'teams'], 'shown on screen but not printed: still unused')
  assert.deepEqual(unusedBlocs(setBlockView(base, 'legend', { printOn: 'none' })), ['legend', 'notes', 'teams'])
})

test('putting a bloc on paper gives it that panel, on the first sheet only if it did not print', () => {
  const placed = placeOnPaper(doc(), 'notes', 'left')
  const notes = resolveView(placed).blocks.notes
  assert.equal(notes.paperPlace, 'left')
  assert.equal(notes.printOn, 'first-page')
  assert.equal(notes.place, 'right', 'its place on screen is untouched')
  const moved = placeOnPaper(doc(), 'legend', 'top')
  assert.equal(resolveView(moved).blocks.legend.printOn, 'every-page', 'one that already prints keeps its sheets')
  assert.equal(resolveView(moved).blocks.legend.paperPlace, 'top')
  assert.deepEqual(unusedBlocs(placed), ['teams'])
})

test('removing from the paper and dragging to the tray are the one store action, undone in one step', () => {
  const store = createStore(doc(), 'edit')
  assert.equal(store.setBlockPrint('legend', 'none'), true)
  assert.ok(unusedBlocs(store.doc).includes('legend'))
  assert.equal(store.placeBlocOnPaper('legend', 'right'), true)
  assert.equal(resolveView(store.doc).blocks.legend.printOn, 'first-page')
  assert.equal(resolveView(store.doc).blocks.legend.paperPlace, 'right')
  assert.equal(store.undo(), true)
  assert.ok(unusedBlocs(store.doc).includes('legend'))
  assert.equal(createStore(doc(), 'show').placeBlocOnPaper('legend', 'right'), false)
})

test('a paper place outside the four is refused, and a hand-edited one is reported', () => {
  assert.throws(() => setBlockView(doc(), 'legend', { paperPlace: 'middle' as never }), /paper place/)
  const bad = { ...doc(), view: { blocks: { legend: { paperPlace: 'middle' } } } }
  assert.deepEqual(validatePlanning(bad).problems.map((p) => p.path), ['view.blocks.legend.paperPlace'])
})

test('dropping a bloc on the panel it already holds writes nothing', () => {
  const base = doc()
  const onPaper = placeOnPaper(base, 'legend', 'bottom')
  assert.equal(onPaper, base)
  assert.equal(createStore(base, 'edit').placeBlocOnPaper('legend', 'bottom'), false)
})
