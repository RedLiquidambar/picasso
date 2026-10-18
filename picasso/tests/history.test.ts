// The history: what is kept while a planning is edited, and what is offered
// back when it is opened again (spec: .scratch/picasso-autosave-recovery/,
// ticket 01).
//
// One seam: the history controller, driven the way the shell drives it — a
// file is opened, edits arrive, time passes, a save happens, the page is
// hidden, the file is opened again — against an in-memory storage and a clock
// the test advances by hand. What is asserted is only what a reader could
// notice: which entries exist, whether a banner is offered, what a restore
// yields. Nothing about how the head is tracked inside.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import { createHistory } from '../src/history.ts'
import type { HistoryClock, HistoryEntry, HistoryStorage, Opening } from '../src/history.ts'
import { createStore } from '../src/store.ts'
import { touchModified } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { camp, place } from './board-fixtures.ts'

const MINUTE = 60_000

/** A clock that only moves when told to, and runs what was scheduled for the
 *  moments it passes. */
function fakeClock(start = Date.UTC(2026, 9, 18, 9, 0)) {
  let now = start
  let timers: Array<{ at: number; fn: () => void }> = []
  const clock: HistoryClock = {
    now: () => now,
    later(fn, ms) {
      const timer = { at: now + ms, fn }
      timers.push(timer)
      return () => { timers = timers.filter((t) => t !== timer) }
    },
  }
  return {
    clock,
    advance(ms: number) {
      const until = now + ms
      for (;;) {
        const due = timers.filter((t) => t.at <= until).sort((a, b) => a.at - b.at)[0]
        if (due === undefined) break
        timers = timers.filter((t) => t !== due)
        now = due.at
        due.fn()
      }
      now = until
    },
  }
}

/** A storage that lives in memory, and can be told to fail like a browser
 *  without usable IndexedDB. */
function memoryStorage() {
  const rows = new Map<number, HistoryEntry>()
  let next = 1
  const state = { failing: false }
  const storage: HistoryStorage = {
    async list(docId) {
      return [...rows.values()].filter((e) => e.docId === docId).sort((a, b) => b.at - a.at || b.id! - a.id!)
    },
    async put(entry) {
      if (state.failing) return null
      const id = entry.id ?? next++
      rows.set(id, { ...entry, id })
      return id
    },
    async remove(ids) { for (const id of ids) rows.delete(id) },
    async clear(docId) { for (const [id, e] of rows) if (e.docId === docId) rows.delete(id) },
  }
  return { storage, state, rows }
}

const sha = async (text: string): Promise<string> => createHash('sha256').update(text).digest('hex')

/** One browser: a storage and a clock that outlive any one session. */
function browser() {
  const time = fakeClock()
  const memory = memoryStorage()
  const session = () => createHistory({ storage: memory.storage, clock: time.clock, hash: sha })
  return { ...time, ...memory, session }
}

/** The planning as a file on disk holds it. One document for the whole file,
 *  so that "the same file, saved by someone else" really is the same docId. */
const FILE = touchModified(camp(2, ['Louveteaux']), '2026-10-18T08:00:00.000Z')
const file = (): PlanningDoc => FILE

/** The entry a banner would offer, failing when the opening offered none. */
function offeredEntry(opening: Opening | null): HistoryEntry {
  assert.equal(opening?.kind, 'offer')
  return (opening as { kind: 'offer'; entry: HistoryEntry }).entry
}

/** One more activity: an edit, as the model makes one. */
function edited(doc: PlanningDoc, label: string): PlanningDoc {
  return place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label })[0]
}

test('work left unsaved when the page dies is offered back at the next opening', async () => {
  const b = browser()
  const onDisk = file()

  const first = b.session()
  assert.equal(await first.open(onDisk), null)
  first.changed(edited(onDisk, 'Montage des tentes'), true)
  b.advance(3_000)
  await first.idle()

  const second = b.session()
  const entry = offeredEntry(await second.open(onDisk))
  assert.equal(second.restore(entry).activities[0].label, 'Montage des tentes')
})

test('a file saved before closing is not offered anything at the next opening', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  const work = edited(file(), 'Montage des tentes')
  first.changed(work, true)
  b.advance(3_000)
  const saved = touchModified(work, '2026-10-18T09:30:00.000Z')
  await first.saved(saved)

  assert.equal(await b.session().open(saved), null)
})

test('undoing back to the saved state leaves nothing to offer', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Montage des tentes'), true)
  b.advance(3_000)
  await first.idle()
  // the reader undoes everything: the document is clean again
  first.changed(onDisk, false)
  b.advance(3_000)
  await first.idle()

  assert.equal(await b.session().open(onDisk), null)
})

test('a document that was never edited writes nothing', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  first.changed(file(), false)
  b.advance(60 * MINUTE)
  await first.idle()

  assert.equal(b.rows.size, 0)
})

test('hiding the page writes at once, without waiting for the pause', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Corvée de bois'), true)
  await first.flush()

  assert.notEqual(await b.session().open(onDisk), null)
})

test('editing keeps rewriting one entry, and ten minutes of editing freezes it', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  let work = onDisk
  for (const label of ['Un', 'Deux', 'Trois']) {
    work = edited(work, label)
    first.changed(work, true)
    b.advance(3_000)
    await first.idle()
  }
  assert.equal(b.rows.size, 1)

  // the head started a few seconds ago; ten minutes on, the next write is
  // its last, and the edit after that starts another entry
  b.advance(10 * MINUTE)
  work = edited(work, 'Quatre')
  first.changed(work, true)
  b.advance(3_000)
  await first.idle()
  work = edited(work, 'Cinq')
  first.changed(work, true)
  b.advance(3_000)
  await first.idle()

  assert.equal(b.rows.size, 2)
})

test('saving records a version, and a second save of the same content does not', async () => {
  const b = browser()
  const first = b.session()
  const onDisk = file()
  await first.open(onDisk)
  const work = touchModified(edited(onDisk, 'Veillée'), '2026-10-18T09:30:00.000Z')
  await first.saved(work)
  await first.saved(touchModified(work, '2026-10-18T09:45:00.000Z'))

  assert.equal(b.rows.size, 1)
})

test('a save the reader cancelled records nothing', async () => {
  // the shell does not call saved() on a cancel; what is asserted is that the
  // unsaved head stays what the next opening is offered
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  assert.notEqual(await b.session().open(onDisk), null)
})

test('discarding hides the offer for good, and keeps the rejected work', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const second = b.session()
  offeredEntry(await second.open(onDisk))
  await second.discard(onDisk)

  assert.equal(b.rows.size, 2)
  assert.equal(await b.session().open(onDisk), null)
})

test('restoring continues the same entry instead of starting another', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const second = b.session()
  const restored = second.restore(offeredEntry(await second.open(onDisk)))
  second.changed(edited(restored, 'Randonnée'), true)
  b.advance(3_000)
  await second.idle()

  assert.equal(b.rows.size, 1)
})

test('a storage that fails is never claimed as a backup', async () => {
  const b = browser()
  const onDisk = file()
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()
  assert.equal(first.backedUp, true)

  b.state.failing = true
  first.changed(edited(onDisk, 'Veillée 2'), true)
  b.advance(3_000)
  await first.idle()
  assert.equal(first.backedUp, false)
})

/** What a colleague saved to the shared folder in the meantime. */
function colleaguesFile(): PlanningDoc {
  return touchModified(edited(file(), 'Tournoi de balle'), '2026-10-19T08:00:00.000Z')
}

test('work started from an older file is not offered over a file saved elsewhere since', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  first.changed(edited(file(), 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const opening = await b.session().open(colleaguesFile())
  assert.deepEqual(opening, { kind: 'changed-elsewhere' })
})

test('a file changed elsewhere keeps both states in the history, and says nothing the second time', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  first.changed(edited(file(), 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const second = b.session()
  await second.open(colleaguesFile())
  // the abandoned work, and the file as it now is
  assert.equal(b.rows.size, 2)
  const labels = [...b.rows.values()].map((e) => JSON.parse(e.json).activities[0].label).sort()
  assert.deepEqual(labels, ['Tournoi de balle', 'Veillée'])

  assert.equal(await b.session().open(colleaguesFile()), null)
})

test('a file changed elsewhere over saved work only says nothing, and still records the file', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  await first.saved(touchModified(edited(file(), 'Veillée'), '2026-10-18T09:30:00.000Z'))

  assert.equal(await b.session().open(colleaguesFile()), null)
  assert.equal(b.rows.size, 2)
})

test('a file that differs only by its modification stamp is still the same file', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  first.changed(edited(file(), 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const restamped = touchModified(file(), '2026-10-19T08:00:00.000Z')
  offeredEntry(await b.session().open(restamped))
})

test('restoring into the store is one undoable step, and leaves the planning unsaved', () => {
  const onDisk = file()
  const store = createStore(onDisk, 'show')
  const recovered = edited(onDisk, 'Veillée')

  store.restoreDoc(recovered)
  assert.equal(store.doc.activities.length, 1)
  assert.equal(store.dirty, true)

  store.setMode('edit')
  store.undo()
  assert.equal(store.doc.activities.length, 0)
  assert.equal(store.dirty, false)
})
