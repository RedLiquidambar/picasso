// Black-box tests for the print geometry (print slice): which sheets, and what
// each carries. Columns, minutes and millimetres in, plain data out — never a
// pixel and never markup.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { MM_PER_U, pageRule, planSheets, sliceLayout } from '../src/board/print.ts'
import type { PrintPlan } from '../src/board/print.ts'
import { DEFAULT_PAPER, DEFAULT_PRINT, addAnnotation, hideTrack, resolveView, setGridHours } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const CH = 0.6
const PAPER = { mode: 'show', surface: 'paper' } as const
// the page grid's tests set the scale by hand: both fits off, the field is the cause
const settings = (change: Partial<typeof DEFAULT_PRINT> = {}) => ({ ...DEFAULT_PRINT, fitHours: false, fitDays: false, ...change })
const plan = (doc: PlanningDoc, change: Partial<typeof DEFAULT_PRINT> = {}, paper = DEFAULT_PAPER): PrintPlan =>
  planSheets(layoutBoard(doc, PAPER), paper, CH, settings(change))

// A4 landscape at 10 mm: 277 × 190 mm printable, which at 100 % is about
// 81.8 × 56.1 board units. A day of one default track is about 8.8 units wide;
// 07:00–23:00 at 15 minutes is 64 rows of 1.4 units.
const names = (n: number) => Array.from({ length: n }, (_, i) => `T${i}`)

test('a small camp is one sheet, holding every column and every minute', () => {
  const doc = camp(2, ['A'], '2026-07-06')
  const layout = layoutBoard(doc, SHOW)
  const p = plan(doc, { scale: 50 })
  assert.equal(p.sheets.length, 1)
  assert.deepEqual(p.sheets[0].columns, [0, layout.columns.length])
  assert.deepEqual(p.sheets[0].minutes, [0, layout.spanMinutes])
  assert.equal(p.scale, 0.5)
})

test('a camp too wide for one sheet is cut only between Days', () => {
  const doc = camp(6, names(3), '2026-07-06')
  const layout = layoutBoard(doc, SHOW)
  const p = plan(doc, { scale: 50 })
  assert.ok(p.across > 1)
  const dayEdges = new Set(layout.days.flatMap((d) => [d.firstColumn, d.firstColumn + d.columnCount]))
  for (const sheet of p.sheets) {
    assert.ok(dayEdges.has(sheet.columns[0]) && dayEdges.has(sheet.columns[1]), `sheet ${sheet.index} cuts inside a Day`)
  }
  // every column is on exactly one sheet-column
  const spans = p.sheets.filter((s) => s.band === 0).map((s) => s.columns)
  assert.equal(spans[0][0], 0)
  assert.equal(spans[spans.length - 1][1], layout.columns.length)
  spans.slice(1).forEach((s, i) => assert.equal(s[0], spans[i][1]))
})

test('a day span too tall for one sheet runs onto further rows, cut at a row boundary', () => {
  const doc = camp(1, ['A'], '2026-07-06')
  const layout = layoutBoard(doc, SHOW)
  const p = plan(doc)
  assert.ok(p.down > 1)
  const cuts = p.sheets.filter((s) => s.group === 0).map((s) => s.minutes)
  assert.equal(cuts[0][0], 0)
  assert.equal(cuts[cuts.length - 1][1], layout.spanMinutes)
  cuts.slice(1).forEach((m, i) => assert.equal(m[0], cuts[i][1]))
  for (const [from] of cuts) assert.equal(from % layout.slotMinutes, 0)
})

test('the sheets are emitted down then over: a day-group\'s sheets print together', () => {
  const doc = camp(6, names(3), '2026-07-06')
  const p = plan(doc, {})
  assert.ok(p.across > 1 && p.down > 1)
  assert.deepEqual(p.sheets.map((s) => s.index), p.sheets.map((_, i) => i))
  const order = p.sheets.map((s) => [s.group, s.band])
  const sorted = [...order].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  assert.deepEqual(order, sorted)
  assert.equal(p.sheets.length, p.across * p.down)
})

test('the fill takes as many Days as the width allows, so Days that hide Tracks make sheets unequal', () => {
  let doc = camp(8, names(4), '2026-07-06')
  // days 1–4 show one track only: far narrower than the four-track ones after them
  for (const day of doc.days.slice(0, 4)) for (const t of doc.tracks.slice(1)) doc = hideTrack(doc, day.id, t.id)
  const layout = layoutBoard(doc, SHOW)
  const p = plan(doc, { scale: 60 })
  const perSheet = p.sheets.filter((s) => s.band === 0).map((s) => s.days[1] - s.days[0])
  assert.ok(new Set(perSheet).size > 1, `expected unequal day counts, got ${perSheet}`)
  assert.equal(perSheet.reduce((a, b) => a + b, 0), layout.days.length)
})

test('a Day wider than a sheet still gets one, rather than none', () => {
  const doc = camp(2, names(12), '2026-07-06')
  const p = plan(doc, { scale: 200 })
  assert.ok(p.sheets.filter((s) => s.band === 0).every((s) => s.days[1] - s.days[0] >= 1))
})

test('an activity crossing a row cut is on both sheets, clipped', () => {
  let doc = camp(1, ['A'], '2026-07-06')
  const layout0 = layoutBoard(doc, PAPER)
  const p0 = plan(doc)
  const cut = p0.sheets[0].minutes[1]
  const start = layout0.startTime
  void start
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const base = 7 * 60
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: hhmm(base + cut - 30), end: hhmm(base + cut + 45), label: 'Straddle' })
  const layout = layoutBoard(doc, PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings())
  const upper = sliceLayout(layout, p.sheets[0]).boxes.find((b) => b.activityId === id)!
  const lower = sliceLayout(layout, p.sheets[1]).boxes.find((b) => b.activityId === id)!
  assert.equal(upper.height, 30)
  assert.equal(upper.offset + upper.height, p.sheets[0].minutes[1] - p.sheets[0].minutes[0])
  assert.equal(lower.offset, 0)
  assert.equal(lower.height, 45)
  assert.equal(lower.label, 'Straddle')
  // and a box in neither half is on neither
  assert.equal(sliceLayout(layout, p.sheets[2] ?? p.sheets[1]).boxes.filter((b) => b.activityId === id && b.height > 75).length, 0)
})

test('a slice keeps its columns, its Days, its band and its gridlines, rebased to the sheet', () => {
  const doc = camp(6, names(3), '2026-07-06')
  const layout = layoutBoard(doc, SHOW)
  const p = plan(doc, { scale: 50 })
  const second = p.sheets.find((s) => s.group === 1 && s.band === 0)!
  const slice = sliceLayout(layout, second)
  assert.equal(slice.columns.length, second.columns[1] - second.columns[0])
  assert.deepEqual(slice.columns.map((c) => c.index), slice.columns.map((_, i) => i))
  assert.equal(slice.columns[0].dayStart, true)
  assert.equal(slice.days.length, second.days[1] - second.days[0])
  assert.equal(slice.days[0].firstColumn, 0)
  for (const row of slice.headerRows) {
    for (const cell of row.cells) assert.ok(cell.firstColumn >= 0 && cell.firstColumn + cell.span <= slice.columns.length)
  }
  assert.equal(slice.spanMinutes, second.minutes[1] - second.minutes[0])
  assert.equal(slice.gridlines[0].offset, 0)
})

test('the header band repeats on every row of sheets, or only on the first', () => {
  const doc = camp(1, ['A'], '2026-07-06')
  const every = plan(doc, { band: 'every-row' })
  assert.ok(every.down > 1)
  assert.ok(every.sheets.every((s) => s.header))
  const first = plan(doc, { band: 'first-row' })
  assert.deepEqual(first.sheets.map((s) => s.header), first.sheets.map((s) => s.band === 0))
})

test('dropping the band from lower rows gives them room for more rows', () => {
  const doc = camp(1, ['A'], '2026-07-06')
  const span = (p: PrintPlan, band: number) => p.sheets[band].minutes[1] - p.sheets[band].minutes[0]
  const every = plan(doc, { band: 'every-row' })
  const first = plan(doc, { band: 'first-row' })
  assert.ok(span(first, 1) >= span(every, 1))
})

test('the axis is on every sheet, on the first sheet of a row only, or on both edges of every sheet', () => {
  const doc = camp(6, names(3), '2026-07-06')
  const axes = (p: PrintPlan) => p.sheets.filter((s) => s.band === 0).map((s) => s.axes)
  const every = plan(doc, { axis: 'every-sheet', scale: 50 })
  assert.ok(every.across > 1)
  assert.deepEqual(axes(every), every.sheets.filter((s) => s.band === 0).map(() => 1))
  const first = plan(doc, { axis: 'first-sheet', scale: 50 })
  assert.deepEqual(axes(first), axes(first).map((_, i) => (i === 0 ? 1 : 0)))
  const both = plan(doc, { axis: 'both-edges', scale: 50 })
  assert.deepEqual(axes(both), axes(both).map(() => 2))
})

test('an axis on both edges takes the width of two, so fewer Days fit', () => {
  const doc = camp(12, ['A'], '2026-07-06')
  const days = (p: PrintPlan) => p.sheets[0].days[1] - p.sheets[0].days[0]
  assert.ok(days(plan(doc, { axis: 'both-edges' })) <= days(plan(doc, { axis: 'every-sheet' })))
  assert.ok(days(plan(doc, { axis: 'first-sheet' })) >= days(plan(doc, { axis: 'every-sheet' })))
})

test('the plan is plain data: columns, minutes and millimetres, nothing a DOM holds', () => {
  const p = plan(camp(6, names(3), '2026-07-06'), { scale: 50 })
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p)
})

test('a planning with no Days still has a group of sheets, not none', () => {
  const doc = camp(0, ['A'])
  const p = plan(doc)
  assert.equal(p.across, 1)
  assert.ok(p.sheets.length >= 1)
  assert.deepEqual(p.sheets[0].columns, [0, 0])
})

test('shorter hours make fewer rows of sheets', () => {
  const doc = camp(1, ['A'], '2026-07-06')
  const short = setGridHours(doc, '08:00', '10:00')
  assert.equal(plan(short).down, 1)
  assert.ok(plan(doc).down > 1)
})

test('the settings come from the document: resolveView carries what the plan reads', () => {
  const doc = camp(1, ['A'], '2026-07-06')
  const view = resolveView(doc)
  const p = planSheets(layoutBoard(doc, SHOW), view.paper, CH, view.print)
  // the defaults fit the hours on one sheet's height, and leave the days free
  assert.equal(p.source, 'hours')
  assert.equal(p.down, 1)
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

// ── the scale: two icons, four states (ticket 03) ──

const fits = (hours: boolean, days: boolean) => ({ fitHours: hours, fitDays: days })
const twelve = () => camp(12, names(3), '2026-07-06')
const days = (p: PrintPlan) => p.sheets.filter((s) => s.band === 0).map((s) => s.days[1] - s.days[0])

test('hours fit, days free: the scale comes from the sheet\'s height, and the camp is one row of sheets', () => {
  const p = plan(twelve(), fits(true, false))
  assert.equal(p.source, 'hours')
  assert.equal(p.down, 1)
  assert.ok(p.across > 1)
})

test('hours free, days fit: the scale comes from the sheet\'s width, and the camp is one column of sheets', () => {
  const p = plan(twelve(), fits(false, true))
  assert.equal(p.source, 'days')
  assert.equal(p.across, 1)
  assert.deepEqual(days(p), [12])
})

test('both fit: the smaller of the two fits, and the camp is exactly one sheet', () => {
  const doc = twelve()
  const both = plan(doc, fits(true, true))
  assert.equal(both.source, 'both')
  assert.equal(both.sheets.length, 1)
  assert.equal(both.scale, Math.min(plan(doc, fits(true, false)).scale, plan(doc, fits(false, true)).scale))
})

test('neither fits: the leader\'s « échelle des jours » is the scale, as many sheets as it needs', () => {
  const doc = twelve()
  const a = plan(doc, { ...fits(false, false), scale: 100 })
  assert.equal(a.source, 'manual')
  assert.equal(a.scale, 1)
  const b = plan(doc, { ...fits(false, false), scale: 70 })
  assert.equal(b.scale, 0.7)
  assert.ok(b.sheets.length < a.sheets.length)
})

test('the typed scale counts only in the fourth state: in the three others it is ignored', () => {
  const doc = twelve()
  for (const [h, d] of [[true, false], [false, true], [true, true]] as const) {
    assert.equal(plan(doc, { ...fits(h, d), scale: 30 }).scale, plan(doc, { ...fits(h, d), scale: 200 }).scale)
  }
})

test('in a fit state the days per sheet are derived by filling, and may differ from sheet to sheet', () => {
  let doc = camp(8, names(4), '2026-07-06')
  for (const day of doc.days.slice(0, 4)) for (const t of doc.tracks.slice(1)) doc = hideTrack(doc, day.id, t.id)
  const p = plan(doc, fits(true, false))
  assert.equal(days(p).reduce((a, b) => a + b, 0), 8)
  assert.ok(new Set(days(p)).size > 1, `expected unequal day counts, got ${days(p)}`)
})

test('a repeated axis eats width on the sheets it appears on', () => {
  const doc = twelve()
  const once = plan(doc, { ...fits(true, false), axis: 'first-sheet' })
  const everywhere = plan(doc, { ...fits(true, false), axis: 'every-sheet' })
  // same scale — it comes from the height — but the later sheets take more Days
  assert.equal(once.scale, everywhere.scale)
  assert.ok(days(once)[1] >= days(everywhere)[1])
  assert.ok(once.across <= everywhere.across)
})

test('fitting the days on one sheet counts the axes it wears', () => {
  const doc = twelve()
  assert.ok(plan(doc, { ...fits(false, true), axis: 'both-edges' }).scale < plan(doc, { ...fits(false, true), axis: 'every-sheet' }).scale)
})

test('below 50 % the plan says so, and still prints', () => {
  const doc = camp(12, names(6), '2026-07-06')
  const small = plan(doc, fits(true, true))
  assert.ok(small.scale < 0.5)
  assert.equal(small.low, true)
  assert.ok(small.sheets.length >= 1)
  assert.equal(plan(camp(1, ['A']), fits(true, false)).low, false)
})

test('a fit never asks for a scale outside the typed range', () => {
  const tiny = plan(camp(1, ['A'], '2026-07-06'), fits(true, true))
  assert.ok(tiny.scale <= 4 && tiny.scale >= 0.1)
})

// ── the furniture (ticket 04) ──

import { bandMm, bandTakesMm, furnitureOf, printableMm } from '../src/board/print.ts'

const slot = (size: number) => ({ size })

test('a band is as tall as its tallest slot needs, never less than four millimetres', () => {
  assert.ok(bandMm([slot(14), slot(7), slot(7)]) > bandMm([slot(7), slot(7), slot(7)]))
  assert.equal(bandMm([slot(5), slot(5), slot(5)]), 4)
})

test('a band takes its text and its gap from the printable area, only while it is drawn', () => {
  const none = printableMm(DEFAULT_PAPER)
  const header = bandTakesMm(DEFAULT_PRINT, 'header')
  assert.equal(header, bandMm(DEFAULT_PRINT.headerSlots) + 2)
  assert.equal(printableMm(DEFAULT_PAPER, { ...DEFAULT_PRINT, footer: false }).height, none.height - header)
  assert.equal(bandTakesMm({ ...DEFAULT_PRINT, header: false }, 'header'), 0)
  assert.equal(printableMm(DEFAULT_PAPER, DEFAULT_PRINT).width, none.width)
})

test('a wider gap leaves less for the planning', () => {
  const tight = printableMm(DEFAULT_PAPER, { ...DEFAULT_PRINT, headerGap: 0 }).height
  const airy = printableMm(DEFAULT_PAPER, { ...DEFAULT_PRINT, headerGap: 10 }).height
  assert.ok(Math.abs(tight - airy - 10) < 1e-9)
})

test('the furniture lowers the scale a hours-fit finds, and switching it off gives it back', () => {
  const doc = camp(3, names(3), '2026-07-06')
  const withBands = plan(doc, { fitHours: true, header: true, footer: true })
  const without = plan(doc, { fitHours: true, header: false, footer: false })
  assert.ok(withBands.scale < without.scale)
})

const FURNITURE = {
  title: 'Camp des loups', date: '12/05/2027', summary: '3 sheets showing 2, 2, 1 days of the picasso',
  sheetLabel: (x: number, y: number) => `sheet ${x} / ${y}`,
}
const texts = (slots: readonly { text: string }[] | null) => slots?.map((s) => s.text)

test('by default the header names the camp, and the footer the date, what the sheets show, and the sheet', () => {
  const got = furnitureOf({ index: 1 }, 8, { ...FURNITURE, print: DEFAULT_PRINT })
  assert.deepEqual(texts(got.header), ['Camp des loups', '', ''])
  assert.deepEqual(texts(got.footer), ['12/05/2027', '3 sheets showing 2, 2, 1 days of the picasso', 'sheet 2 / 8'])
})

test('the title is bigger than the rest by default, and each slot keeps its own type', () => {
  const got = furnitureOf({ index: 0 }, 1, { ...FURNITURE, print: DEFAULT_PRINT })
  assert.ok(got.header![0].size > got.header![1].size)
  assert.equal(got.header![0].bold, true)
})

test('a slot is free text with tokens, among them the page and the number of pages', () => {
  const headerSlots = [
    { ...DEFAULT_PRINT.headerSlots[0], text: '{title} — Édition 2' },
    { ...DEFAULT_PRINT.headerSlots[1], text: 'Patrouille des loups' },
    { ...DEFAULT_PRINT.headerSlots[2], text: 'page {page} sur {pages}' },
  ] as typeof DEFAULT_PRINT.headerSlots
  const got = furnitureOf({ index: 2 }, 7, { ...FURNITURE, print: { ...DEFAULT_PRINT, headerSlots } })
  assert.deepEqual(texts(got.header), ['Camp des loups — Édition 2', 'Patrouille des loups', 'page 3 sur 7'])
})

test('a band switched off is null, and the other is untouched', () => {
  const off = furnitureOf({ index: 0 }, 1, { ...FURNITURE, print: { ...DEFAULT_PRINT, header: false } })
  assert.equal(off.header, null)
  assert.notEqual(off.footer, null)
  assert.equal(furnitureOf({ index: 0 }, 1, { ...FURNITURE, print: { ...DEFAULT_PRINT, footer: false } }).footer, null)
})

// ── the blocs on paper (ticket 05) ──

import { carriedOn, panelReserve, DEFAULT_SIDE_PANEL_U } from '../src/board/print.ts'
import { addAnnexe, addCategory, setBlockView } from '../src/model.ts'

/** A camp with a used Category, so that the legend has something to say. */
function withLegend(days: number) {
  let doc = camp(days, ['A'], '2026-07-06')
  doc = addCategory(doc, { id: 'cat-sport', name: 'Sport', color: '#cc3333' })
  const category = doc.categories[0]
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'Foot', categoryId: category.id })
  void id
  return doc
}
const layoutPaper = (doc: PlanningDoc) => layoutBoard(doc, PAPER)

test('a bloc prints on every sheet, or on the first only', () => {
  assert.equal(carriedOn({ printOn: 'every-page' }, 0), true)
  assert.equal(carriedOn({ printOn: 'every-page' }, 5), true)
  assert.equal(carriedOn({ printOn: 'first-page' }, 0), true)
  assert.equal(carriedOn({ printOn: 'first-page' }, 1), false)
  assert.equal(carriedOn({ printOn: 'none' }, 0), false)
})

test('a slice carries the legend on every sheet and a first-page bloc on the first only', () => {
  let doc = withLegend(14)
  doc = setBlockView(doc, 'legend', { printOn: 'every-page', paperPlace: 'left' })
  doc = setBlockView(doc, 'notes', { printOn: 'first-page' })
  doc = { ...doc, notes: 'Bring boots' }
  const layout = layoutPaper(doc)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 100 }))
  assert.ok(p.sheets.length > 1)
  const kinds = (i: number) => sliceLayout(layout, p.sheets[i]).blocks.map((b) => b.kind)
  assert.ok(kinds(0).includes('legend') && kinds(0).includes('notes'))
  assert.ok(kinds(p.sheets.length - 1).includes('legend'))
  assert.ok(!kinds(p.sheets.length - 1).includes('notes'))
})

test('an empty bloc is dropped from the paper, but the note lands with its title and nothing under it', () => {
  const base = camp(1, ['A'], '2026-07-06')
  const legendless = setBlockView(base, 'legend', { printOn: 'every-page' })
  assert.ok(!layoutPaper(legendless).blocks.some((b) => b.kind === 'legend'))
  const noted = setBlockView(base, 'notes', { show: true, printOn: 'every-page' })
  const note = layoutPaper(noted).blocks.find((b) => b.kind === 'notes')
  assert.ok(note !== undefined, 'the empty note is on the paper')
  assert.equal(note.kind === 'notes' && note.text, '')
})

test('a bloc prints where the paper says, not where the screen puts it', () => {
  let doc = withLegend(1)
  doc = setBlockView(doc, 'legend', { place: 'bottom', paperPlace: 'right', printOn: 'every-page' })
  assert.equal(layoutBoard(doc, { mode: 'show' }).blocks.find((b) => b.kind === 'legend')!.place, 'bottom')
  assert.equal(layoutPaper(doc).blocks.find((b) => b.kind === 'legend')!.place, 'right')
  // and with no paper place it keeps the bloc's own default, never this screen's layout:
  // each person arranges their screen, and the paper is the same for everyone
  const unplaced = setBlockView(withLegend(1), 'legend', { place: 'left', printOn: 'every-page' })
  assert.equal(layoutPaper(unplaced).blocks.find((b) => b.kind === 'legend')!.place, 'bottom')
})

test('a bloc hidden on screen but printed is on the paper, and one shown but not printed is not', () => {
  let doc = withLegend(1)
  doc = setBlockView(doc, 'legend', { show: false, printOn: 'every-page' })
  assert.ok(layoutPaper(doc).blocks.some((b) => b.kind === 'legend'))
  doc = setBlockView(doc, 'legend', { show: true, printOn: 'none' })
  assert.ok(!layoutPaper(doc).blocks.some((b) => b.kind === 'legend'))
})

test('a side panel on every sheet takes width, so the sheets hold fewer Days', () => {
  const bare = withLegend(20)
  const side = setBlockView(bare, 'legend', { paperPlace: 'left', printOn: 'every-page' })
  const days = (doc: PlanningDoc) => planSheets(layoutPaper(doc), DEFAULT_PAPER, CH, settings({ scale: 100 })).sheets.filter((s) => s.band === 0).map((s) => s.days[1] - s.days[0])
  const without = days(setBlockView(bare, 'legend', { printOn: 'none' }))
  const with_ = days(side)
  assert.ok(with_[0] < without[0], `${with_} vs ${without}`)
  assert.ok(with_.length > without.length)
})

test('a bloc on the first sheet only takes width from the first group alone', () => {
  const first = setBlockView(withLegend(20), 'legend', { paperPlace: 'left', printOn: 'first-page' })
  const days = planSheets(layoutPaper(first), DEFAULT_PAPER, CH, settings({ scale: 100 })).sheets.filter((s) => s.band === 0).map((s) => s.days[1] - s.days[0])
  assert.ok(days[0] < days[1], `${days}`)
})

test('a strip on every sheet takes height: rows of sheets run onto more of them', () => {
  const bare = setBlockView(withLegend(1), 'legend', { printOn: 'none' })
  const strip = setBlockView(withLegend(1), 'legend', { paperPlace: 'top', printOn: 'every-page' })
  const rowsOf = (doc: PlanningDoc) => planSheets(layoutPaper(doc), DEFAULT_PAPER, CH, settings({ scale: 100 })).sheets[0].minutes[1]
  assert.ok(rowsOf(strip) < rowsOf(bare))
})

test('the fits count the panels: fitting the hours leaves room for a strip', () => {
  const strip = setBlockView(withLegend(2), 'legend', { paperPlace: 'bottom', printOn: 'every-page' })
  const none = setBlockView(withLegend(2), 'legend', { printOn: 'none' })
  const scale = (doc: PlanningDoc) => planSheets(layoutPaper(doc), DEFAULT_PAPER, CH, settings({ fitHours: true })).scale
  assert.ok(scale(strip) < scale(none))
})

test('a paper panel the document sizes takes its own size, in board units', () => {
  const doc = setBlockView(withLegend(1), 'legend', { paperPlace: 'left', printOn: 'every-page' })
  assert.ok(Math.abs(panelReserve(layoutPaper(doc), DEFAULT_PRINT).sideEvery - DEFAULT_SIDE_PANEL_U) < 1e-9)
  const sized = { ...DEFAULT_PRINT, panels: { ...DEFAULT_PRINT.panels, left: 20 } }
  assert.equal(panelReserve(layoutPaper(doc), sized).sideEvery, 20)
})

test('no placement refers to a sheet number', () => {
  const doc = setBlockView(withLegend(1), 'legend', { paperPlace: 'right', printOn: 'first-page' })
  assert.ok(!/sheet|page\d|index/i.test(JSON.stringify(doc.view)))
})

import { edgeDrop } from '../src/board/print.ts'

test('a drop on a sheet takes the panel of the nearest edge', () => {
  assert.equal(edgeDrop(5, 100, 297, 210), 'left')
  assert.equal(edgeDrop(290, 100, 297, 210), 'right')
  assert.equal(edgeDrop(150, 4, 297, 210), 'top')
  assert.equal(edgeDrop(150, 205, 297, 210), 'bottom')
  assert.equal(edgeDrop(100, 100, 297, 210), 'left', 'the middle goes to the nearest, not nowhere')
})

test('a strip on the first sheet only still takes its height on every sheet, so nothing is shifted', () => {
  const doc = setBlockView(withLegend(14), 'legend', { paperPlace: 'top', printOn: 'first-page' })
  const layout = layoutPaper(doc)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 100 }))
  assert.ok(p.sheets.length > 2)
  assert.ok(p.sheets.every((s) => s.panels.includes('top')), 'every sheet keeps the room')
  const bare = planSheets(layoutPaper(setBlockView(doc, 'legend', { printOn: 'none' })), DEFAULT_PAPER, CH, settings({ scale: 100 }))
  assert.ok(p.sheets[0].minutes[1] < bare.sheets[0].minutes[1], 'and the rows are fewer')
})

test('a side panel on the first sheet only keeps its room down the first group, and nowhere else', () => {
  const doc = setBlockView(withLegend(20), 'legend', { paperPlace: 'left', printOn: 'first-page' })
  const p = planSheets(layoutPaper(doc), DEFAULT_PAPER, CH, settings({ scale: 100 }))
  assert.ok(p.down > 1)
  assert.ok(p.sheets.filter((s) => s.group === 0).every((s) => s.panels.includes('left')))
  assert.ok(p.sheets.filter((s) => s.group > 0).every((s) => !s.panels.includes('left')))
})

test('a panel is empty on a sheet that carries nothing, and a sheet with no bloc keeps no room', () => {
  const none = layoutPaper(setBlockView(withLegend(1), 'legend', { printOn: 'none' }))
  assert.deepEqual(planSheets(none, DEFAULT_PAPER, CH, settings()).sheets[0].panels, [])
})

// ── the small picture of a sheet ──

import { miniRects } from '../src/board/print.ts'

test('a sheet in miniature is its activities as rectangles, each side a fraction of the sheet', () => {
  let doc = camp(2, ['A', 'B'], '2026-07-06')
  ;[doc] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[1].id, start: '07:00', end: '15:00', label: 'Half' })
  const layout = layoutBoard(doc, PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 40 }))
  const rects = miniRects(layout, p.sheets[0])
  assert.equal(rects.length, 1)
  const [r] = rects
  // the last of four columns, from the top, for half of the sixteen hours
  assert.equal(r.x, 0.75)
  assert.equal(r.w, 0.25)
  assert.equal(r.y, 0)
  assert.equal(r.h, 0.5)
  for (const v of [r.x, r.y, r.w, r.h]) assert.ok(v >= 0 && v <= 1)
})

test('overlapping activities share their column by lane, and a clipped one is cut at the sheet', () => {
  let doc = camp(1, ['A'], '2026-07-06')
  ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '11:00', label: 'One' })
  ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '10:00', end: '12:00', label: 'Two' })
  const layout = layoutBoard(doc, PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 40 }))
  const rects = miniRects(layout, p.sheets[0])
  assert.deepEqual(rects.map((r) => [r.x, r.w]).sort(), [[0, 0.5], [0.5, 0.5]])
  const tall = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 100 }))
  for (const sheet of tall.sheets) for (const r of miniRects(layout, sheet)) assert.ok(r.y >= 0 && r.y + r.h <= 1 + 1e-9)
})

test('a sheet with nothing on it, and the annexe, have no rectangles', () => {
  const layout = layoutBoard(addAnnexe(camp(1, ['A'], '2026-07-06')), PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings({ scale: 100, annexe: { blocs: {} } }))
  assert.deepEqual(miniRects(layout, p.sheets[0]), [])
  assert.deepEqual(miniRects(layout, p.sheets[p.sheets.length - 1]), [])
})

test('an annotation is on the sheets it touches, clipped at a row cut, and absent from the others', () => {
  let doc = camp(1, ['A'], '2026-07-06')
  const p0 = plan(doc)
  const cut = p0.sheets[0].minutes[1]
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const base = 7 * 60
  doc = addAnnotation(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: hhmm(base + cut - 30), end: hhmm(base + cut + 45), text: 'Mot', align: 'center' })
  const id = doc.annotations[0].id
  doc = addAnnotation(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '07:15', end: '07:30', text: 'Haut' })
  const high = doc.annotations[1].id
  const layout = layoutBoard(doc, PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings())
  const upper = sliceLayout(layout, p.sheets[0]).annotations.find((a) => a.annotationId === id)!
  const lower = sliceLayout(layout, p.sheets[1]).annotations.find((a) => a.annotationId === id)!
  assert.equal(upper.height, 30)
  assert.equal(upper.offset + upper.height, p.sheets[0].minutes[1] - p.sheets[0].minutes[0])
  assert.deepEqual([lower.offset, lower.height, lower.text, lower.align], [0, 45, 'Mot', 'center'], 'on both sheets of the cut, its text on each')
  assert.equal(sliceLayout(layout, p.sheets[1]).annotations.some((a) => a.annotationId === high), false, 'a note wholly on the first sheet is not on the second')
  assert.equal(sliceLayout(layout, p.sheets[0]).annotations.some((a) => a.annotationId === high), true)
})

test('the carousel’s thumbnails draw activities only: an annotation is not in them', () => {
  let doc = camp(1, ['A'], '2026-07-06')
  doc = addAnnotation(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', text: 'Mot' })
  const layout = layoutBoard(doc, PAPER)
  const p = planSheets(layout, DEFAULT_PAPER, CH, settings())
  assert.deepEqual(miniRects(layout, p.sheets[0]), [])
})
