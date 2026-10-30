// Black-box tests for the remembered zoom (spec: .scratch/picasso-grid-shape/,
// ticket 02): a plain Map stands in for the reader's storage.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { clampZoom, openingZoom, rememberZoom, zoomKey } from '../src/zoom.ts'

const memoryOf = (entries: Record<string, string> = {}) => {
  const map = new Map(Object.entries(entries))
  return { get: (key: string) => map.get(key) ?? null, set: (key: string, value: string) => void map.set(key, value) }
}

test('with nothing remembered the board opens at 100%', () => {
  assert.equal(openingZoom(memoryOf()), 100)
})

test('a zoom survives a reopening', () => {
  const memory = memoryOf()
  rememberZoom(memory, 150)
  assert.equal(openingZoom(memory), 150)
})

test('a hand-written or nonsensical value reads as 100%', () => {
  for (const bad of ['', 'big', 'NaN', 'Infinity', ' ']) {
    assert.equal(openingZoom(memoryOf({ [zoomKey]: bad })), 100, bad)
  }
})

test('the zoom runs from 20% to 300% in steps of 10%, and never to zero', () => {
  assert.deepEqual([clampZoom(0), clampZoom(-50), clampZoom(19), clampZoom(1000)], [20, 20, 20, 300])
  assert.deepEqual([clampZoom(104), clampZoom(105), clampZoom(250)], [100, 110, 250])
  assert.equal(openingZoom(memoryOf({ [zoomKey]: '0' })), 20)
})
