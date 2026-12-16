// The decision to offer synchronising — pure (sync spec, ticket 07, « The
// offer, and who is in sync »): when, once per arrival, and with which text.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { decideOffer, decodeStamp, encodeStamp, noMemory } from '../src/sync/offer.ts'
import type { PeerView, Stamp } from '../src/sync/offer.ts'

const peer = (actor: string, stamp: Partial<Stamp> = {}, name = 'Guest'): PeerView => ({
  actor, name, stamp: { h: 'other', o: 1000, ...stamp },
})
const me = (hash = 'mine', accepted = false) => ({ accepted, hash })

test('nobody else here: nothing is offered', () => {
  assert.equal(decideOffer(noMemory, { ...me(), peers: [] }).offer, null)
})

test('someone else with other content: the offer, naming nobody while they have not chosen a name', () => {
  const { offer } = decideOffer(noMemory, { ...me(), peers: [peer('x')] })
  assert.deepEqual(offer, { kind: 'present', named: [], unnamed: 1 })
})

test('someone who has accepted is named, with the time they opened the file', () => {
  const { offer } = decideOffer(noMemory, { ...me(), peers: [peer('x', { a: 2000, o: 1234 }, 'Léa')] })
  assert.deepEqual(offer, { kind: 'present', named: [{ name: 'Léa', openedAt: 1234 }], unnamed: 0 })
})

test('equal content asks nothing, and stays silent for the whole arrival even if they diverge later', () => {
  const first = decideOffer(noMemory, { ...me('same'), peers: [peer('x', { h: 'same' })] })
  assert.equal(first.offer, null)
  const later = decideOffer(first.memory, { ...me('same'), peers: [peer('x', { h: 'changed' })] })
  assert.equal(later.offer, null)
})

test('once they have left and come back it is a new arrival: it is judged again', () => {
  const first = decideOffer(noMemory, { ...me('same'), peers: [peer('x', { h: 'same' })] })
  const gone = decideOffer(first.memory, { ...me('same'), peers: [] })
  const back = decideOffer(gone.memory, { ...me('same'), peers: [peer('x', { h: 'changed' })] })
  assert.equal(back.offer?.kind, 'present')
})

test('the offer closes when the other leaves', () => {
  const asked = decideOffer(noMemory, { ...me(), peers: [peer('x')] })
  assert.ok(asked.offer)
  assert.equal(decideOffer(asked.memory, { ...me(), peers: [] }).offer, null)
})

test('a second person arriving while the question stands updates it, still one offer', () => {
  const one = decideOffer(noMemory, { ...me(), peers: [peer('x', { a: 5 }, 'Léa')] })
  const two = decideOffer(one.memory, { ...me(), peers: [peer('x', { a: 5 }, 'Léa'), peer('y')] })
  assert.deepEqual(two.offer, { kind: 'present', named: [{ name: 'Léa', openedAt: 1000 }], unnamed: 1 })
})

test('one who is equal does not count beside one who differs', () => {
  const { offer } = decideOffer(noMemory, { ...me('m'), peers: [peer('x', { h: 'm' }), peer('y', { a: 1 }, 'Tom')] })
  assert.deepEqual(offer, { kind: 'present', named: [{ name: 'Tom', openedAt: 1000 }], unnamed: 0 })
})

test('someone already synchronised is not asked about anyone', () => {
  assert.equal(decideOffer(noMemory, { ...me('m', true), peers: [peer('x')] }).offer, null)
})

test('a peer whose presence carries no stamp (an older build) is someone, unnamed', () => {
  const { offer } = decideOffer(noMemory, { ...me(), peers: [{ actor: 'old', name: 'Guest', stamp: null }] })
  assert.deepEqual(offer, { kind: 'present', named: [], unnamed: 1 })
})

test('the second text, the room\'s last 24 hours, is a seam: asked only when the caller says the journal differs and nobody is here', () => {
  assert.equal(decideOffer(noMemory, { ...me(), peers: [], journalDiffers: false }).offer, null)
  assert.deepEqual(decideOffer(noMemory, { ...me(), peers: [], journalDiffers: true }).offer, { kind: 'journal' })
  // someone present: the live text wins
  assert.equal(decideOffer(noMemory, { ...me(), peers: [peer('x')], journalDiffers: true }).offer?.kind, 'present')
})

test('a stamp round-trips, and rubbish decodes to nothing', () => {
  const stamp: Stamp = { h: 'abc', o: 5, a: 7, w: true }
  assert.deepEqual(decodeStamp(encodeStamp(stamp)), stamp)
  assert.equal(decodeStamp(''), null)
  assert.equal(decodeStamp('{"h":3}'), null)
  assert.equal(decodeStamp('not json'), null)
})
