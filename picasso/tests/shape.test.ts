// Black-box tests for the menus that set the board's shape (spec:
// .scratch/picasso-grid-shape/, ticket 04): what a right-click on the hours
// and on a Track's name offers, and what choosing it does to the document.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { readFileSync } from 'node:fs'
import { snapToStep } from '../src/board/landing.ts'
import { DEFAULT_ROW_HEIGHT_EM, POINTS_PER_EM, emOfPoints, pointsOfEm } from '../src/board/units.ts'
import { menuFor } from '../src/menu.ts'
import type { MenuField, MenuLeaf, MenuSub } from '../src/menu.ts'
import { setRowHeight, validatePlanning } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { SHOW, camp, place } from './board-fixtures.ts'
import { layoutBoard } from '../src/board/layout.ts'

const fieldsOf = (items: ReturnType<typeof menuFor>) => items.filter((i): i is MenuField => i.type === 'field')

function fixture() {
  let doc = camp(1, ['A', 'B'])
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '15:45', end: '16:30', label: 'Jeu' })
  return { doc, id }
}

test('the hours offer the rows’ span as five choices and their height as a number', () => {
  const { doc } = fixture()
  const items = menuFor(doc, { selected: [], pointing: 'axis', canPaste: false })
  const span = items.find((i): i is MenuSub => i.type === 'submenu')!
  const [height] = fieldsOf(items)
  assert.equal(span.label, 'Time per row')
  assert.deepEqual(span.items.map((i) => (i as MenuLeaf).label), ['10 min', '15 min', '20 min', '30 min', '1 h'])
  assert.deepEqual(span.items.map((i) => (i as MenuLeaf).checked), [false, true, false, false, false])
  assert.deepEqual(span.items.map((i) => (i as MenuLeaf).action), [10, 15, 20, 30, 60].map((value) => ({ kind: 'setting', setting: 'slot', value })))
  assert.deepEqual([height.label, height.unit], ['Row height', 'pt'])
  assert.notEqual(span.label, height.label)
})

test('a Track’s name offers its width, as it is drawn when none is set', () => {
  const { doc } = fixture()
  const target = { selected: [], pointing: 'track', canPaste: false, trackId: doc.tracks[1].id, measuredWidth: 15.04 } as const
  const [width] = fieldsOf(menuFor(doc, target))
  assert.deepEqual([width.label, width.unit, width.value], ['Column width', 'characters', 15])
  const set = createStore(doc, 'edit')
  set.setShape('trackWidth', 22, doc.tracks[1].id)
  assert.equal(fieldsOf(menuFor(set.doc, target))[0].value, 22)
})

test('the header’s corner offers the time column’s width, not a Track’s', () => {
  const { doc } = fixture()
  const target = { selected: [], pointing: 'corner', canPaste: false, measuredWidth: 8.04 } as const
  const [width] = fieldsOf(menuFor(doc, target))
  assert.deepEqual([width.label, width.unit, width.value], ['Time column width', 'characters', 8])
  assert.deepEqual(width.action, { kind: 'setting', setting: 'axisWidth', value: 8 })
  const set = createStore(doc, 'edit')
  assert.equal(set.setShape('axisWidth', 12), true)
  assert.equal(set.doc.view?.axisWidth, 12)
  assert.deepEqual(set.doc.tracks.map((t) => t.width), [undefined, undefined])
  assert.equal(fieldsOf(menuFor(set.doc, target))[0].value, 12)
  assert.equal(set.setShape('axisWidth', 1), false)
  assert.equal(set.undo(), true)
  assert.equal(set.doc.view?.axisWidth, undefined)
})

test('the grid and an empty slot are menus as before', () => {
  const { doc, id } = fixture()
  assert.ok(fieldsOf(menuFor(doc, { selected: [id], pointing: 'activity', canPaste: false })).length === 0)
  assert.ok(fieldsOf(menuFor(doc, { selected: [], pointing: 'slot', canPaste: false })).length === 0)
})

test('changing the span rewrites no activity, and draws the off-grid one at a fractional row', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.setShape('slot', 30), true)
  assert.deepEqual(store.doc.activities, doc.activities)
  assert.equal(store.doc.grid.slotMinutes, 30)
  const layout = layoutBoard(store.doc, SHOW)
  const box = layout.boxes.find((b) => b.activityId === id)!
  assert.equal(box.offset / layout.slotMinutes, 17.5)
  assert.deepEqual(validatePlanning(store.doc), { ok: true, problems: [] })
})

test('its next move snaps onto the new step', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  store.setShape('slot', 30)
  store.clickBoard({ activityId: id, column: 0 })
  store.moveSelection('down')
  assert.equal(store.doc.activities[0].start, '16:00')
  assert.equal(snapToStep(store.doc, 15 * 60 + 45), 16 * 60)
})

test('each change is one undo entry, and the same value is none', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.setShape('rowHeight', 16)
  store.setShape('trackWidth', 20, doc.tracks[0].id)
  store.setShape('trackWidth', 20, doc.tracks[0].id)
  store.undo()
  assert.equal(store.doc.tracks[0].width, undefined)
  assert.ok(store.doc.view?.rowHeight !== undefined)
  store.undo()
  assert.equal(store.canUndo, false)
  assert.deepEqual(store.doc, doc)
})

test('nothing is set in show mode, or to a value no board can have', () => {
  const { doc } = fixture()
  assert.equal(createStore(doc, 'show').setShape('slot', 30), false)
  const store = createStore(doc, 'edit')
  for (const bad of [0, -5, 5, 7.5, 25, 45, 120, NaN]) assert.equal(store.setShape('slot', bad), false, String(bad))
  assert.equal(store.setShape('rowHeight', 0), false)
  assert.equal(store.setShape('trackWidth', 1, doc.tracks[0].id), false)
  assert.equal(store.doc, doc)
})

test('the height round-trips through points without drift', () => {
  for (const pt of [6, 9.6, 13.5, 14, 18.5, 40]) {
    assert.equal(pointsOfEm(emOfPoints(pt)), pt, `${pt} pt`)
  }
  // a document holding the default height shows the row's printed size
  assert.equal(pointsOfEm(1.40625), 13.5)
  const { doc } = fixture()
  const shown = (d: typeof doc) => fieldsOf(menuFor(d, { selected: [], pointing: 'axis', canPaste: false }))[0].value
  assert.equal(shown(setRowHeight(doc, emOfPoints(14))), 14)
})

test('the numbers the menu shows for an unset height are the stylesheet’s own', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
  assert.ok(css.includes(`--row-height: calc(${DEFAULT_ROW_HEIGHT_EM} * var(--u));`), 'the default row height')
  assert.ok(css.includes(`--u: calc(${Math.round((POINTS_PER_EM / 0.75 / 16) * 1000) / 1000}rem * var(--zoom, 1));`), 'the board’s base font')
})

test('a grid that opens off the hour still labels its lines at an hour a row', () => {
  let doc = camp(1, ['A'])
  doc = { ...doc, grid: { startTime: '07:30', endTime: '12:30', slotMinutes: 60 } }
  const lines = layoutBoard(doc, SHOW).gridlines
  assert.ok(lines.length > 0 && lines.every((l) => l.hour))
})
