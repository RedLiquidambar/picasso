// Saving under remote edits (sync spec, ticket 03; collab-design points 6, 10, 12).
// Driven through the room of replicas: real stores, the real session and adapter.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { copyPlanningFrom, touchModified } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { camp, place } from './board-fixtures.ts'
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

/** What a save does to the planning it sends: stamps it. */
const written = (sent: PlanningDoc): PlanningDoc => touchModified(sent, '2026-12-15T10:00:00.000Z')

test('a remote change marks the file unsaved, in Lecture as in Édition, and a save clears it', async () => {
  for (const mode of ['edit', 'show'] as const) {
    const { doc, id } = sample()
    const room = createRoom(2, doc, 31)
    const [a, b] = room.replicas
    a.store.setMode(mode)
    assert.equal(a.store.dirty, false, 'a file just opened has nothing unsaved')
    select(b.store, id.montage)
    assert.equal(b.store.moveSelection('down'), true)
    await room.converge()
    assert.notEqual(content(a.store.doc), content(doc))
    assert.equal(a.store.dirty, true, `a colleague's change is not on disk (${mode})`)
    const sent = a.store.doc
    a.store.markSaved(written(sent), sent, a.store.revision)
    assert.equal(a.store.dirty, false)
  }
})

test('a remote change arriving while the file is written leaves it unsaved', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 32)
  const [a, b] = room.replicas
  const sent = a.store.doc
  const sentRevision = a.store.revision
  select(b.store, id.montage)
  b.store.moveSelection('down')
  await room.converge()
  a.store.markSaved(written(sent), sent, sentRevision)
  assert.equal(a.store.dirty, true, 'the file holds what was sent, not what arrived')
  assert.equal(content(a.store.doc), content(b.store.doc), 'and the arrival is not thrown out by the save')
})

test('a local edit and a remote change during the write both stay unsaved', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 34)
  const [a, b] = room.replicas
  select(a.store, id.bois)
  a.store.moveSelection('down')
  const sent = a.store.doc
  const sentRevision = a.store.revision
  a.store.moveSelection('down')           // the hand goes on while the file is written
  select(b.store, id.montage)
  b.store.moveSelection('down')           // and so does a colleague's
  await room.converge()
  a.store.markSaved(written(sent), sent, sentRevision)
  assert.equal(a.store.dirty, true)
  assert.equal(content(a.store.doc), content(b.store.doc), 'neither the edit nor the arrival is thrown out')
})

// ── a saved file holds nothing of the sync ───────────────────────────────

/** What the save path writes into the file's document block: `main.ts` sends
 *  `{ ...sent, docId }`, `savePlanning` stamps it, and the kernel embeds
 *  `JSON.stringify(doc)` (`serializeWith`). */
const fileOf = (r: { store: { doc: PlanningDoc } }): Record<string, unknown> =>
  JSON.parse(JSON.stringify({ ...written(r.store.doc), docId: r.store.doc.docId })) as Record<string, unknown>

test('a new identity makes the file unsaved: it replaces the file at the next save', () => {
  const { doc } = sample()
  const room = createRoom(1, doc, 37)
  const [a] = room.replicas
  assert.equal(a.store.dirty, false)
  a.store.restoreDoc(copyPlanningFrom(a.store.doc, { title: a.store.doc.title, startDate: a.store.doc.startDate }))
  assert.equal(a.store.dirty, true)
  a.store.restoreDoc(doc)
  assert.equal(a.store.dirty, false, 'back to the planning the file holds, under its identity')
})

test('a planning saved from a replica holds no key, no room and no engine state', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 35)
  const [a, b] = room.replicas
  select(b.store, id.montage)
  b.store.moveSelection('down')
  select(a.store, id.bois)
  a.store.moveSelection('down')
  await room.converge()
  for (const r of room.replicas) {
    const text = JSON.stringify(fileOf(r))
    assert.equal('collab' in fileOf(r), false, 'the file carries no collab section')
    for (const word of ['"sync"', '"key"', '"room"']) assert.equal(text.includes(word), false, word)
  }
})

test('a legacy collab section already in a file is left alone, and never gains sync state', async () => {
  const { doc, id } = sample()
  const legacy = { room: 'ancienne', key: 'k1' }
  const room = createRoom(2, { ...doc, collab: legacy } as PlanningDoc, 36)
  const [a, b] = room.replicas
  select(b.store, id.montage)
  b.store.moveSelection('down')
  await room.converge()
  assert.deepEqual(fileOf(a).collab, legacy)
  assert.deepEqual(fileOf(b).collab, legacy)
})

test('a remote change that leaves the planning as it was sent does not unsave it', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 33)
  const [a, b] = room.replicas
  const sent = a.store.doc
  const sentRevision = a.store.revision
  select(b.store, id.montage)
  b.store.moveSelection('down')
  await room.converge()
  assert.equal(a.store.dirty, true, 'in between, it was different')
  b.store.moveSelection('up')
  await room.converge()
  assert.ok(a.store.revision > sentRevision, 'something did arrive')
  assert.equal(content(a.store.doc), content(sent))
  a.store.markSaved(written(sent), sent, sentRevision)
  assert.equal(a.store.dirty, false)
})
