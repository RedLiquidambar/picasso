// Saying yes: adopting the room's state (sync spec, ticket 07; stories 15-17,
// 23). Driven through the room of replicas: real stores, sessions and adapters
// on a fake network, a replica that has not accepted holds a DIFFERENT file of
// the same picasso, and `join()` is what the dialog's « yes » calls.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { camp, place } from './board-fixtures.ts'
import { content, createRoom, select } from './sync-rig.ts'
import type { PlanningDoc } from '../src/model.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  const [next, id] = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  doc = next
  return { doc, id }
}

test('saying yes with someone synchronised: I take their state, mine goes to onAdopted, and from then on changes flow both ways', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 21, { accepted: [true, false] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  b.store.setTitle('Mon propre titre')
  const mine = b.store.doc
  const adopted: PlanningDoc[] = []
  b.sync.onAdopted((previous) => adopted.push(previous))
  await room.converge()
  assert.notEqual(content(a.store.doc), content(b.store.doc))

  b.sync.join()
  assert.equal(b.sync.adopting, true)
  await room.converge()
  assert.equal(b.sync.adopting, false)
  assert.equal(content(b.store.doc), content(a.store.doc))
  assert.equal(adopted.length, 1)
  assert.equal(adopted[0], mine)

  // both ways, from then on
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  assert.equal(content(b.store.doc), content(a.store.doc))
  select(b.store, id)
  b.store.moveSelection('up')
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('adopting does not make the room hear what I did before I said yes', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 22, { accepted: [true, false] })
  const [a, b] = room.replicas
  select(b.store, id)
  b.store.moveSelection('down')
  b.store.setTitle('Titre avant le oui')
  await room.converge() // the two have met: the dialog would be on screen
  b.sync.join()
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.equal(a.store.doc.title, doc.title)
})

test('saying yes to a room whose state equals mine adopts silently: nothing goes to the history', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 23, { accepted: [true, false] })
  const [, b] = room.replicas
  const adopted: PlanningDoc[] = []
  b.sync.onAdopted((previous) => adopted.push(previous))
  b.sync.join()
  await room.converge()
  assert.equal(adopted.length, 0)
})

test('saying yes with nobody synchronised keeps my file, and the next to say yes adopts it', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 24, { accepted: [false, false] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  a.sync.join()
  assert.equal(a.sync.adopting, false)
  await room.converge()
  assert.notEqual(content(b.store.doc), content(a.store.doc)) // b has not said yes
  b.sync.join()
  assert.equal(b.sync.adopting, true)
  await room.converge()
  assert.equal(content(b.store.doc), content(a.store.doc))
})

test('two who say yes at the same moment, each with different files, end on one document', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 25, { accepted: [false, false] })
  const [a, b] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  b.store.setTitle('Autre version')
  await room.converge()
  a.sync.join()
  b.sync.join() // before either has heard the other's yes
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.equal(a.sync.adopting || b.sync.adopting, false)
  select(a.store, id)
  a.store.moveSelection('down')
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
})

test('a third person who has not said yes is untouched, and the two who did stay together', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 26, { accepted: [true, false, false] })
  const [a, b, c] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  const untouched = content(c.store.doc)
  b.sync.join()
  await room.converge()
  assert.equal(content(b.store.doc), content(a.store.doc))
  select(b.store, id)
  b.store.moveSelection('up')
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.equal(content(c.store.doc), untouched)
})

test('the person I was to adopt from leaves before handing the state over: I am not left waiting, my file stays mine', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 28, { accepted: [true, false] })
  const [a, b] = room.replicas
  await room.converge()
  b.sync.join()
  assert.equal(b.sync.adopting, true)
  a.sync.farewell()
  a.sync.leave() // says goodbye and stops answering
  await room.net.quiet(() => Promise.resolve())
  assert.equal(b.sync.adopting, false)
  const before = room.net.sent.length
  select(b.store, id)
  b.store.moveSelection('down')
  b.sync.flush()
  assert.ok(room.net.sent.slice(before).some((s) => (JSON.parse(s) as { t: string }).t === 'ops'), 'what I do now is sent again')
})

test('someone who answered yes and is waiting is not asked for the room by another waiter: a waiting replica hands nothing over', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 27, { accepted: [true, false, false] })
  const [a, b, c] = room.replicas
  select(a.store, id)
  a.store.moveSelection('down')
  b.sync.join()
  c.sync.join()
  await room.converge()
  assert.equal(content(b.store.doc), content(a.store.doc))
  assert.equal(content(c.store.doc), content(a.store.doc))
})
