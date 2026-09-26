// docs/format.md shows a complete document; this keeps it true. The rule
// in this repo is that the code wins, so when the model changes shape the
// example must follow — and this test is what says so, instead of a reader
// finding out months later.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { createPlanning, validatePlanning } from '../src/model.ts'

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
