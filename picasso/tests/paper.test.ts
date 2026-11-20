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
  assert.throws(() => setPrint(doc(), { axis: 'nowhere' as never }), /axis/)
  assert.throws(() => setPrint(doc(), { band: 'sometimes' as never }), /band/)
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

test('the header and the footer are both on by default, with a gap, and three slots of their own', () => {
  const base = doc()
  const print = resolveView(base).print
  assert.equal(print.header, true)
  assert.equal(print.footer, true)
  assert.deepEqual(print.headerSlots.map((s) => s.text), ['{title}', '', ''])
  assert.deepEqual(print.footerSlots.map((s) => s.text), ['{date}', '{summary}', '{sheet}'])
  assert.ok(print.headerSlots[0].size > print.headerSlots[1].size, 'the title is bigger')
  assert.equal(print.headerGap, 2)
  const off = setPrint(base, { header: false, footer: false })
  assert.equal(resolveView(off).print.header, false)
  assert.deepEqual(setPrint(setPrint(off, { header: null }), { footer: null }), base)
})

test('a gap is millimetres within a range, and the default leaves no trace', () => {
  const base = doc()
  const gapped = setPrint(base, { headerGap: 8 })
  assert.equal(resolveView(gapped).print.headerGap, 8)
  assert.deepEqual(setPrint(gapped, { headerGap: 2 }), base)
  assert.throws(() => setPrint(base, { footerGap: -1 }), /footerGap/)
  assert.deepEqual(validatePlanning({ ...base, view: { print: { headerGap: 99 } } }).problems.map((p) => p.path), ['view.print.headerGap'])
})

test('a slot keeps its own text and type, and is stored as what differs from the default', () => {
  const base = doc()
  const slots = structuredClone(resolveView(base).print.headerSlots)
  slots[1] = { ...slots[1], text: 'Édition du 12 mai', family: 'serif', italic: true, size: 9, color: '#cc3333' }
  const typed = setPrint(base, { headerSlots: slots })
  const print = resolveView(typed).print
  assert.deepEqual(print.headerSlots[1], slots[1])
  assert.deepEqual(print.headerSlots[0], resolveView(base).print.headerSlots[0], 'the others are untouched')
  assert.deepEqual(typed.view?.print?.headerSlots, [{}, { text: 'Édition du 12 mai', family: 'serif', italic: true, size: 9, color: '#cc3333' }, {}])
  assert.deepEqual(validatePlanning(JSON.parse(JSON.stringify(typed))).problems, [])
  // set back to what the default says: no trace
  assert.deepEqual(setPrint(typed, { headerSlots: resolveView(base).print.headerSlots }), base)
  assert.deepEqual(setPrint(typed, { headerSlots: null }), base)
})

test('a slot with a type the model cannot hold is refused, and a hand-edited one reported', () => {
  const base = doc()
  const slots = structuredClone(resolveView(base).print.headerSlots)
  assert.throws(() => setPrint(base, { headerSlots: [slots[0], slots[1]] as never }), /headerSlots/)
  assert.throws(() => setPrint(base, { headerSlots: [{ ...slots[0], size: 2 }, slots[1], slots[2]] }), /headerSlots/)
  assert.throws(() => setPrint(base, { headerSlots: [{ ...slots[0], color: 'red' }, slots[1], slots[2]] }), /headerSlots/)
  const bad = { ...base, view: { print: { header: 'yes', footerSlots: [{ size: 99 }, {}, {}], headerSlots: [{}] } } }
  assert.deepEqual(validatePlanning(bad).problems.map((p) => p.path).sort(), ['view.print.footerSlots', 'view.print.header', 'view.print.headerSlots'])
  // and what cannot be read reads as the default
  assert.deepEqual(resolveView(bad as never).print.footerSlots[0], resolveView(base).print.footerSlots[0])
})

test('the paper panels have their own sizes, apart from the screen\'s, and give back to the default', () => {
  const base = doc()
  assert.deepEqual(resolveView(base).print.panels, { top: null, bottom: null, left: null, right: null })
  const sized = setPrint(base, { panels: { left: 24, top: 8 } })
  assert.deepEqual(resolveView(sized).print.panels, { top: 8, bottom: null, left: 24, right: null })
  assert.equal(resolveView(sized).panels.left, null, 'the screen panel is untouched')
  assert.deepEqual(setPrint(setPrint(sized, { panels: { left: null } }), { panels: { top: null } }), base)
  assert.throws(() => setPrint(base, { panels: { left: 1 } }), /panel size/)
  assert.deepEqual(validatePlanning({ ...base, view: { print: { panels: { right: 500 } } } }).problems.map((p) => p.path), ['view.print.panels.right'])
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
