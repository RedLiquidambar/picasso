// Two replicas converge on activities (sync spec, ticket 01). Driven through
// the room of replicas (`sync-rig.ts`): real stores, the real session, the real
// adapter, a network that delays, reorders, duplicates and cuts.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { camp, place } from './board-fixtures.ts'
import { columnOf, content, createRoom, select } from './sync-rig.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres', 'Castors'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres, castors] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('montage', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  put('atelier', { dayId: day1, trackId: hiboux, start: '11:00', end: '12:00', label: 'Atelier' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas' })
  put('bois', { dayId: day1, trackId: loutres, start: '10:00', end: '11:00', label: 'Bois' })
  put('marche', { dayId: day2, trackId: castors, start: '09:30', end: '11:30', label: 'Marche' })
  return { doc, id, days: { day1, day2 }, tracks: { hiboux, loutres, castors } }
}

const act = (doc: PlanningDoc, id: string) => doc.activities.find((a) => a.id === id)

test('a creation on one replica shows on the others', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 1)
  const [a, b, c] = room.replicas
  assert.ok(select(a.store, id.montage))
  assert.equal(a.store.createAfterSelection(), true)
  a.store.commitEditor()
  await room.converge()
  assert.equal(a.store.doc.activities.length, doc.activities.length + 1)
  assert.equal(content(b.store.doc), content(a.store.doc))
  assert.equal(content(c.store.doc), content(a.store.doc))
  assert.deepEqual(room.replicas.flatMap((r) => r.invalid), [])
})

test('move, resize and delete show on every replica', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 2)
  const [a, b, c] = room.replicas
  select(a.store, id.montage)
  assert.equal(a.store.moveSelection('down'), true)
  select(b.store, id.atelier)
  assert.equal(b.store.resizeSelection('end', 'down'), true)
  select(c.store, id.bois)
  assert.equal(c.store.deleteSelection(), true)
  await room.converge()
  for (const r of room.replicas) assert.equal(content(r.store.doc), content(a.store.doc))
  assert.equal(act(a.store.doc, id.bois), undefined)
  assert.notEqual(act(a.store.doc, id.montage)?.start, '09:00')
  assert.notEqual(act(a.store.doc, id.atelier)?.end, '12:00')
  assert.ok(columnOf(a.store.doc, id.montage) >= 0)
})

test('a move and a resize of one activity at the same time give one whole gesture', async () => {
  const { doc, id } = sample()
  const original = act(doc, id.atelier)!
  for (const seed of [3, 4, 5, 21, 22, 23, 24, 25, 26, 27]) {
    const room = createRoom(2, doc, seed, { maxDelay: 4 })
    const [a, b] = room.replicas
    select(a.store, id.atelier)
    a.store.moveSelection('down')
    // b has been busier: its next change carries the higher clock, so it is b's
    // end that wins and a mix of the two gestures would show
    for (const title of ['Un', 'Deux', 'Trois']) { b.store.setTitle(`${title} camp`); b.sync.flush() }
    select(b.store, id.atelier)
    b.store.resizeSelection('end', 'up')
    const moved = act(a.store.doc, id.atelier)!
    const resized = act(b.store.doc, id.atelier)!
    assert.notDeepEqual(moved, original)
    assert.notDeepEqual(resized, original)
    await room.converge()
    assert.equal(content(a.store.doc), content(b.store.doc))
    const merged = act(a.store.doc, id.atelier)!
    const place = (x: typeof merged) => [x.dayId, x.trackId, x.start, x.end]
    const whole = [place(moved), place(resized)].map((p) => JSON.stringify(p))
    assert.ok(whole.includes(JSON.stringify(place(merged))), `a mix of both: ${JSON.stringify(place(merged))}`)
  }
})

test('two different properties of one activity both survive', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 6)
  const [a, b] = room.replicas
  select(a.store, id.atelier)
  a.store.moveSelection('down')
  // the other leader gives it a Category: a property of its own
  const category = b.store.addCategory('Jeux')!
  b.store.clickBoard({ activityId: id.atelier, column: columnOf(b.store.doc, id.atelier) })
  b.store.setReference('category', category)
  await room.converge()
  const merged = act(a.store.doc, id.atelier)!
  assert.equal(merged.categoryId, category)
  assert.notEqual(merged.start, '11:00')
  assert.equal(content(a.store.doc), content(b.store.doc))
})

test('an activity added on a Track another replica deletes disappears, silently', async () => {
  const { doc, id, tracks } = sample()
  const room = createRoom(3, doc, 7, { maxDelay: 3 })
  const [a, b, c] = room.replicas
  select(a.store, id.bois) // on Loutres
  assert.equal(a.store.createAfterSelection(), true)
  a.store.commitEditor()
  const added = a.store.doc.activities.filter((x) => !doc.activities.some((y) => y.id === x.id))
  assert.equal(added.length, 1)
  assert.equal(b.store.removeTrack(tracks.loutres), true)
  await room.converge()
  for (const r of [a, b, c]) {
    assert.equal(r.store.doc.tracks.some((t) => t.id === tracks.loutres), false)
    assert.equal(r.store.doc.activities.some((x) => x.id === added[0].id), false)
    assert.equal(r.store.doc.activities.some((x) => x.trackId === tracks.loutres), false)
    assert.equal(content(r.store.doc), content(a.store.doc))
    assert.deepEqual(r.invalid, [])
  }
})

test('an activity added on a Day another replica deletes disappears, silently', async () => {
  const { doc, id, days } = sample()
  const room = createRoom(3, doc, 31, { maxDelay: 3 })
  const [a, b, c] = room.replicas
  select(a.store, id.marche) // on the last Day
  assert.equal(a.store.createAfterSelection(), true)
  a.store.commitEditor()
  assert.equal(b.store.removeDay('end'), true)
  await room.converge()
  for (const r of [a, b, c]) {
    assert.equal(r.store.doc.days.some((d) => d.id === days.day2), false)
    assert.equal(r.store.doc.activities.some((x) => x.dayId === days.day2), false)
    assert.equal(content(r.store.doc), content(a.store.doc))
    assert.deepEqual(r.invalid, [])
  }
})

test('a deletion beats a concurrent move of the same activity', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 32, { maxDelay: 3 })
  const [a, b] = room.replicas
  select(a.store, id.montage)
  a.store.deleteSelection()
  select(b.store, id.montage)
  b.store.moveSelection('down')
  await room.converge()
  for (const r of room.replicas) assert.equal(act(r.store.doc, id.montage), undefined)
  assert.equal(content(a.store.doc), content(b.store.doc))
})

test('the same repair on two replicas makes one thing, not two', async () => {
  const { doc, tracks } = sample()
  // two leaders each delete a different Track of a two-Track camp: each is valid
  // alone; together they leave no Track at all, and both must put one back
  const two = { ...doc, tracks: doc.tracks.slice(0, 2), activities: doc.activities.filter((x) => x.trackId !== tracks.castors) }
  const room = createRoom(3, two, 8, { maxDelay: 3 })
  const [a, b, c] = room.replicas
  assert.equal(a.store.removeTrack(two.tracks[0].id), true)
  assert.equal(b.store.removeTrack(two.tracks[1].id), true)
  await room.converge()
  for (const r of [a, b, c]) {
    assert.equal(r.store.doc.tracks.length, 1)
    assert.equal(r.store.doc.tracks[0].id, a.store.doc.tracks[0].id)
    assert.equal(validatePlanning(r.store.doc).ok, true)
    assert.equal(content(r.store.doc), content(a.store.doc))
  }
})

test('applying a remote batch changes no snapshot the store already holds', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 9)
  const [a, b] = room.replicas
  select(b.store, id.montage)
  b.store.moveSelection('down') // an undo entry of b's own, holding a snapshot
  const snapshot = b.store.doc
  const frozen = JSON.stringify(snapshot)
  select(a.store, id.bois)
  a.store.deleteSelection()
  await room.converge()
  assert.notEqual(b.store.doc, snapshot)
  assert.equal(JSON.stringify(snapshot), frozen)
  assert.equal(b.store.canUndo, true) // b's own entry, and only that: nothing was pushed for a's
  assert.equal(b.store.undo(), true)
  assert.equal(b.store.canUndo, false)
})

test('the revision advances on every local mutation and every remote application', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 10)
  const [a, b] = room.replicas
  const r0 = a.store.revision
  select(a.store, id.montage)
  assert.equal(a.store.revision, r0, 'a selection is not a mutation')
  a.store.moveSelection('down')
  const r1 = a.store.revision
  assert.ok(r1 > r0)
  const b0 = b.store.revision
  await room.converge()
  assert.ok(b.store.revision > b0, 'a remote application advances it')
  const r2 = a.store.revision
  a.store.undo()
  const r3 = a.store.revision
  assert.ok(r3 > r2, 'undo')
  a.store.redo()
  const r4 = a.store.revision
  assert.ok(r4 > r3, 'redo')
  a.store.markSaved({ ...a.store.doc, title: 'Camp enregistré' })
  const r5 = a.store.revision
  assert.ok(r5 > r4, 'a save that takes a new document')
  a.store.restoreDoc({ ...a.store.doc, title: 'Camp restauré' })
  assert.ok(a.store.revision > r5, 'a restore')
})

/** One random step of editing, as a leader's hands would take it. */
function step(room: ReturnType<typeof createRoom>): void {
  const { random, replicas } = room
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]
  const r = pick(replicas)
  const store = r.store
  const doc = store.doc
  const chosen = doc.activities.length === 0 ? undefined : pick(doc.activities).id
  const op = Math.floor(random() * 12)
  if (op <= 2 && chosen !== undefined) {
    if (select(store, chosen) && store.createAfterSelection()) store.commitEditor()
  } else if (op <= 5 && chosen !== undefined) {
    if (select(store, chosen)) store.moveSelection(pick(['up', 'down', 'left', 'right'] as const))
  } else if (op <= 7 && chosen !== undefined) {
    if (select(store, chosen)) store.resizeSelection(pick(['start', 'end'] as const), pick(['up', 'down'] as const))
  } else if (op === 8 && chosen !== undefined) {
    if (select(store, chosen)) store.spanSelection(pick(['left', 'right'] as const))
  } else if (op === 9 && chosen !== undefined) {
    if (select(store, chosen)) store.deleteSelection()
  } else if (op === 10) {
    if (random() < 0.5 && doc.tracks.length > 1) store.removeTrack(pick(doc.tracks).id)
    else store.addTrack('Piste', Math.floor(random() * (doc.tracks.length + 1)))
  } else {
    if (random() < 0.5) store.addDay('end')
    else if (doc.days.length > 1) store.removeDay('end')
  }
  r.sync.flush()
}

test('random concurrent sequences, from fixed seeds, end identical and always valid', async () => {
  for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
    const { doc } = sample()
    const room = createRoom(3, doc, seed, { duplicate: 0.2, maxDelay: 6 })
    for (let i = 0; i < 120; i++) {
      step(room)
      if (room.random() < 0.3) room.net.tick()
      if (room.random() < 0.04) room.net.cut(Math.floor(room.random() * 3))
      if (room.random() < 0.06) room.reconnect(Math.floor(room.random() * 3))
    }
    await room.converge()
    const [a, ...others] = room.replicas
    for (const r of others) assert.equal(content(r.store.doc), content(a.store.doc), `seed ${seed}: replica ${r.index} differs`)
    for (const r of room.replicas) assert.deepEqual(r.invalid, [], `seed ${seed}: replica ${r.index} held an invalid planning`)
  }
})
