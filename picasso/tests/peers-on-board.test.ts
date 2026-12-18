// Who carries which ring and bubble, as data (sync, ticket 08; stories 57-63).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { peersOnBoard } from '../src/sync/peers-on-board.ts'
import type { PresentPerson } from '../src/sync/peers-on-board.ts'

const order = ['a1', 'a2', 'a3', 'a4', 'a5']
const person = (actor: string, sel: string[], extra: Partial<PresentPerson> = {}): PresentPerson =>
  ({ actor, name: `Nom ${actor}`, since: 100, sel, ...extra })

test('an activity a colleague has selected wears a ring in their colour and a bubble with their name', () => {
  const { boxes, people } = peersOnBoard([person('lea', ['a2'])], order)
  const mark = boxes.get('a2')!
  assert.equal(mark.rings.length, 1)
  assert.equal(mark.rings[0].color, people[0].color)
  assert.deepEqual(mark.bubbles.map((b) => b.name), ['Nom lea'])
  assert.equal(boxes.size, 1)
})

test('a many-activity selection rings every box but carries its bubble on the first in reading order only', () => {
  // listed out of order on purpose: the order that counts is the board's
  const { boxes } = peersOnBoard([person('lea', ['a4', 'a2', 'a3'])], order)
  assert.deepEqual([...boxes.keys()].sort(), ['a2', 'a3', 'a4'])
  assert.equal(boxes.get('a2')!.bubbles.length, 1)
  assert.equal(boxes.get('a3')!.bubbles.length, 0)
  assert.equal(boxes.get('a4')!.bubbles.length, 0)
  for (const id of ['a2', 'a3', 'a4']) assert.equal(boxes.get(id)!.rings.length, 1)
})

test('two people on one activity stack their bubbles, earliest first, whatever order they are listed in', () => {
  const lea = person('lea', ['a1'], { since: 200 })
  const tom = person('tom', ['a1'], { since: 100 })
  for (const list of [[lea, tom], [tom, lea]]) {
    const { boxes } = peersOnBoard(list, order)
    assert.deepEqual(boxes.get('a1')!.bubbles.map((b) => b.actor), ['tom', 'lea'])
    assert.deepEqual(boxes.get('a1')!.rings.map((r) => r.actor), ['tom', 'lea'])
  }
})

test('people who opened at the same moment are stacked by actor, so the answer is total', () => {
  const { boxes } = peersOnBoard([person('b', ['a1']), person('a', ['a1'])], order)
  assert.deepEqual(boxes.get('a1')!.bubbles.map((b) => b.actor), ['a', 'b'])
})

test('a bubble goes to the first box that is on the board: a deleted one is skipped', () => {
  const { boxes } = peersOnBoard([person('lea', ['gone', 'a3', 'a5'])], order)
  assert.equal(boxes.has('gone'), false)
  assert.equal(boxes.get('a3')!.bubbles.length, 1)
  assert.equal(boxes.get('a5')!.bubbles.length, 0)
})

test('a selection of nothing on the board carries nothing', () => {
  assert.equal(peersOnBoard([person('lea', ['gone'])], order).boxes.size, 0)
  assert.equal(peersOnBoard([person('lea', [])], order).boxes.size, 0)
})

test("my own selection is not rung in a colleague's colour, but I am in the list, first", () => {
  const { boxes, people } = peersOnBoard([person('tom', ['a1'], { since: 1 }), person('moi', ['a2'], { me: true, since: 50 })], order)
  assert.equal(boxes.has('a2'), false)
  assert.deepEqual(people.map((p) => [p.actor, p.me]), [['moi', true], ['tom', false]])
})

test('the list carries the away flag, and a person away still carries their ring', () => {
  const { boxes, people } = peersOnBoard([person('lea', ['a1'], { away: true }), person('tom', [])], order)
  assert.equal(people.find((p) => p.actor === 'lea')!.away, true)
  assert.equal(people.find((p) => p.actor === 'tom')!.away, false)
  assert.equal(boxes.get('a1')!.rings.length, 1)
})

test('two people never share a colour, in a room as large as the palette', () => {
  const crowd = Array.from({ length: 12 }, (_, i) => person(`actor-${i}-${i * 31}`, [`a${(i % 5) + 1}`], { since: i }))
  const { people } = peersOnBoard(crowd, order)
  assert.equal(new Set(people.map((p) => p.color)).size, 12)
})
