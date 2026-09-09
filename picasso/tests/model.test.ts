// Black-box tests for the picasso/planning document model — the one seam
// everything downstream depends on (spec: .scratch/picasso-document-model/).
// Public API only: plain data in, plain data out, nothing to mock.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createEmptyPlanning } from '../src/model.ts'

test('createEmptyPlanning returns a picasso/planning envelope', () => {
  const doc = createEmptyPlanning('Camp d’été 2026')
  assert.equal(doc.title, 'Camp d’été 2026')
  assert.equal(doc.format, 'picasso/planning')
  assert.equal(doc.version, 1)
  assert.match(doc.docId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  // `modified` is a parseable timestamp
  assert.ok(Number.isFinite(Date.parse(doc.modified)))
})

test('an empty planning starts with a default grid and empty collections', () => {
  const doc = createEmptyPlanning('WE de juin')
  // grid bounds and drag snap step from docs/format.md's draft
  assert.equal(doc.grid.startTime, '07:00')
  assert.equal(doc.grid.endTime, '23:00')
  assert.equal(doc.grid.slotMinutes, 15)
  assert.deepEqual(doc.grid.days, [])
  assert.deepEqual(doc.activities, [])
  assert.deepEqual(doc.categories, [])
  assert.deepEqual(doc.library, [])
  assert.deepEqual(doc.responsibles, [])
})

test('every created planning gets a fresh docId', () => {
  const a = createEmptyPlanning('Un')
  const b = createEmptyPlanning('Deux')
  assert.notEqual(a.docId, b.docId)
})

test('a planning round-trips through JSON unchanged', () => {
  const doc = createEmptyPlanning('Camp')
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc)
})
