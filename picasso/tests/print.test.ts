// Black-box tests for the print geometry (print slice): what scale, which
// sheets. Columns, minutes and millimetres in, plain data out — never a pixel
// and never markup.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { MM_PER_U, pageRule, planSheets } from '../src/board/print.ts'
import { DEFAULT_PAPER, createPlanning } from '../src/model.ts'

const CH = 0.6

const camp = (dayCount: number) => createPlanning('Camp', { dayCount, startDate: '2026-07-01' })
const layoutOf = (dayCount: number) => layoutBoard(camp(dayCount), { mode: 'show' })

test('a small camp is one sheet, holding every column and every minute', () => {
  const layout = layoutOf(2)
  const plan = planSheets(layout, DEFAULT_PAPER, CH)
  assert.equal(plan.sheets.length, 1)
  const [sheet] = plan.sheets
  assert.deepEqual(sheet.columns, [0, layout.columns.length])
  assert.deepEqual(sheet.minutes, [0, layout.spanMinutes])
})

test('one sheet is as large as the paper allows: it touches the printable width or height', () => {
  const layout = layoutOf(2)
  const plan = planSheets(layout, DEFAULT_PAPER, CH)
  // the content cannot be taller or wider than the printable area, and one
  // dimension is exactly full — else the scale could have been larger
  assert.ok(plan.scale > 0)
  assert.ok(plan.content.widthMm <= 277 + 1e-6 && plan.content.heightMm <= 190 + 1e-6)
  const fullWidth = Math.abs(plan.content.widthMm - 277) < 1e-6
  const fullHeight = Math.abs(plan.content.heightMm - 190) < 1e-6
  assert.ok(fullWidth || fullHeight)
})

test('a larger paper gives a larger scale', () => {
  const layout = layoutOf(3)
  const a4 = planSheets(layout, DEFAULT_PAPER, CH)
  const a3 = planSheets(layout, { ...DEFAULT_PAPER, size: 'A3' }, CH)
  assert.ok(a3.scale > a4.scale)
})

test('bigger margins give a smaller scale', () => {
  const layout = layoutOf(3)
  const tight = planSheets(layout, DEFAULT_PAPER, CH)
  const wide = planSheets(layout, { ...DEFAULT_PAPER, margins: { top: 40, right: 40, bottom: 40, left: 40 } }, CH)
  assert.ok(wide.scale < tight.scale)
})

test('a millimetre is a fixed number of board units', () => {
  // the board's font is 0.8rem of a 16px root: 12.8px, 9.6pt
  assert.ok(Math.abs(MM_PER_U - (12.8 * 25.4) / 96) < 1e-9)
})

test('A1 and A2 are emitted as explicit dimensions, the others as keywords', () => {
  assert.equal(pageRule({ ...DEFAULT_PAPER, size: 'A1', orientation: 'portrait' }), '@page { size: 594mm 841mm; margin: 0 }')
  assert.equal(pageRule({ ...DEFAULT_PAPER, size: 'A2' }), '@page { size: 594mm 420mm; margin: 0 }')
  assert.equal(pageRule(DEFAULT_PAPER), '@page { size: A4 landscape; margin: 0 }')
  assert.equal(pageRule({ ...DEFAULT_PAPER, size: 'A3', orientation: 'portrait' }), '@page { size: A3 portrait; margin: 0 }')
})
