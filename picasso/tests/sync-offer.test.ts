// The decision to offer synchronising — pure (sync spec, ticket 07, « The
// offer, and who is in sync »): when, once per arrival, and with which text.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { decideOffer, decodeStamp, encodeStamp, noMemory } from '../src/sync/offer.ts'
import type { PeerView, Stamp } from '../src/sync/offer.ts'

const peer = (actor: string, stamp: Partial<Stamp> = {}, name = 'Guest'): PeerView => ({
  actor, name, stamp: { h: 'other', o: 1000, ...stamp },
})
const me = (hash = 'mine', accepted = false) => ({ accepted, hash, mode: 'show' as 'show' | 'edit' })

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

// ── the state rule: in Édition anyone present asks, in Lecture only a different file (decision 502) ──

const same = (actor: string) => peer(actor, { h: 'same' })

test('identical content in Lecture asks nothing; in Édition it asks', () => {
  assert.equal(decideOffer(noMemory, { ...me('same'), peers: [same('x')] }).offer, null)
  assert.deepEqual(decideOffer(noMemory, { ...me('same'), peers: [same('x')], mode: 'edit' }).offer, { kind: 'present', named: [], unnamed: 1 })
})

test('the switch from Lecture to Édition asks about those already here, and going back withdraws it', () => {
  const a = decideOffer(noMemory, { ...me('same'), peers: [same('x')] })
  const b = decideOffer(a.memory, { ...me('same'), peers: [same('x')], mode: 'edit' })
  assert.ok(b.offer)
  const c = decideOffer(b.memory, { ...me('same'), peers: [same('x')] })
  assert.equal(c.offer, null)
  assert.ok(decideOffer(c.memory, { ...me('same'), peers: [same('x')], mode: 'edit' }).offer)
})

test('someone who arrives while I am already in Édition, identical or not, is asked about', () => {
  const alone = decideOffer(noMemory, { ...me('same'), peers: [], mode: 'edit' })
  assert.ok(decideOffer(alone.memory, { ...me('same'), peers: [same('x')], mode: 'edit' }).offer)
  // and both opening in Édition ask each other
  assert.ok(decideOffer(noMemory, { ...me('same'), peers: [same('x')], mode: 'edit' }).offer)
})

test('the one asked about leaves: closed; they come back, it is a new arrival and asks again', () => {
  const peers = [same('x')]
  const a = decideOffer(noMemory, { ...me('same'), peers, mode: 'edit' })
  const gone = decideOffer(a.memory, { ...me('same'), peers: [], mode: 'edit' })
  assert.equal(gone.offer, null)
  assert.ok(decideOffer(gone.memory, { ...me('same'), peers, mode: 'edit' }).offer)
})

test('someone already synchronised is never asked, in either mode', () => {
  assert.equal(decideOffer(noMemory, { ...me('same', true), peers: [same('x')] }).offer, null)
  assert.equal(decideOffer(noMemory, { ...me('same', true), peers: [same('x')], mode: 'edit' }).offer, null)
})

test('a stamp round-trips, and rubbish decodes to nothing', () => {
  const stamp: Stamp = { h: 'abc', o: 5, a: 7, w: true }
  assert.deepEqual(decodeStamp(encodeStamp(stamp)), stamp)
  assert.equal(decodeStamp(''), null)
  assert.equal(decodeStamp('{"h":3}'), null)
  assert.equal(decodeStamp('not json'), null)
})
