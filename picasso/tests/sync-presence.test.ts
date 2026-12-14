// Presence only, and the format that must match (sync spec, ticket 05).
// Driven through the room of replicas: real stores, the real session, the real
// adapter and gate, and a network that shows every frame it carried.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { camp, place } from './board-fixtures.ts'
import { content, createRoom, select } from './sync-rig.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  const [next, id] = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  doc = next
  return { doc, id }
}

const kindsSent = (sent: string[]) => new Set(sent.map((s) => (JSON.parse(s) as { t: string }).t))

test('two replicas that have only opened are aware of each other and exchange no document', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 11, { accepted: [false, false] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  assert.equal(a.sync.session.peers().length, 1)
  assert.equal(b.sync.session.peers().length, 1)
  assert.notEqual(content(a.store.doc), content(b.store.doc))
  // nothing but presence went out of either
  for (const kind of kindsSent(room.net.sent)) assert.ok(['hello', 'p', 'bye'].includes(kind), kind)
})

test('operations from a peer who has accepted are ignored until I accept, then they arrive', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 12, { accepted: [true, false] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  assert.notEqual(content(b.store.doc), content(a.store.doc))
  b.sync.gate.accept()
  await room.converge()
  assert.equal(content(b.store.doc), content(a.store.doc))
})

test('my own edits stay with me until I accept', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 13, { accepted: [false, true] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  assert.notEqual(content(b.store.doc), content(a.store.doc))
  assert.ok(!kindsSent(room.net.sent).has('ops'))
})

test('two replicas at different format versions exchange nothing, and the older is told to update', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 14, { formats: [3, 4] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  select(b.store, id)
  b.store.resizeSelection('end', 'down')
  await room.converge()
  assert.notEqual(content(a.store.doc), content(b.store.doc))
  assert.equal(a.sync.session.peers().length, 0)
  assert.equal(b.sync.session.peers().length, 0)
  assert.equal(a.sync.gate.mismatch(), 'update-me')
  assert.equal(b.sync.gate.mismatch(), 'update-them')
})

test('a peer from a build that does not say its format is not heard either', async () => {
  const { doc } = sample()
  const room = createRoom(1, doc, 15)
  const [a] = room.replicas
  const heard = a.sync.gate.inbound({ t: 'p', a: 'old-build', p: { name: 'x', color: '', slide: '', sel: [] }, pv: 2 })
  assert.equal(heard, false)
  assert.equal(a.sync.gate.mismatch(), 'update-them')
  // and it leaves: nothing to say any more
  a.sync.gate.inbound({ t: 'bye', a: 'old-build' })
  assert.equal(a.sync.gate.mismatch(), 'none')
})

test('the hello a session sends while it is being built is not taken for an incompatibility, nor for a document', async () => {
  // It leaves before the gate can stamp it: no `fv`. A peer hears it, then the
  // stamped hello the adapter sends straight after installing the gate.
  const { doc } = sample()
  const room = createRoom(1, doc, 16)
  const [a] = room.replicas
  const unstamped = { t: 'hello' as const, a: 'newcomer', vv: {}, p: { name: 'x', color: '', slide: '', sel: [] }, pv: 2 }
  assert.equal(a.sync.gate.inbound(unstamped), false)
  assert.equal(a.sync.gate.inbound({ ...unstamped, fv: a.sync.gate.formatVersion }), true)
  assert.equal(a.sync.gate.mismatch(), 'none')
  assert.equal(a.sync.session.peers().length, 0, 'nothing was delivered by the first frame itself')
})
