// A header cell edited in place (spec: .scratch/picasso-header/, ticket 03):
// which cells are editable, what the session writes, Tab along the row, one
// undo entry per cell. Driven at the store, like the card's tests.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { CellSession } from '../src/cell.ts'
import type { CellTarget } from '../src/board/header.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { addHeaderField, addResponsible, addTeam } from '../src/model.ts'
import { camp } from './board-fixtures.ts'

function fixture() {
  let doc = camp(3, ['Loutres', 'Castors'], '2026-07-06')
  doc = addResponsible(doc, { abbrev: 'SOL', name: 'Soline Marchand' })
  doc = addResponsible(doc, { abbrev: 'SAM', name: 'Samuel Roy' })
  doc = addTeam(doc, { name: 'Lynx' })
  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'responsible' })
  doc = addHeaderField(doc, 'day', { name: 'Remarque', type: 'text' })
  doc = addHeaderField(doc, 'track', { name: 'Équipe', type: 'team' })
  const [d1, d2, d3] = doc.days.map((d) => d.id)
  const [loutres, castors] = doc.tracks.map((t) => t.id)
  const [soline, samuel] = doc.responsibles.map((r) => r.id)
  const [chef, remark] = doc.dayFields.map((f) => f.id)
  const [equipe] = doc.trackFields.map((f) => f.id)
  const [lynx] = doc.teams.map((t) => t.id)
  return { doc, d1, d2, d3, loutres, castors, soline, samuel, chef, remark, equipe, lynx }
}

const day = (fieldId: string, dayId: string): CellTarget => ({ kind: 'day', fieldId, dayId })
const type = (store: EditorStore, value: string) => store.cellPress({ kind: 'text', value })
const enter = (store: EditorStore) => store.cellPress({ kind: 'enter' })
const tab = (store: EditorStore, step: 1 | -1 = 1) => store.cellPress({ kind: 'tab', step })
const cell = (store: EditorStore) => store.cell as CellSession
const labels = (store: EditorStore) => (cell(store).suggestions ?? []).map((r) => r.label)
const open = (store: EditorStore, target: CellTarget) => { assert.ok(store.openCell(target)) }
const undos = (store: EditorStore) => { let n = 0; while (store.undo()) n++; return n }

test('the band says which cells can be edited, and a date cell is not one', () => {
  const { doc, d1, d2, chef, equipe, loutres, castors } = fixture()
  const rows = layoutBoard(doc, { mode: 'show' }).headerRows
  const by = (kind: string, label = '') => rows.find((r) => r.kind === kind && r.label === label)!
  assert.ok(by('date').cells.every((c) => c.edit === undefined))
  assert.deepEqual(by('track').cells.slice(0, 2).map((c) => c.edit), [
    { kind: 'track', trackId: loutres, column: 0 }, { kind: 'track', trackId: castors, column: 1 },
  ])
  assert.deepEqual(by('field', 'Chef de jour').cells.slice(0, 2).map((c) => c.edit), [day(chef, d1), day(chef, d2)])
  assert.deepEqual(by('field', 'Équipe').cells[1].edit, { kind: 'track-field', fieldId: equipe, dayId: d1, trackId: castors })
})

test('a cell opens in edit mode only, one at a time, and a date or a stranger is refused', () => {
  const { doc, d1, chef } = fixture()
  assert.equal(createStore(doc, 'show').openCell(day(chef, d1)), false)
  const store = createStore(doc, 'edit')
  assert.equal(store.openCell(day('nope', d1)), false)
  assert.equal(store.openCell(day(chef, 'nope')), false)
  open(store, day(chef, d1))
  assert.equal(store.openCell(day(chef, d1)), false)
  assert.equal(store.openEditor([]), false)
})

test('a text cell takes free text, trimmed, and clearing it removes the value', () => {
  const { doc, d1, remark } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(remark, d1))
  assert.equal(cell(store).suggestions, null)
  type(store, '  Veillée  ')
  type(store, '  Veillée feu  ')
  assert.equal(cell(store).suggestions, null)
  enter(store)
  assert.equal(store.cell, null)
  assert.deepEqual(store.doc.dayFields[1].content, { [d1]: 'Veillée feu' })
  open(store, day(remark, d1))
  assert.equal(cell(store).draft, 'Veillée feu')
  type(store, '   ')
  enter(store)
  assert.deepEqual(store.doc.dayFields[1].content, {})
})

test('a responsible cell takes an id through the list: opens on typing, Enter takes the first match', () => {
  const { doc, d1, chef, soline } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  assert.equal(cell(store).suggestions, null)
  type(store, 'so')
  assert.deepEqual(labels(store), ['Soline Marchand'])
  enter(store)
  assert.ok(store.cell, 'the first Enter chooses, as the card’s does')
  assert.equal(cell(store).suggestions, null)
  assert.equal(cell(store).draft, 'Soline Marchand')
  assert.deepEqual(store.doc.dayFields[0].content, {}, 'nothing is written before the cell commits')
  enter(store)
  assert.equal(store.cell, null)
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
})

test('Escape closes an open list, then abandons: nothing is written, nothing minted', () => {
  const { doc, d1, chef } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'Zoé')
  assert.deepEqual(labels(store), ['Zoé'])
  store.cellPress({ kind: 'escape' })
  assert.ok(store.cell)
  assert.equal(cell(store).suggestions, null)
  assert.equal(cell(store).draft, '')
  store.cellPress({ kind: 'escape' })
  assert.equal(store.cell, null)
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
})

test('a name matching nothing is minted on Enter, and only when the cell commits', () => {
  const { doc, d1, chef } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'Zoé Lenoir')
  enter(store)
  assert.equal(store.doc.responsibles.length, 2, 'chosen, not yet minted')
  enter(store)
  const zoe = store.doc.responsibles[2]
  assert.deepEqual([zoe.name, zoe.abbrev], ['Zoé Lenoir', ''])
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: zoe.id })
  assert.equal(undos(store), 1, 'the mint and the value are one entry')
  assert.equal(store.doc.responsibles.length, 2)
})

test('a short name is initials, a team is minted by name', () => {
  const { doc, d1, d2, chef, equipe, castors } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'ZL')
  enter(store); enter(store)
  assert.deepEqual([store.doc.responsibles[2].abbrev, store.doc.responsibles[2].name], ['ZL', ''])
  open(store, { kind: 'track-field', fieldId: equipe, dayId: d2, trackId: castors })
  type(store, 'Hérons')
  enter(store); enter(store)
  assert.equal(store.doc.teams[1].name, 'Hérons')
  assert.deepEqual(store.doc.trackFields[0].content, { [d2]: { [castors]: store.doc.teams[1].id } })
})

test('an emptied reference cell clears its value', () => {
  const { doc, d1, chef, soline } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'sol'); enter(store); enter(store)
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
  open(store, day(chef, d1))
  assert.equal(cell(store).draft, 'Soline Marchand')
  type(store, '')
  assert.equal(labels(store)[0], '', 'the « none » row leads an empty search')
  enter(store); enter(store)
  assert.deepEqual(store.doc.dayFields[0].content, {})
})

test('a cell left unchanged costs no undo entry', () => {
  const { doc, d1, chef } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  enter(store)
  assert.equal(store.cell, null)
  assert.equal(store.canUndo, false)
  open(store, day(chef, d1))
  type(store, 'sol'); enter(store); enter(store)
  open(store, day(chef, d1))
  enter(store)
  assert.equal(undos(store), 1)
})

test('a Track field’s value is per Day and per Track', () => {
  const { doc, d2, equipe, loutres, castors, lynx } = fixture()
  const store = createStore(doc, 'edit')
  open(store, { kind: 'track-field', fieldId: equipe, dayId: d2, trackId: loutres })
  type(store, 'ly'); enter(store); enter(store)
  assert.deepEqual(store.doc.trackFields[0].content, { [d2]: { [loutres]: lynx } })
  assert.equal(store.doc.trackFields[0].content[d2][castors], undefined)
})

test('a Track’s name is edited in place, for every Day, and may be emptied', () => {
  const { doc, loutres } = fixture()
  const store = createStore(doc, 'edit')
  open(store, { kind: 'track', trackId: loutres, column: 0 })
  assert.equal(cell(store).draft, 'Loutres')
  type(store, 'Otters')
  enter(store)
  assert.equal(store.doc.tracks[0].label, 'Otters')
  open(store, { kind: 'track', trackId: loutres, column: 0 })
  type(store, '')
  enter(store)
  assert.equal(store.doc.tracks[0].label, '')
  assert.equal(undos(store), 2)
})

test('Tab commits the cell and opens the same field on the next Day: one entry per cell', () => {
  const { doc, d1, d2, d3, chef, soline, samuel } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'sol')
  tab(store)
  assert.deepEqual(cell(store).target, day(chef, d2))
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
  type(store, 'sam')
  tab(store)
  assert.deepEqual(cell(store).target, day(chef, d3))
  tab(store, -1)
  assert.deepEqual(cell(store).target, day(chef, d2))
  assert.equal(cell(store).draft, 'Samuel Roy')
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline, [d2]: samuel })
  store.cellPress({ kind: 'escape' })
  assert.equal(undos(store), 2, 'two cells changed, two entries; the walk through the third cost none')
})

test('Tab stops at the row’s ends: leaving the band commits and closes', () => {
  const { doc, d1, d3, chef, soline } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'sol')
  tab(store, -1)
  assert.equal(store.cell, null)
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
  open(store, day(chef, d3))
  tab(store)
  assert.equal(store.cell, null)
})

test('Tab on a Track field walks the columns of its row, across Days', () => {
  const { doc, d1, d2, equipe, loutres, castors } = fixture()
  const store = createStore(doc, 'edit')
  open(store, { kind: 'track-field', fieldId: equipe, dayId: d1, trackId: castors })
  tab(store)
  assert.deepEqual(cell(store).target, { kind: 'track-field', fieldId: equipe, dayId: d2, trackId: loutres })
})

test('a click on a row of the list takes it, and closes the list', () => {
  const { doc, d1, chef } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'sol')
  store.cellPress({ kind: 'pick', index: 0 })
  assert.equal(cell(store).draft, 'Soline Marchand')
  assert.equal(cell(store).suggestions, null)
})

test('while a cell is open the board’s own verbs are inert, and leaving edit mode commits it', () => {
  const { doc, d1, chef, soline } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  assert.equal(store.undo(), false)
  assert.equal(store.setShape('slot', 30), false)
  type(store, 'sol')
  enter(store)
  store.setMode('show')
  assert.equal(store.cell, null)
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
})

test('commitCell writes what is typed, as a click away does; cancelCell puts it all back', () => {
  const { doc, d1, remark } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(remark, d1))
  type(store, 'a')
  store.cancelCell()
  assert.equal(store.doc, doc)
  open(store, day(remark, d1))
  type(store, 'b')
  store.commitCell()
  assert.deepEqual(store.doc.dayFields[1].content, { [d1]: 'b' })
})

test('Tab on a Track’s name walks the drawn cells, the same Track on the next Day included', () => {
  const { doc, loutres, castors } = fixture()
  const store = createStore(doc, 'edit')
  open(store, { kind: 'track', trackId: castors, column: 1 })
  tab(store)
  assert.deepEqual(cell(store).target, { kind: 'track', trackId: loutres, column: 2 })
  tab(store, -1)
  tab(store, -1)
  assert.deepEqual(cell(store).target, { kind: 'track', trackId: loutres, column: 0 })
  tab(store, -1)
  assert.equal(store.cell, null)
})

test('a click away from a reference cell takes what was typed as Tab would: the first match, or a minted name', () => {
  const { doc, d1, d2, chef, soline } = fixture()
  const store = createStore(doc, 'edit')
  open(store, day(chef, d1))
  type(store, 'so')
  store.commitCell()
  assert.deepEqual(store.doc.dayFields[0].content, { [d1]: soline })
  open(store, day(chef, d2))
  type(store, 'Zoé Lenoir')
  store.commitCell()
  assert.equal(store.doc.responsibles.at(-1)!.name, 'Zoé Lenoir')
  assert.deepEqual(store.doc.dayFields[0].content[d2], store.doc.responsibles.at(-1)!.id)
  // an opened and untouched cell, or one whose list was escaped, writes nothing
  open(store, day(chef, d1))
  type(store, 'zzz')
  store.cellPress({ kind: 'escape' })
  store.commitCell()
  assert.equal(undos(store), 2)
})
