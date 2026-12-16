// Undo by rebasing the stacks (sync spec, ticket 04): with others present,
// Ctrl+Z undoes what I did and nothing anyone else did. Driven through the
// room of replicas.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { camp, place } from './board-fixtures.ts'
import { stacksOf } from '../src/store.ts'
import { content, createRoom, select } from './sync-rig.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('montage', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  put('bois', { dayId: day1, trackId: loutres, start: '10:00', end: '11:00', label: 'Bois' })
  return { doc, id }
}

const act = (store: { doc: { activities: { id: string }[] } }, id: string) =>
  store.doc.activities.find((a) => a.id === id) as { start: string; end: string; dayId: string } | undefined

test('after a remote edit, undo leaves the remote edit and reverses only mine', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 40)
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.moveSelection('down')
  a.sync.flush()
  b.store.setTitle('Camp des Loutres')
  b.sync.flush()
  await room.converge()
  assert.equal(a.store.doc.title, 'Camp des Loutres')
  assert.equal(a.store.undo(), true)
  a.sync.flush()
  await room.converge()
  assert.equal(act(a.store, id.montage)?.start, '09:00', 'my move is reversed')
  assert.equal(a.store.doc.title, 'Camp des Loutres', 'their title stays')
  assert.equal(b.store.doc.title, 'Camp des Loutres')
  assert.equal(content(a.store.doc), content(b.store.doc))
})

test('undo of a property someone else changed since changes nothing for it and counts it', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 41)
  const [a, b] = room.replicas
  a.store.setTitle('Camp A')
  a.sync.flush()
  // b has been busier: its write carries the higher clock, so it wins
  for (const title of ['Un', 'Deux', 'Camp B']) { b.store.setTitle(title); b.sync.flush() }
  await room.converge()
  assert.equal(a.store.doc.title, 'Camp B')
  const winner = a.store.doc.title
  assert.equal(a.store.undo(), true)
  assert.equal(a.store.doc.title, winner, 'the title is the other\'s, so it stays')
  assert.equal(a.store.lastStepLeft, 1, 'and the store says one thing was left')
  assert.equal(a.store.canRedo, true)
  a.store.redo()
  assert.equal(a.store.lastStepLeft, 0, 'nothing was left by the redo')
})

test('undoing the creation of an activity others edited since deletes it, with their work', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 42)
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.createAfterSelection()
  a.store.commitEditor()
  a.sync.flush()
  await room.converge()
  const made = a.store.doc.activities.find((x) => !doc.activities.some((y) => y.id === x.id))!
  select(b.store, made.id)
  b.store.moveSelection('down')
  b.sync.flush()
  await room.converge()
  assert.notEqual(act(a.store, made.id)?.start, made.start, 'b has moved it')
  assert.equal(a.store.undo(), true)
  a.sync.flush()
  await room.converge()
  assert.equal(act(a.store, made.id), undefined)
  assert.equal(act(b.store, made.id), undefined)
  assert.equal(a.store.redo(), true)
  a.sync.flush()
  await room.converge()
  assert.ok(act(b.store, made.id), 'redo puts it back, with their work')
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('a remote creation and a remote deletion reach every snapshot', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 43)
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.moveSelection('down') // a snapshot of its own
  a.sync.flush()
  select(b.store, id.bois)
  b.store.deleteSelection()
  b.store.addTrack('Castors', 2)
  b.sync.flush()
  await room.converge()
  const { past } = stacksOf(a.store)
  assert.equal(past.length, 1)
  assert.equal(act({ doc: past[0] }, id.bois), undefined, 'their deletion is in the snapshot')
  assert.equal(past[0].tracks.length, a.store.doc.tracks.length, 'their creation too')
})

test('alone, with no remote batch ever received, the snapshots are the very objects they were', () => {
  const { doc, id } = sample()
  const room = createRoom(1, doc, 44)
  const [a] = room.replicas
  select(a.store, id.montage)
  a.store.moveSelection('down')
  const first = stacksOf(a.store).past[0]
  a.store.moveSelection('down')
  a.store.undo()
  a.store.redo()
  assert.equal(stacksOf(a.store).past[0], first)
})

test('a redo leaves what someone else changed since, and counts it', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 50)
  const [a, b] = room.replicas
  a.store.setTitle('Camp A')
  a.sync.flush()
  await room.converge()
  a.store.undo()
  a.sync.flush()
  for (const title of ['Un', 'Deux', 'Camp B']) { b.store.setTitle(title); b.sync.flush() }
  await room.converge()
  assert.equal(a.store.doc.title, 'Camp B')
  assert.equal(a.store.redo(), true)
  assert.equal(a.store.doc.title, 'Camp B')
  assert.equal(a.store.lastStepLeft, 1)
  a.store.setTitle('Autre chose')
  assert.equal(a.store.lastStepLeft, 0, 'any other announcement forgets it')
})

test('the count is judged when the step is taken: a value put back is not left alone', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 51)
  const [a, b] = room.replicas
  a.store.setTitle('Camp A')
  a.sync.flush()
  await room.converge()
  const original = doc.title
  for (const title of ['Un', 'Deux', original]) { b.store.setTitle(title); b.sync.flush() }
  await room.converge()
  a.store.undo()
  assert.equal(a.store.lastStepLeft, 0)
})

test('a remote reordering of Tracks reaches the snapshots, and undo does not undo it', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 52)
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.moveSelection('down')
  a.sync.flush()
  b.store.moveTrack(doc.tracks[0].id, 1)
  b.sync.flush()
  await room.converge()
  const order = a.store.doc.tracks.map((t) => t.id)
  assert.notDeepEqual(order, doc.tracks.map((t) => t.id))
  assert.deepEqual(stacksOf(a.store).past[0].tracks.map((t) => t.id), order)
  a.store.undo()
  a.sync.flush()
  await room.converge()
  assert.deepEqual(b.store.doc.tracks.map((t) => t.id), order)
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('what I edited and another deleted stays deleted when I undo', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 53)
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.moveSelection('down')
  a.sync.flush()
  select(b.store, id.montage)
  b.store.deleteSelection()
  b.sync.flush()
  await room.converge()
  assert.equal(act(a.store, id.montage), undefined)
  a.store.undo()
  a.sync.flush()
  await room.converge()
  assert.equal(act(a.store, id.montage), undefined)
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('undo after a repair: a Track another removed takes its activities out of my snapshots', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 54)
  const [a, b] = room.replicas
  select(a.store, id.bois)
  a.store.moveSelection('down')
  a.sync.flush()
  b.store.removeTrack(doc.tracks[1].id) // the Track `bois` is on
  b.sync.flush()
  await room.converge()
  assert.equal(act(a.store, id.bois), undefined)
  assert.equal(stacksOf(a.store).past[0].activities.some((x) => x.id === id.bois), false)
  assert.equal(a.store.undo(), true)
  a.sync.flush()
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('two replicas undoing the SAME property at the same time end identical', async () => {
  const { doc, id } = sample()
  for (const seed of [55, 56, 57, 58, 59, 60]) {
    const room = createRoom(2, doc, seed, { maxDelay: 4 })
    const [a, b] = room.replicas
    select(a.store, id.montage)
    a.store.moveSelection('down')
    a.sync.flush()
    await room.converge()
    select(b.store, id.montage)
    b.store.moveSelection('down')
    b.sync.flush()
    await room.converge()
    a.store.undo()
    b.store.undo()
    a.sync.flush()
    b.sync.flush()
    await room.converge()
    assert.equal(content(a.store.doc), content(b.store.doc), `seed ${seed}`)
    assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [], `seed ${seed}`)
  }
})

test('two replicas pressing undo close together each undo their own work and nothing else', async () => {
  const { doc, id } = sample()
  for (const seed of [45, 46, 47, 48, 49]) {
    const room = createRoom(2, doc, seed, { maxDelay: 4 })
    const [a, b] = room.replicas
    select(a.store, id.montage)
    a.store.moveSelection('down')
    select(b.store, id.bois)
    b.store.moveSelection('down')
    a.sync.flush()
    b.sync.flush()
    await room.converge()
    assert.notEqual(act(a.store, id.montage)?.start, '09:00')
    assert.notEqual(act(a.store, id.bois)?.start, '10:00')
    // a alone: b's move stays
    a.store.undo()
    a.sync.flush()
    await room.converge()
    assert.equal(act(b.store, id.montage)?.start, '09:00', `seed ${seed}`)
    assert.notEqual(act(b.store, id.bois)?.start, '10:00', `seed ${seed}: b's own move was undone by a`)
    // and now both at once
    select(a.store, id.montage)
    a.store.moveSelection('down')
    a.sync.flush()
    await room.converge()
    a.store.undo()
    b.store.undo()
    a.sync.flush()
    b.sync.flush()
    await room.converge()
    assert.equal(content(a.store.doc), content(b.store.doc), `seed ${seed}`)
    assert.equal(act(a.store, id.montage)?.start, '09:00')
    assert.equal(act(a.store, id.bois)?.start, '10:00')
  }
})
