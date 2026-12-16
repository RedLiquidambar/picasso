// Black-box tests for the document's `view` block — the layout intent a
// planning carries for everyone who opens it (spec:
// .scratch/picasso-flexible-model/, ticket 07; DECISIONS.md 2026-09-26).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_FOOTER_SLOTS, DEFAULT_HEADER_SLOTS, BLOCK_PLACES, DATE_FORMATS, PRINT_ON, VIEW_BLOCKS, blocksInOrder, createPlanning, resolveView, setBlockView,
  setDateFormat, setNotes, setPanelSize, setStartDate, validatePlanning,
} from '../src/model.ts'

test('the closed sets are exactly the ones the Board knows how to draw', () => {
  assert.deepEqual([...DATE_FORMATS], ['dd/mm/yyyy', 'Monday dd mmmm', 'day N', 'Monday'])
  assert.deepEqual([...VIEW_BLOCKS], ['legend', 'responsibles', 'metadata', 'notes', 'teams'])
  assert.deepEqual([...BLOCK_PLACES], ['top', 'bottom', 'left', 'right'])
  assert.deepEqual([...PRINT_ON], ['first-page', 'every-page', 'none'])
})

test('a new planning carries no view block, and reads with the defaults', () => {
  const dated = createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
  assert.ok(!('view' in dated))
  assert.deepEqual(resolveView(dated), {
    dateFormat: 'Monday dd mmmm',
    responsibleCounts: false,
    axisWidth: null,
    rowHeight: null,
    background: null,
    blocks: {
      legend: { show: true, place: 'bottom', printOn: 'every-page', paperPlace: 'bottom', order: 0 },
      responsibles: { show: true, place: 'right', printOn: 'first-page', paperPlace: 'right', order: 1 },
      metadata: { show: true, place: 'top', printOn: 'first-page', paperPlace: 'top', order: 2 },
      notes: { show: false, place: 'right', printOn: 'none', paperPlace: 'right', order: 3 },
      teams: { show: false, place: 'right', printOn: 'none', paperPlace: 'right', order: 4 },
    },
    panels: { top: null, bottom: null, left: null, right: null },
    paper: { size: 'A4', orientation: 'landscape', margins: { top: 10, right: 10, bottom: 10, left: 10 } },
    print: { band: 'every-row', axis: 'every-sheet', scale: 100, fitHours: true, fitDays: false, header: true, footer: true,
      headerGap: 2, footerGap: 2,
      headerSlots: DEFAULT_HEADER_SLOTS, footerSlots: DEFAULT_FOOTER_SLOTS,
      panels: { top: null, bottom: null, left: null, right: null }, annexe: null },
  })
})

test('an undated planning defaults to the day-number form', () => {
  const generic = createPlanning('Modèle', { dayCount: 2 })
  assert.equal(resolveView(generic).dateFormat, 'day N')
  // …and a dated one gets its calendar form back as soon as it has a date,
  // since nothing was written into the file
  assert.equal(resolveView(setStartDate(generic, '2026-07-01')).dateFormat, 'Monday dd mmmm')
})

test('the date format is the document’s choice, whatever the planning’s dates', () => {
  const doc = createPlanning('Camp', { dayCount: 2, startDate: '2026-07-01' })
  const numbered = setDateFormat(doc, 'day N')
  assert.deepEqual(numbered.view, { dateFormat: 'day N' })
  assert.equal(resolveView(numbered).dateFormat, 'day N')
  // an explicit choice survives losing the dates
  assert.equal(resolveView(setDateFormat(setStartDate(doc, null), 'Monday')).dateFormat, 'Monday')
  // null gives the choice back to the default — and leaves no empty block
  assert.ok(!('view' in setDateFormat(numbered, null)))
  assert.throws(() => setDateFormat(doc, 'yyyy-mm-dd' as never), /date format/)
})

test('a block records only what was set, and reads with the rest defaulted', () => {
  const doc = createPlanning('Camp', { dayCount: 1, startDate: '2026-07-01' })
  const beside = setBlockView(doc, 'legend', { place: 'right' })
  assert.deepEqual(beside.view, { blocks: { legend: { place: 'right' } } })
  assert.deepEqual(resolveView(beside).blocks.legend, { show: true, place: 'right', printOn: 'every-page', paperPlace: 'bottom', order: 0 })
  // the other blocks are untouched defaults
  assert.deepEqual(resolveView(beside).blocks.metadata, resolveView(doc).blocks.metadata)

  const hidden = setBlockView(beside, 'legend', { show: false, printOn: 'none' })
  assert.deepEqual(hidden.view, { blocks: { legend: { place: 'right', show: false, printOn: 'none' } } })
  const both = setBlockView(hidden, 'responsibles', { printOn: 'every-page' })
  assert.deepEqual(resolveView(both).blocks.responsibles,
    { show: true, place: 'right', printOn: 'every-page', paperPlace: 'right', order: 1 })
  assert.deepEqual(resolveView(both).blocks.legend, { show: false, place: 'right', printOn: 'none', paperPlace: 'bottom', order: 0 })
})

test('setBlockView refuses a value outside its closed set, and an unknown block', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  assert.throws(() => setBlockView(doc, 'legend', { place: 'middle' as never }), /place/)
  assert.throws(() => setBlockView(doc, 'legend', { printOn: 'odd-pages' as never }), /print/)
  assert.throws(() => setBlockView(doc, 'legend', { show: 'yes' as never }), /show/)
  assert.throws(() => setBlockView(doc, 'margin' as never, { show: false }), /block/)
})

test('view setters keep fields a newer build wrote inside the block', () => {
  const doc = {
    ...createPlanning('Camp', { dayCount: 1 }),
    view: { paper: 'A3', blocks: { legend: { columns: 2 }, margin: { place: 'top' } } },
  } as ReturnType<typeof createPlanning>
  const next = setDateFormat(setBlockView(doc, 'legend', { place: 'left' }), 'Monday')
  assert.deepEqual(next.view, {
    paper: 'A3', dateFormat: 'Monday',
    blocks: { legend: { columns: 2, place: 'left' }, margin: { place: 'top' } },
  })
  // clearing the format leaves the unknown fields, and so the block, in place
  assert.deepEqual(setDateFormat(next, null).view, {
    paper: 'A3', blocks: { legend: { columns: 2, place: 'left' }, margin: { place: 'top' } },
  })
})

test('view setters never touch their input document', () => {
  const doc = setBlockView(setDateFormat(createPlanning('Camp', { dayCount: 1 }), 'Monday'), 'legend', { show: false })
  const snapshot = structuredClone(doc)
  setDateFormat(doc, 'day N')
  setDateFormat(doc, null)
  setBlockView(doc, 'legend', { place: 'top' })
  setBlockView(doc, 'metadata', { printOn: 'none' })
  resolveView(doc)
  assert.deepEqual(doc, snapshot)
})

test('nothing about the reader’s screen is written by the view functions', () => {
  let doc = createPlanning('Camp', { dayCount: 1 })
  doc = setDateFormat(doc, 'dd/mm/yyyy')
  for (const block of VIEW_BLOCKS) doc = setBlockView(doc, block, { show: true, place: 'left', printOn: 'none' })
  // only layout intent: no zoom, scroll, theme or panel state
  assert.deepEqual(Object.keys(doc.view!).sort(), ['blocks', 'dateFormat'])
  for (const block of VIEW_BLOCKS) assert.deepEqual(Object.keys(doc.view!.blocks![block]!).sort(), ['place', 'printOn', 'show'])
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
  // …even from an untyped caller handing over screen state with a choice
  const fromScript = setBlockView(createPlanning('Camp', { dayCount: 1 }), 'legend',
    { place: 'top', zoom: 2, scrollTop: 400 } as never)
  assert.deepEqual(fromScript.view, { blocks: { legend: { place: 'top' } } })
})

test('a document with no view block, or one spelled null, is valid and reads with defaults', () => {
  const doc = createPlanning('Camp', { dayCount: 1, startDate: '2026-07-01' })
  assert.deepEqual(validatePlanning(doc), { ok: true, problems: [] })
  const nulls = { ...doc, view: null }
  assert.deepEqual(validatePlanning(nulls), { ok: true, problems: [] })
  const loaded = nulls as unknown as typeof doc
  assert.deepEqual(resolveView(loaded), resolveView(doc))
  // …and so is null at every level inside it
  const inner = { ...doc, view: { dateFormat: null, blocks: { legend: { show: null, place: null, printOn: null } } } }
  assert.deepEqual(validatePlanning(inner), { ok: true, problems: [] })
  assert.deepEqual(resolveView(inner as unknown as typeof doc), resolveView(doc))
  assert.deepEqual(resolveView(setBlockView(inner as unknown as typeof doc, 'legend', { place: 'top' })).blocks.legend,
    { show: true, place: 'top', printOn: 'every-page', paperPlace: 'bottom', order: 0 })
})

test('validatePlanning reports every out-of-set view value with its path, in one pass', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const bad = {
    ...doc,
    view: {
      dateFormat: 'yyyy-mm-dd',
      blocks: {
        legend: { show: 'oui', place: 'middle', printOn: 'odd-pages' },
        responsibles: 'bottom',
        metadata: { place: 'left', printOn: 'everywhere' },
      },
    },
  }
  const problems = validatePlanning(bad).problems
  assert.deepEqual(problems.map((p) => p.path).sort(), [
    'view.blocks.legend.place', 'view.blocks.legend.printOn', 'view.blocks.legend.show',
    'view.blocks.metadata.printOn', 'view.blocks.responsibles', 'view.dateFormat',
  ])
  // the message names the offending value and what would have been accepted
  const place = problems.find((p) => p.path === 'view.blocks.legend.place')!.message
  assert.match(place, /"middle"/)
  assert.match(place, /"top"/)
  assert.match(problems.find((p) => p.path === 'view.dateFormat')!.message, /"day N"/)

  assert.deepEqual(validatePlanning({ ...doc, view: 'compact' }).problems.map((p) => p.path), ['view'])
  assert.deepEqual(validatePlanning({ ...doc, view: { blocks: [] } }).problems.map((p) => p.path), ['view.blocks'])
})

test('validatePlanning keeps unknown fields inside the view block', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const fromANewerApp = {
    ...doc,
    view: {
      dateFormat: 'dd/mm/yyyy',
      binding: 'spiral',
      blocks: { legend: { place: 'left', columns: 2 }, margin: { place: 'somewhere-new' } },
    },
  }
  assert.deepEqual(validatePlanning(fromANewerApp), { ok: true, problems: [] })
  const snapshot = structuredClone(fromANewerApp)
  validatePlanning(fromANewerApp)
  assert.deepEqual(fromANewerApp, snapshot)
})

test('order puts blocs in a panel’s sequence, with VIEW_BLOCKS breaking a tie', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  assert.deepEqual(blocksInOrder(resolveView(doc)), ['legend', 'responsibles', 'metadata', 'notes', 'teams'])
  const moved = setBlockView(doc, 'notes', { order: -1 })
  assert.deepEqual(blocksInOrder(resolveView(moved)), ['notes', 'legend', 'responsibles', 'metadata', 'teams'])
  assert.deepEqual(moved.view, { blocks: { notes: { order: -1 } } })
  // two blocs holding the same number: the VIEW_BLOCKS order decides
  const tie = setBlockView(setBlockView(doc, 'metadata', { order: 0 }), 'responsibles', { order: 0 })
  assert.deepEqual(blocksInOrder(resolveView(tie)), ['legend', 'responsibles', 'metadata', 'notes', 'teams'])
  assert.throws(() => setBlockView(doc, 'legend', { order: Number.NaN }), /order/)
  assert.deepEqual(validatePlanning(moved), { ok: true, problems: [] })
  const bad = { ...doc, view: { blocks: { legend: { order: 'first' } } } }
  assert.deepEqual(validatePlanning(bad).problems.map((p) => p.path), ['view.blocks.legend.order'])
})

test('a panel’s size is a width for the sides, a height for top and bottom, and range-checked', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const wide = setPanelSize(setPanelSize(doc, 'right', 40), 'top', 6)
  assert.deepEqual(wide.view, { panels: { right: 40, top: 6 } })
  assert.deepEqual(resolveView(wide).panels, { top: 6, bottom: null, left: null, right: 40 })
  assert.deepEqual(validatePlanning(wide), { ok: true, problems: [] })
  // a size good for a side is not good for the top (60): the place decides the range
  assert.throws(() => setPanelSize(doc, 'top', 60), /top panel size/)
  assert.throws(() => setPanelSize(doc, 'left', 7), /left panel size/)
  assert.throws(() => setPanelSize(doc, 'left', 121), /left panel size/)
  assert.throws(() => setPanelSize(doc, 'middle' as never, 10), /panel/)
  // clearing the last one leaves no empty block behind
  assert.ok(!('view' in setPanelSize(setPanelSize(wide, 'right', null), 'top', null)))
  // out of range in a file is reported with its path, and never drawn
  const bad = { ...doc, view: { panels: { top: 99, left: 4, bottom: 3 } } }
  assert.deepEqual(validatePlanning(bad).problems.map((p) => p.path).sort(), ['view.panels.left', 'view.panels.top'])
  assert.deepEqual(resolveView(bad as unknown as typeof doc).panels, { top: null, bottom: 3, left: null, right: null })
  assert.deepEqual(validatePlanning({ ...doc, view: { panels: 3 } }).problems.map((p) => p.path), ['view.panels'])
})

test('the notes survive validation and clearing gives back the document', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const noted = setNotes(doc, '# À faire\n- le matériel')
  assert.equal(noted.notes, '# À faire\n- le matériel')
  assert.deepEqual(validatePlanning(noted), { ok: true, problems: [] })
  assert.deepEqual(JSON.parse(JSON.stringify(noted)).notes, noted.notes)
  assert.deepEqual(setNotes(noted, null), doc)
  assert.deepEqual(setNotes(noted, ''), doc)
  assert.deepEqual(validatePlanning({ ...doc, notes: 3 }).problems.map((p) => p.path), ['notes'])
  assert.deepEqual(validatePlanning({ ...doc, notes: null }), { ok: true, problems: [] })
})

test('the background is a #rrggbb colour, optional, and clearing it gives the document back', async () => {
  const { setBackground, resolveView, validatePlanning } = await import('../src/model.ts')
  const { camp } = await import('./board-fixtures.ts')
  const doc = camp(1, [''])
  assert.equal(resolveView(doc).background, null)
  const tinted = setBackground(doc, '#FFF3C4')
  assert.equal(resolveView(tinted).background, '#fff3c4')
  assert.deepEqual(setBackground(tinted, null), doc)
  assert.throws(() => setBackground(doc, 'red'))
  assert.equal(resolveView({ ...doc, view: { background: 'red' } }).background, null)
  assert.ok(!validatePlanning({ ...doc, view: { background: 'red' } }).ok)
})

import { setResponsibleCounts, validatePlanning as validateForCounts } from '../src/model.ts'

test('the counts flag is optional, additive and off by default; off leaves no view behind', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  assert.equal(resolveView(doc).responsibleCounts, false)
  const on = setResponsibleCounts(doc, true)
  assert.equal(on.view?.responsibleCounts, true)
  assert.equal(resolveView(on).responsibleCounts, true)
  assert.equal(validateForCounts(on).ok, true)
  const off = setResponsibleCounts(on, false)
  assert.equal('view' in off, false, 'setting and clearing gives back the document it was')
  assert.equal(validateForCounts({ ...doc, view: { responsibleCounts: 'yes' } }).ok, false)
  assert.equal(doc.version, on.version, 'no format version is bumped')
})
