// docs/format.md shows a complete document; this keeps it true. The rule
// in this repo is that the code wins, so when the model changes shape the
// example must follow — and this test is what says so, instead of a reader
// finding out months later.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { computeActivityPrefix, createPlanning, dateOfDay, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

const formatDoc = readFileSync(new URL('../../docs/format.md', import.meta.url), 'utf8')

/** The one ```json block of docs/format.md, parsed. */
function example(): Record<string, unknown> {
  const blocks = [...formatDoc.matchAll(/```json\n([\s\S]*?)```/g)]
  assert.equal(blocks.length, 1, 'docs/format.md should hold exactly one ```json example')
  return JSON.parse(blocks[0][1])
}

test('the example in docs/format.md is a document the model accepts', () => {
  assert.deepEqual(validatePlanning(example()), { ok: true, problems: [] })
})

test('the example in docs/format.md shows every field a new planning has', () => {
  const shown = Object.keys(example())
  for (const key of Object.keys(createPlanning('Camp', { dayCount: 1 }))) {
    assert.ok(shown.includes(key), `docs/format.md's example has no ${key}`)
  }
})

test('the numbers and dates docs/format.md writes out are the ones the model computes', () => {
  const doc = example() as unknown as PlanningDoc
  // prose wraps anywhere: read it as one line
  const prose = formatDoc.replace(/\s+/g, ' ')
  for (const activity of doc.activities) {
    const prefix = computeActivityPrefix(doc, activity.id)
    const shown = prefix === null ? `\`${activity.label}\`` : `${prefix} ${activity.label}`
    assert.ok(prose.includes(shown), `docs/format.md should say ${shown}`)
  }
  for (const day of doc.days) {
    const date = dateOfDay(doc, day.id)!
    assert.ok(prose.includes(`\`${date}\``), `docs/format.md should give the date ${date}`)
  }
})
