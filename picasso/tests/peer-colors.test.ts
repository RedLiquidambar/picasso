// One colour per person, the same on every screen (sync, ticket 08).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PEER_PALETTE, assignColors, createColorBook } from '../src/sync/peer-colors.ts'
import type { Seat } from '../src/sync/peer-colors.ts'

const people = (n: number, prefix = 'actor'): Seat[] => Array.from({ length: n }, (_, i) => ({ actor: `${prefix}${i}x${(i * 7919).toString(36)}`, since: 1000 + i }))

test('everyone in a room of up to the palette has a colour of their own', () => {
  for (let n = 1; n <= PEER_PALETTE.length; n++) {
    for (const prefix of ['a', 'k3', 'zz-', 'room']) {
      const colors = assignColors(people(n, prefix))
      assert.equal(colors.size, n)
      assert.equal(new Set(colors.values()).size, n, `${n} people, prefix ${prefix}: a colour is shared`)
    }
  }
})

test('the palette is larger than the five people the relay counts one by one', () => {
  assert.ok(PEER_PALETTE.length >= 8)
  assert.equal(new Set(PEER_PALETTE).size, PEER_PALETTE.length)
})

test('the answer does not depend on the order the people are listed in', () => {
  const list = people(9)
  const forward = assignColors(list)
  const backward = assignColors([...list].reverse())
  for (const { actor } of list) assert.equal(forward.get(actor), backward.get(actor))
})

test('a newcomer never changes the colour of someone who was there before', () => {
  const list = people(6)
  const before = assignColors(list)
  const after = assignColors([...list, { actor: 'latecomer', since: 9999 }])
  for (const { actor } of list) assert.equal(after.get(actor), before.get(actor))
})

test('two people who hash to one colour are told apart by shifting the later one', () => {
  const wanted = new Map<string, string>()
  let pair: [string, string] | null = null
  for (let i = 0; i < 500 && pair === null; i++) {
    const solo = assignColors([{ actor: `p${i}` }]).get(`p${i}`)!
    const other = wanted.get(solo)
    if (other !== undefined) pair = [other, `p${i}`]
    else wanted.set(solo, `p${i}`)
  }
  assert.ok(pair, 'a collision exists among 500 ids')
  const [first, second] = pair
  const colors = assignColors([{ actor: first, since: 1 }, { actor: second, since: 2 }])
  assert.notEqual(colors.get(first), colors.get(second))
  assert.equal(colors.get(first), assignColors([{ actor: first }]).get(first), 'the earlier keeps the colour its hash gives')
})

test('a room larger than the palette repeats a colour rather than failing', () => {
  const colors = assignColors(people(PEER_PALETTE.length + 3))
  assert.equal(colors.size, PEER_PALETTE.length + 3)
  for (const c of colors.values()) assert.ok(PEER_PALETTE.includes(c))
})

test('the thirteenth person repeats a colour, and the twelve before keep theirs', () => {
  const list = people(13)
  const twelve = assignColors(list.slice(0, 12))
  const thirteen = assignColors(list)
  assert.equal(new Set(twelve.values()).size, 12)
  for (const p of list.slice(0, 12)) assert.equal(thirteen.get(p.actor), twelve.get(p.actor))
  assert.ok(PEER_PALETTE.includes(thirteen.get(list[12].actor)!))
  assert.equal(new Set(thirteen.values()).size, 12, 'one colour is worn by two people')
})

test('nobody who stays changes colour when someone leaves, even someone who had been shifted', () => {
  // five people who all hash to one slot would be shifted along; the first to leave frees a slot
  const book = createColorBook()
  const crowd = people(12)
  const before = book.assign(crowd)
  for (let leaver = 0; leaver < 12; leaver++) {
    const fresh = createColorBook()
    fresh.assign(crowd)
    const rest = crowd.filter((_, i) => i !== leaver)
    const after = fresh.assign(rest)
    for (const p of rest) assert.equal(after.get(p.actor), before.get(p.actor), `${p.actor} when ${crowd[leaver].actor} leaves`)
  }
  // and a returning person is a new arrival: served after those who stayed
  const again = book.assign(crowd.slice(1))
  assert.equal(again.size, 11)
  for (const p of crowd.slice(1)) assert.equal(again.get(p.actor), before.get(p.actor))
})

test('a colour freed by a departure goes to the next arrival, not to someone already here', () => {
  const book = createColorBook()
  const crowd = people(12)
  const before = book.assign(crowd)
  const freed = before.get(crowd[0].actor)!
  const rest = crowd.slice(1)
  book.assign(rest)
  const joined = book.assign([...rest, { actor: 'arrivant', since: 99999 }])
  assert.equal(joined.get('arrivant'), freed)
})

// ── contrast: WCAG 2 ratio, computed ──

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('every colour carries white words at 4.5 and shows as a ring at 3 on both boards', () => {
  for (const color of PEER_PALETTE) {
    assert.ok(ratio(color, '#ffffff') >= 4.5, `${color}: white words ${ratio(color, '#ffffff').toFixed(2)}`)
    for (const board of ['#ffffff', '#fbfaf7', '#1a1917']) {
      assert.ok(ratio(color, board) >= 3, `${color} on ${board}: ${ratio(color, board).toFixed(2)}`)
    }
  }
})
