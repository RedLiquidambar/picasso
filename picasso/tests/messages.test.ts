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

import { boardNotices } from '../src/messages.ts'

const say = (key: string, params: Record<string, string> = {}) =>
  key.replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? '')
const outside = (label: string, dayOrdinal = 9) =>
  ({ dayOrdinal, trackLabel: '2B', start: '06:30', end: '07:15', number: null, label }) as never

test('what the grid cannot show becomes persistent messages, worded with the activities to look for', () => {
  const none = boardNotices({ outOfBounds: [], days: [{ ordinal: 1, columnCount: 2 }] }, say)
  assert.deepEqual(none, [])
  const one = boardNotices({ outOfBounds: [outside('Réveil')], days: [] }, say)
  assert.equal(one.length, 1)
  assert.equal(one[0].persistent, true)
  assert.equal(one[0].key, 'One activity falls outside the board’s hours and is not fully shown:')
  assert.deepEqual(one[0].details, ['Day 9 2B · 06:30–07:15 · Réveil'])
  const two = boardNotices({ outOfBounds: [outside('A'), outside('B')], days: [] }, say)
  assert.deepEqual(two[0].params, { n: '2' })
  assert.equal(two[0].details?.length, 2)
  const empty = boardNotices({ outOfBounds: [], days: [{ ordinal: 3, columnCount: 0 }] }, say)
  assert.deepEqual(empty.map((m) => [m.key, m.params, m.persistent]), [
    ['{day} shows no timeline, so nothing on it is visible.', { day: 'Day 3' }, true],
  ])
})

import { hoursRefusal } from '../src/messages.ts'

test('a refused change of hours fades: the dialog keeps its own live count', () => {
  for (const problem of [{ kind: 'outside', n: 1 }, { kind: 'outside', n: 3 }, { kind: 'too-short' }, { kind: 'too-long' }, { kind: 'format' }] as const) {
    assert.equal(hoursRefusal(problem).persistent, false, problem.kind)
  }
})

import { mergeMessage, usageKey } from '../src/messages.ts'

test('a merge names both entries and how many activities moved; a count is never blank', () => {
  assert.deepEqual(mergeMessage('Lynxs', 'Lynx', 14), {
    key: '“{loser}” merged into “{winner}” — {n} activities reassigned',
    params: { loser: 'Lynxs', winner: 'Lynx', n: '14' }, persistent: false,
  })
  assert.match(mergeMessage('a', 'b', 1).key, /1 activity reassigned/)
  assert.equal(usageKey(0), '{n} activity')
  assert.equal(usageKey(1), '{n} activity')
  assert.equal(usageKey(2), '{n} activities')
})
