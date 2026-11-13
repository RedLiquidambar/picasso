// The gate in front of Édition as a pure function of (timestamp, now, 21
// days), driven by a plain Map and an injected clock (ruban slice, ticket 05).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { GATE_DAYS, copyTitle, editedKey, lastEdited, needsGate, rememberEdit } from '../src/gate.ts'
import type { ModeMemory } from '../src/mode.ts'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 13, 12)

function memory(): ModeMemory & { seen: Map<string, string> } {
  const seen = new Map<string, string>()
  return { seen, get: (key) => seen.get(key) ?? null, set: (key, value) => { seen.set(key, value) } }
}

test('a document never edited here asks', () => {
  assert.equal(needsGate(memory(), 'camp-ete', NOW), true)
})

test('edited yesterday: no question; at 20 days: none; at 21: asks; at 22: asks', () => {
  const m = memory()
  for (const [ago, asks] of [[1, false], [20, false], [20.99, false], [21, true], [22, true]] as const) {
    rememberEdit(m, 'camp-ete', NOW - ago * DAY)
    assert.equal(needsGate(m, 'camp-ete', NOW), asks, `${ago} days`)
  }
  assert.equal(GATE_DAYS, 21)
})

test('what was remembered is the last edit of THAT document only', () => {
  const m = memory()
  rememberEdit(m, 'camp-ete', NOW)
  assert.equal(needsGate(m, 'camp-ete', NOW), false)
  assert.equal(needsGate(m, 'camp-paques', NOW), true)
  assert.deepEqual([...m.seen.keys()], [editedKey('camp-ete')])
  assert.ok(editedKey('camp-ete').includes('camp-ete'))
  assert.equal(lastEdited(m, 'camp-ete'), NOW)
})

test('no storage at all, or a value that is not a time, asks rather than guesses', () => {
  const none: ModeMemory = { get: () => null, set: () => {} }
  assert.equal(needsGate(none, 'camp-ete', NOW), true)
  const m = memory()
  for (const junk of ['', ' ', 'edit', 'NaN', 'yesterday']) {
    m.seen.set(editedKey('camp-ete'), junk)
    assert.equal(lastEdited(m, 'camp-ete'), null, JSON.stringify(junk))
    assert.equal(needsGate(m, 'camp-ete', NOW), true, JSON.stringify(junk))
  }
})

test('a clock set back does not ask', () => {
  const m = memory()
  rememberEdit(m, 'camp-ete', NOW + 5 * DAY)
  assert.equal(needsGate(m, 'camp-ete', NOW), false)
})

test('a copy is offered under the title with the suffix, once', () => {
  assert.equal(copyTitle('Camp d’été', '(copie)'), 'Camp d’été (copie)')
  assert.equal(copyTitle('Camp d’été (copie)', '(copie)'), 'Camp d’été (copie)')
})
