// The aperçu's five menus as data, from one `menuFor(target)` (print slice,
// ticket 04): what each target offers, the radios and their marks.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf, MenuSub, MenuTarget } from '../src/menu.ts'
import { setBlockView, setPaper, setPrint } from '../src/model.ts'
import { camp } from './board-fixtures.ts'

const doc = () => camp(2, ['A'], '2026-07-06')
const at = (pointing: MenuTarget['pointing'], extra: Partial<MenuTarget> = {}): MenuTarget => ({ selected: [], pointing, canPaste: false, ...extra })
const sub = (items: MenuItem[], label: string) => items.find((i): i is MenuSub => i.type === 'submenu' && i.label === label)!
const leaves = (items: MenuItem[]) => items.filter((i): i is MenuLeaf => i.type === 'item')
const checked = (items: MenuItem[]) => leaves(items).filter((i) => i.checked).map((i) => i.label)

test('anywhere on a sheet: the orientation and the paper size, and nothing else', () => {
  const items = menuFor(doc(), at('sheet'))
  assert.deepEqual(items.map((i) => (i.type === 'submenu' ? i.label : i.type)), ['Orientation', 'Paper size'])
  assert.deepEqual(checked(sub(items, 'Orientation').items), ['Landscape'])
  assert.deepEqual(sub(items, 'Paper size').items.map((i) => (i as MenuLeaf).label), ['A1', 'A2', 'A3', 'A4', 'A5'])
  assert.deepEqual(checked(sub(items, 'Paper size').items), ['A4'])
})

test('the marks follow the document', () => {
  const changed = setPaper(doc(), { size: 'A3', orientation: 'portrait' })
  const items = menuFor(changed, at('sheet'))
  assert.deepEqual(checked(sub(items, 'Orientation').items), ['Portrait'])
  assert.deepEqual(checked(sub(items, 'Paper size').items), ['A3'])
})

test('every choice is a radio or a toggle, so none keeps the menu open', () => {
  for (const pointing of ['sheet', 'sheet-grid', 'sheet-band', 'sheet-axis'] as const) {
    const all = menuFor(doc(), at(pointing)).flatMap((i) => (i.type === 'submenu' ? i.items : [i]))
    assert.ok(leaves(all).every((i) => i.keepOpen === undefined), pointing)
  }
})

test('on the grid: the scale of the days and the two fits come first, then the sheet\'s own', () => {
  const items = menuFor(doc(), at('sheet-grid'))
  assert.equal(items[0].type, 'field')
  assert.equal((items[0] as { label: string }).label, 'Scale of the days')
  assert.deepEqual(leaves(items).map((i) => i.label), ['All hours on one sheet', 'All days on one sheet'])
  assert.ok(items.some((i) => i.type === 'submenu' && i.label === 'Orientation'))
})

test('the scale field is typed only when neither fit is on, and shows the derived one otherwise', () => {
  const free = setPrint(doc(), { fitHours: false, fitDays: false, scale: 70 })
  const typed = menuFor(free, at('sheet-grid'))[0] as { disabled: boolean; value: number }
  assert.equal(typed.disabled, false)
  assert.equal(typed.value, 70)
  const fitted = menuFor(doc(), at('sheet-grid', { derivedScale: 63.4 }))[0] as { disabled: boolean; value: number }
  assert.equal(fitted.disabled, true)
  assert.equal(fitted.value, 63)
})

test('a fit item says what picking it does, and its mark says whether it is on', () => {
  const [, hours, days] = menuFor(doc(), at('sheet-grid')) as MenuLeaf[]
  assert.deepEqual(hours.action, { kind: 'print-fit', fit: 'hours', on: false })
  assert.equal(hours.mark, 'all')
  assert.deepEqual(days.action, { kind: 'print-fit', fit: 'days', on: true })
  assert.equal(days.mark, 'none')
})

test('on a bloc: its three places on paper as a radio', () => {
  const items = menuFor(doc(), at('sheet-bloc', { block: 'legend' }))
  assert.deepEqual(leaves(items).slice(0, 3).map((i) => i.label), ['On every sheet', 'On the first sheet only', 'Remove from the paper'])
  assert.deepEqual(checked(items), ['On every sheet'])
  const moved = setBlockView(doc(), 'legend', { printOn: 'none' })
  assert.deepEqual(checked(menuFor(moved, at('sheet-bloc', { block: 'legend' }))), ['Remove from the paper'])
  assert.deepEqual(leaves(items)[2].action, { kind: 'bloc-print', block: 'legend', printOn: 'none' })
})

test('on the header band: its two repeats; on the time axis: its three', () => {
  const band = menuFor(doc(), at('sheet-band'))
  assert.deepEqual(leaves(band).map((i) => i.label), ['On every row of sheets', 'At the top of the day only'])
  assert.deepEqual(checked(band), ['On every row of sheets'])
  const axis = menuFor(setPrint(doc(), { axis: 'both-edges' }), at('sheet-axis'))
  assert.deepEqual(leaves(axis).map((i) => i.label), ['On every sheet', 'On the first sheet of a row only', 'On both edges of every sheet'])
  assert.deepEqual(checked(axis), ['On both edges of every sheet'])
})

test('the paper items are in front of every target\'s own', () => {
  for (const pointing of ['sheet-grid', 'sheet-bloc', 'sheet-band', 'sheet-axis'] as const) {
    const items = menuFor(doc(), at(pointing, { block: 'legend' }))
    assert.ok(items.some((i) => i.type === 'separator'), pointing)
    assert.ok(items.some((i) => i.type === 'submenu' && i.label === 'Paper size'), pointing)
  }
})

test('the menus are plain data', () => {
  const items = menuFor(doc(), at('sheet-grid'))
  assert.deepEqual(JSON.parse(JSON.stringify(items)), items)
})
