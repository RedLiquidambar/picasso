// What the app says and whether it may fade (ruban slice, ticket 04): the
// choice is data, made once.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { TRANSIENT_MS, saveFailure, saveMessage } from '../src/messages.ts'

test('a save that worked fades; one that downloaded or failed waits to be read', () => {
  assert.deepEqual(saveMessage('saved'), { key: 'Saved', persistent: false })
  assert.deepEqual(saveMessage('saved-as'), { key: 'Saved', persistent: false })
  assert.equal(saveMessage('downloaded').persistent, true)
  assert.equal(saveMessage('cancelled').persistent, false)
  const failed = saveFailure(new Error('disk full'))
  assert.equal(failed.persistent, true)
  assert.match(failed.params!.error, /disk full/)
})

test('a transient message stays five seconds', () => {
  assert.equal(TRANSIENT_MS, 5000)
})
