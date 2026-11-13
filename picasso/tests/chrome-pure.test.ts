// The shell's pure parts: the glyph table and the names of undo steps.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { GLYPHS } from '../src/chrome/glyphs.ts'
import { commandGroups } from '../src/commands.ts'
import { describeStep } from '../src/steps.ts'
import { createStore } from '../src/store.ts'
import { addActivity, createPlanning, moveActivity, removeActivity, setActivityLabel, setSlotMinutes } from '../src/model.ts'

test('every icon the command table asks for has a glyph, drawn as strokes inside 16×16', () => {
  const names = new Set(commandGroups({ mode: 'edit', selected: 1 }).flatMap((g) => g.commands.map((c) => c.icon)))
  for (const name of names) assert.ok(GLYPHS[name]?.length > 0, name)
  assert.ok(GLYPHS.undo && GLYPHS.redo)
  for (const [name, paths] of Object.entries(GLYPHS)) {
    for (const d of paths) {
      assert.match(d, /^[MmLlHhVvCcSsQqAaZz0-9 .,-]+$/, `${name}: ${d}`)
      // an arc's flags are 0/1 and the rest are coordinates: all inside the box
      for (const n of d.match(/-?\d*\.?\d+/g) ?? []) assert.ok(Math.abs(Number(n)) <= 16, `${name}: ${d}`)
    }
  }
})

const camp = () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  return addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'Jeu' })
}

test('a step is named from what changed between its two documents', () => {
  const doc = camp()
  const id = doc.activities[0].id
  assert.deepEqual(describeStep(doc, { ...doc, title: 'Autre' }), { key: 'Rename the planning' })
  assert.deepEqual(describeStep(createPlanning('Camp', { dayCount: 1 }), doc), { key: 'Add an activity' })
  assert.deepEqual(describeStep(doc, removeActivity(doc, [id])), { key: 'Delete an activity' })
  assert.deepEqual(describeStep(doc, setActivityLabel(doc, [id], 'Veillée')), { key: 'Edit an activity' })
  assert.deepEqual(describeStep(doc, moveActivity(doc, id, { start: '11:00', end: '12:00' })), { key: 'Move or resize' })
  assert.deepEqual(describeStep(doc, setSlotMinutes(doc, 30)), { key: 'Change the planning' })
  let many = doc
  for (const label of ['a', 'b']) many = addActivity(many, { dayId: doc.days[0].id, start: '12:00', end: '13:00', label })
  assert.deepEqual(describeStep(doc, many), { key: 'Add {n} activities', n: 2 })
  assert.deepEqual(describeStep(many, doc), { key: 'Delete {n} activities', n: 2 })
})

test('the store names its next undo and redo, and renames the planning as one entry', () => {
  const store = createStore(camp(), 'edit')
  assert.equal(store.undoLabel, null)
  assert.equal(store.redoLabel, null)
  assert.equal(store.setTitle('  Camp d’été  '), true)
  assert.equal(store.doc.title, 'Camp d’été')
  assert.deepEqual(store.undoLabel, { key: 'Rename the planning' })
  assert.equal(store.dirty, true)
  store.undo()
  assert.equal(store.doc.title, 'Camp')
  assert.equal(store.undoLabel, null)
  assert.deepEqual(store.redoLabel, { key: 'Rename the planning' })
  // nothing to say, nothing to write: an empty or unchanged title is no entry
  assert.equal(store.setTitle('   '), false)
  assert.equal(store.setTitle('Camp'), false)
  assert.equal(store.canUndo, false)
  // and a reader cannot rename what they only read
  const reading = createStore(camp(), 'show')
  assert.equal(reading.setTitle('Autre'), false)
  assert.equal(reading.doc.title, 'Camp')
})

test('showing and hiding a bloc is one undo entry each, dirties the file, and keeps its place', () => {
  const store = createStore(camp(), 'edit')
  assert.equal(store.setBlockShown('notes', true), true)
  assert.equal(store.dirty, true)
  assert.equal(store.setBlockShown('notes', true), false)
  assert.equal(store.setBlockShown('legend', false), true)
  assert.deepEqual(store.doc.view?.blocks, { notes: { show: true }, legend: { show: false } })
  store.undo()
  assert.deepEqual(store.doc.view?.blocks, { notes: { show: true } })
  store.undo()
  assert.equal(store.doc.view, undefined)
  assert.equal(store.dirty, false)
  // reading cannot arrange the planning
  assert.equal(createStore(camp(), 'show').setBlockShown('notes', true), false)
})

test('a step’s name is kept while its two documents are the same objects', () => {
  const store = createStore(camp(), 'edit')
  store.setTitle('Autre')
  const first = store.undoLabel
  assert.equal(store.undoLabel, first)
  store.setTitle('Encore')
  assert.deepEqual(store.undoLabel, { key: 'Rename the planning' })
})
