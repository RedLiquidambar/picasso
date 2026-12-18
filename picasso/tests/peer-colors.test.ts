// One colour per person on this screen (sync, ticket 08).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PEER_PALETTE, contrast, createColorBook, inkFor } from '../src/sync/peer-colors.ts'
import type { Seat } from '../src/sync/peer-colors.ts'

const people = (n: number): Seat[] => Array.from({ length: n }, (_, i) => ({ actor: `actor${i}`, since: 1000 + i }))

test('everyone in a room of up to twelve has a colour of their own, in the order of arrival', () => {
  for (let n = 1; n <= PEER_PALETTE.length; n++) {
    const colors = createColorBook().assign(people(n))
    assert.deepEqual([...colors.values()], PEER_PALETTE.slice(0, n))
  }
})

test('nobody changes colour when someone leaves, and the place goes to the next arrival', () => {
  const book = createColorBook()
  const crowd = people(5)
  const before = book.assign(crowd)
  const after = book.assign(crowd.filter((_, i) => i !== 1))
  for (const p of crowd.filter((_, i) => i !== 1)) assert.equal(after.get(p.actor), before.get(p.actor))
  const joined = book.assign([...crowd.filter((_, i) => i !== 1), { actor: 'arrivant', since: 9999 }])
  assert.equal(joined.get('arrivant'), before.get(crowd[1].actor))
})

test('from the thirteenth person on the colours repeat, and the twelve before keep theirs', () => {
  const book = createColorBook()
  const twelve = book.assign(people(12))
  const colors = book.assign(people(14))
  for (const [actor, color] of twelve) assert.equal(colors.get(actor), color)
  assert.equal(colors.get('actor12'), PEER_PALETTE[0])
  assert.equal(colors.get('actor13'), PEER_PALETTE[1])
})

// ── the palette itself ──

const rgbOf = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** CIE Lab of `#rrggbb` (D65), to measure how different two colours look. */
const lab = (hex: string): number[] => {
  const [r, g, b] = rgbOf(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const distance = (a: string, b: string): number => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))
const saturation = (hex: string): number => {
  const [r, g, b] = rgbOf(hex)
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255
}

test('every colour is vivid: no grey anywhere in the list', () => {
  for (const color of PEER_PALETTE) assert.ok(saturation(color) >= 0.4, `${color} is greyish`)
})

test('every pair of colours is told apart, and the first three people are far apart', () => {
  for (let i = 0; i < PEER_PALETTE.length; i++) {
    for (let j = i + 1; j < PEER_PALETTE.length; j++) {
      assert.ok(distance(PEER_PALETTE[i], PEER_PALETTE[j]) >= 15, `${PEER_PALETTE[i]} and ${PEER_PALETTE[j]}: ${distance(PEER_PALETTE[i], PEER_PALETTE[j]).toFixed(1)}`)
    }
  }
  const [a, b, c] = PEER_PALETTE
  for (const [x, y] of [[a, b], [a, c], [b, c]]) assert.ok(distance(x, y) >= 60, `${x} and ${y} are too alike for the first three`)
  // and each seat is far from the one handed out just before it
  for (let i = 1; i < PEER_PALETTE.length; i++) assert.ok(distance(PEER_PALETTE[i - 1], PEER_PALETTE[i]) >= 40, `seats ${i - 1} and ${i}`)
})

// ── contrast: WCAG 2 ratio, computed ──

test('words in a bubble read at 4.5 in the ink chosen for each colour, and each shows as a ring at 3 on every board', () => {
  for (const color of PEER_PALETTE) {
    const ink = inkFor(color)
    assert.ok(contrast(color, ink) >= 4.5, `${color} with ${ink}: ${contrast(color, ink).toFixed(2)}`)
    for (const board of ['#ffffff', '#fbfaf7', '#1a1917']) {
      assert.ok(contrast(color, board) >= 3, `${color} on ${board}: ${contrast(color, board).toFixed(2)}`)
    }
  }
})

test('the ink is the one of the two that reads better', () => {
  assert.equal(inkFor('#ffff00'), '#000000')
  assert.equal(inkFor('#000080'), '#ffffff')
  assert.equal(inkFor('#ffffff'), '#000000')
  assert.equal(inkFor('#000000'), '#ffffff')
})
