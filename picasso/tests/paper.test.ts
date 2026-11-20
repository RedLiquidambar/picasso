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
  assert.deepEqual(resolveView(bad as never).print, DEFAULT_PRINT)
})
