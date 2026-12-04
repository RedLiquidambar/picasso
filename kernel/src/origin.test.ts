// SPDX-License-Identifier: MIT
// Which origins may plant a dev override (net.ts, `sharedStorageOrigin`;
// backported from Bento #520). On file:// every local picasso shares one
// localStorage and one IndexedDB, so an override read from there is an override
// any other local file could have written.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { sharedStorageOrigin } from './net.ts'

/** Run `fn` with `location` and `self.origin` as given. */
function at<T>(location: { protocol: string; origin: string } | undefined, origin: string | undefined, fn: () => T): T {
  const g = globalThis as Record<string, unknown>
  const saved = { location: g.location, self: g.self }
  g.location = location
  g.self = origin === undefined ? undefined : { origin }
  try { return fn() } finally { g.location = saved.location; g.self = saved.self }
}

test('a file:// page shares its storage with every other local file', () => {
  assert.equal(at({ protocol: 'file:', origin: 'null' }, 'null', sharedStorageOrigin), true)
})

test('an opaque origin is treated the same way', () => {
  assert.equal(at({ protocol: 'https:', origin: 'null' }, 'null', sharedStorageOrigin), true)
})

test('a real origin has storage of its own', () => {
  assert.equal(at({ protocol: 'https:', origin: 'https://picasso.example' }, 'https://picasso.example', sharedStorageOrigin), false)
  assert.equal(at({ protocol: 'http:', origin: 'http://localhost:5173' }, 'http://localhost:5173', sharedStorageOrigin), false)
})
