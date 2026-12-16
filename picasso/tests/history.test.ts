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
    /** Move to an absolute moment, running what is scheduled on the way. */
    to(moment: number) { this.advance(moment - now) },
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
  assert.equal(second.restore(entry, onDisk).activities[0].label, 'Montage des tentes')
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
  const restored = second.restore(offeredEntry(await second.open(onDisk)), onDisk)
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

// ── Retention ──────────────────────────────────────────────────────────────
// Local time throughout: "a day" is the leader's day, wherever they are.

/** A local moment of the camp's autumn, the way a person says it. */
const local = (month: number, day: number, hour: number): number => new Date(2026, month - 1, day, hour).getTime()

/** When an entry was made, as a person would read it: "9/30 18h". */
const stamp = (e: HistoryEntry): string => {
  const d = new Date(e.at)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}h`
}

/** Save a different planning at `moment`: one more version, as a leader's
 *  deliberate checkpoint. */
async function saveAt(b: ReturnType<typeof browser>, history: ReturnType<ReturnType<typeof browser>['session']>, moment: number, n: number): Promise<void> {
  b.to(moment)
  await history.saved(touchModified(edited(file(), `Version ${n}`), new Date(moment).toISOString()))
}

test('the history keeps the 5 newest, the last state of each day for 12 days, and one per week for 3 weeks', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  // two months of a leader saving three times a day, from 1 August to 1 October
  let n = 0
  for (let day = 0; day <= 61; day++) {
    for (const hour of [9, 12, 18]) await saveAt(b, history, new Date(2026, 7, 1 + day, hour).getTime(), n++)
  }

  const kept = (await b.storage.list(file().docId)).map(stamp)
  assert.deepEqual(kept, [
    // the five newest
    '10/1 18h', '10/1 12h', '10/1 9h', '9/30 18h', '9/30 12h',
    // then the last state of each older day, 30 September back to the 20th
    '9/30 9h', ...[29, 28, 27, 26, 25, 24, 23, 22, 21, 20].map((d) => `9/${d} 18h`),
    // then one per week, three weeks: the Saturday, Sunday and Sunday that end them
    '9/19 18h', '9/13 18h', '9/6 18h',
  ])
})

test('days nobody edited leave no entries, and the newest of a day is the one that stays', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  await saveAt(b, history, local(9, 25, 9), 1)
  await saveAt(b, history, local(9, 25, 17), 2)
  await saveAt(b, history, local(9, 30, 10), 3)
  await saveAt(b, history, local(10, 1, 10), 4)
  await saveAt(b, history, local(10, 1, 11), 5)
  await saveAt(b, history, local(10, 1, 12), 6)
  await saveAt(b, history, local(10, 1, 13), 7)

  // the five newest are 9/30 10h and the four of the 1st; 9/25 keeps its last
  assert.deepEqual((await b.storage.list(file().docId)).map(stamp), [
    '10/1 13h', '10/1 12h', '10/1 11h', '10/1 10h', '9/30 10h', '9/25 17h',
  ])
})

test('history never holds more than twenty versions, however hard it is worked', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  let most = 0
  for (let day = 0; day < 200; day++) {
    for (const hour of [8, 10, 12, 14, 16, 18, 20]) {
      await saveAt(b, history, new Date(2026, 3, 1 + day, hour).getTime(), day * 10 + hour)
      most = Math.max(most, b.rows.size)
    }
  }
  assert.ok(most <= 20, `held ${most}`)
})

test('what is older than the longest reach is dropped when the file is opened', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  await saveAt(b, first, local(8, 1, 9), 1)
  assert.equal(b.rows.size, 1)

  b.to(local(10, 1, 9))
  await b.session().open(file())
  assert.equal(b.rows.size, 0)
})

// ── The panel ──────────────────────────────────────────────────────────────

test('the history lists what was kept, newest first', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  await saveAt(b, history, local(10, 1, 9), 1)
  await saveAt(b, history, local(10, 1, 12), 2)

  assert.deepEqual((await history.list()).map(stamp), ['10/1 12h', '10/1 9h'])
})

test('taking an old version back never rewrites that version', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  await saveAt(b, history, local(10, 1, 9), 1)
  const [old] = await history.list()
  const oldLabel = JSON.parse(old.json).activities[0].label

  // the reader restores the version that is already the newest, then edits on
  const taken = history.take(old, file())
  history.changed(taken, true)
  b.advance(3_000)
  await history.idle()
  history.changed(edited(taken, 'Autre chose'), true)
  b.advance(3_000)
  await history.idle()

  const kept = await history.list()
  assert.equal(kept.length, 2)
  assert.equal(JSON.parse(kept[kept.length - 1].json).activities[0].label, oldLabel)
})

test('erasing removes this planning’s history and no other planning’s', async () => {
  const b = browser()
  const mine = b.session()
  await mine.open(file())
  await saveAt(b, mine, local(10, 1, 9), 1)
  mine.changed(edited(file(), 'Veillée'), true)
  await mine.flush()

  const other = camp(1, ['Éclaireurs'])
  const theirs = b.session()
  await theirs.open(other)
  await theirs.saved(touchModified(edited(other, 'Raid'), '2026-10-18T09:30:00.000Z'))

  await mine.erase()
  assert.deepEqual(await mine.list(), [])
  assert.equal((await theirs.list()).length, 1)
})

test('after erasing, the next edit starts a history again', async () => {
  const b = browser()
  const history = b.session()
  await history.open(file())
  history.changed(edited(file(), 'Veillée'), true)
  await history.flush()
  await history.erase()

  history.changed(edited(file(), 'Veillée 2'), true)
  await history.flush()
  assert.equal((await history.list()).length, 1)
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

// What an entry holds is the camp's content; who the document IS — its room, its
// keys — is the live planning's, always.
test('an entry never keeps a room or its keys, and a restore never brings one back', async () => {
  const b = browser()
  const onDisk = { ...file(), collab: { room: 'wss://relais.example/d/abc', key: 'cle-de-lecture', on: true } } as PlanningDoc
  const first = b.session()
  await first.open(onDisk)
  first.changed(edited(onDisk, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()

  const [entry] = await first.list()
  assert.ok(!entry.json.includes('cle-de-lecture'), 'the read key is not written to a store every local file shares')
  assert.ok(!('collab' in JSON.parse(entry.json)))

  // the room was rotated since: the restored work is under the NEW room
  const rotated = { ...onDisk, collab: { room: 'wss://relais.example/d/nouvelle', key: 'autre-cle', on: true } } as PlanningDoc
  const back = first.take(entry, rotated)
  assert.deepEqual(back.collab, rotated.collab)
  assert.equal(back.activities[0].label, 'Veillée')
  // and a planning with no room does not acquire one from an entry
  assert.equal('collab' in first.take(entry, file()), false)
})

test('a file whose room state moved at every save is still the same file to the history', async () => {
  const b = browser()
  const one = { ...file(), collab: { room: 'r', sync: { v: 1 } } } as PlanningDoc
  const two = { ...file(), collab: { room: 'r', sync: { v: 2 } } } as PlanningDoc
  const first = b.session()
  await first.open(one)
  first.changed(edited(one, 'Veillée'), true)
  b.advance(3_000)
  await first.idle()
  const second = b.session()
  assert.equal((await second.open(two))?.kind, 'offer', 'work started from this file is still offered')
})

// --- giving a version up, and becoming a copy (sync, ticket 07) -------------

test('a version given up by joining a room is kept as an entry, once, and the head never overwrites it', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  const mine = edited(file(), 'Ma version')
  first.changed(mine, true)
  b.advance(3_000)
  await first.idle()
  await first.keep(mine)
  await first.keep(mine)
  // the room's state arrives and is written as the new head
  first.changed(edited(file(), 'Celle de la salle'), true)
  b.advance(3_000)
  await first.idle()
  const labels = (await first.list()).map((e) => (JSON.parse(e.json) as PlanningDoc).activities[0]?.label)
  assert.deepEqual(labels, ['Celle de la salle', 'Ma version'])
})

test('becoming a copy copies the timeline to the new identity and leaves the old one whole', async () => {
  const b = browser()
  const first = b.session()
  await first.open(file())
  const work = edited(file(), 'Montage')
  first.changed(work, true)
  b.advance(3_000)
  await first.idle()
  await first.saved(touchModified(work, '2026-10-18T09:30:00.000Z'))
  const before = (await first.list()).length
  assert.ok(before >= 1)

  const copy = { ...work, docId: 'copie-0001', title: 'Camp (copie)' } as PlanningDoc
  await first.inherit(copy)
  const mine = await first.list() // the session now speaks for the copy
  assert.ok(mine.length >= before, 'the copy has the timeline of the file it came from')
  assert.ok(mine.every((e) => e.docId === 'copie-0001'))
  assert.equal(mine[0].title, 'Camp (copie)', 'and the copy itself is the newest entry')
  const original = await b.storage.list(file().docId)
  assert.equal(original.length, before, 'the old identity keeps every entry it had')
})
