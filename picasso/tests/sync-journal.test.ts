// Catching up on the room's last 24 hours (sync spec, ticket 09; stories
// 25-31). The relay is the real one (`Room`, in memory, a fake clock) and so is
// the transport that reaches it: a replica that edits leaves a journal, and
// the next person to open the file ALONE is what is under test.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { SYNC_V } from '../../kernel/src/sync/crdt.ts'
import { catalogue } from '../src/locale.ts'
import { MAX_BATCHES, MAX_OPS, createCatchUp } from '../src/sync/catchup.ts'
import type { CatchUp } from '../src/sync/catchup.ts'
import { joinRoom } from '../src/sync/relay.ts'
import { createSyncStatus } from '../src/sync/status.ts'
import { copyPlanningFrom } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { FORMAT_VERSION } from '../src/model/types.ts'
import { createOffering } from '../src/sync/offering.ts'
import type { OfferAnswers, OfferUi } from '../src/sync/offering.ts'
import type { Offer } from '../src/sync/offer.ts'
import type { Transport } from '../../kernel/src/sync/session.ts'
import { HOUR, relayWorld } from './sync-journal-rig.ts'
import { createRoom, select, content } from './sync-rig.ts'
import { sample } from './sync-sample.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

const HOST = 'ws://relay.test'
let seeds = 100
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

type World = ReturnType<typeof relayWorld>

/** What this computer remembers of answered room states, per document (localStorage's stand-in). */
let remembered = new Map<string, string>()

/** Run `body` with the relay's `WebSocket` standing in for the browser's. */
async function inRelay(body: (world: World) => Promise<void>): Promise<void> {
  remembered = new Map()
  const world = relayWorld()
  const restore = world.install()
  try { await body(world) } finally { restore() }
}

/** One person's tab on `planning`: a real replica whose connection goes
 *  through the real transport to the relay. */
async function openTab(planning: PlanningDoc, accepted: boolean, formats?: number[], others: PlanningDoc[] = []) {
  const room = createRoom(1 + others.length, planning, seeds++, { accepted: [accepted, ...others.map(() => false)], plannings: [planning, ...others], ...(formats === undefined ? {} : { formats }) })
  const tab = room.replicas[0]
  const key = planning.docId
  const catchUp = createCatchUp(FORMAT_VERSION, { get: () => remembered.get(key) ?? null, set: (hash) => { remembered.set(key, hash) } })
  const link = await joinRoom(tab.sync, planning.docId, createSyncStatus(), { host: HOST, catchUp })
  // adopting a room's state restarts the session, which plugs a transport of its own in:
  // closing the first one is not enough to leave the room
  const stop = (): void => {
    link.close()
    for (const transport of (tab.sync.session as unknown as { transports: Transport[] }).transports) transport.close()
    tab.sync.leave()
  }
  return { tab, catchUp, stop, room }
}

/** Others leave a journal: someone in the room edits the planning, and goes away. */
async function someoneEditsAndLeaves(world: World, planning: PlanningDoc, activityId: string, formats?: number[]): Promise<PlanningDoc> {
  const a = await openTab(planning, true, formats)
  await until(() => world.hasSnapshot, 'the room holds its first snapshot')
  select(a.tab.store, activityId)
  a.tab.store.moveSelection('down')
  a.tab.store.setTitle('Le titre de la veille')
  a.tab.sync.flush()
  await until(() => world.seq >= 1, 'the relay has persisted the edit')
  const edited = a.tab.store.doc
  a.stop()
  return edited
}

/** A tab, a fake dialog and what the answers touched: ticket 07's
 *  conversation with ticket 09's journal behind it, wired as `main.ts` does. */
async function conversation(planning: PlanningDoc, others: PlanningDoc[] = []) {
  const opened = await openTab(planning, false, undefined, others)
  const { tab, catchUp } = opened
  const ui = { shown: [] as Offer[], open: false, answers: null as OfferAnswers | null }
  const fakeUi: OfferUi = {
    show(offer, answers) { ui.shown.push(offer); ui.open = true; ui.answers = answers },
    close() { ui.open = false },
  }
  const log = { kept: [] as PlanningDoc[], said: [] as string[], copies: 0, pseudonym: '' }
  const offering = createOffering({
    sync: tab.sync, store: tab.store, ui: fakeUi,
    pseudonym: { get: () => log.pseudonym, set: (name) => { log.pseudonym = name } },
    keepVersion: (previous) => { log.kept.push(previous) },
    becomeCopy: () => {
      log.copies += 1
      tab.store.restoreDoc(copyPlanningFrom(tab.store.doc, { title: `${tab.store.doc.title} (copie)`, startDate: tab.store.doc.startDate }))
    },
    journal: {
      differs: () => catchUp.differs(tab.store.doc),
      adopt: () => { const room = catchUp.replay(); if (room !== null) tab.sync.adoptReplay(room.doc, room.state) },
      answered: () => { catchUp.answered() },
    },
    say: (message) => { log.said.push(message.key) },
  })
  catchUp.onChange(() => { offering.recheck() })
  return { ...opened, ui, log, offering }
}

test('alone, within a day of others editing: the journal replayed on a copy differs from my file, and nothing of it reaches my store', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    const edited = await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await openTab(doc, false)
    await until(() => me.catchUp.loaded, 'the journal was read')
    assert.equal(me.catchUp.differs(me.tab.store.doc), true)
    assert.equal(content(me.tab.store.doc), content(doc))
    assert.notEqual(content(me.tab.store.doc), content(edited))
    me.stop()
  })
})

/** Wait until `condition` holds (the transport's work is asynchronous). */
async function until(condition: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (condition()) return
    await pause(5)
  }
  throw new Error(`never happened: ${what}`)
}

test('alone with a journal that differs: the same dialog, with its own text', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await conversation(doc)
    await until(() => me.ui.open, 'the offer')
    assert.deepEqual(me.ui.shown, [{ kind: 'journal' }])
    me.stop()
  })
})

test('equal content asks nothing, the « modified » stamp and my own screen ignored', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    const edited = await someoneEditsAndLeaves(world, doc, id.montage)
    const saved = { ...edited, modified: '2026-12-17T08:00:00.000Z', view: { ...edited.view, blocks: { legend: { show: false } } } } as PlanningDoc
    const me = await conversation(saved)
    await until(() => me.catchUp.loaded, 'the journal was read')
    await pause(30)
    assert.deepEqual(me.ui.shown, [])
    me.stop()
  })
})

test('23 hours after the last connection the journal is still asked; 24 hours after the next one it is gone and nothing is offered', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    await world.tick(23 * HOUR)
    const early = await conversation(doc)
    await until(() => early.ui.open, 'the offer, 23 hours on')
    early.stop()
    await pause(20)
    await world.tick(24 * HOUR)
    const late = await conversation(doc)
    await pause(150)
    assert.equal(late.catchUp.loaded, false)
    assert.deepEqual(late.ui.shown, [])
    late.stop()
  })
})

test('a room nobody edited holds only whoever opened it first: nothing is offered', async () => {
  await inRelay(async (world) => {
    const { doc } = sample()
    const first = await openTab(doc, false)
    await until(() => world.hasSnapshot, 'the room holds its first snapshot')
    first.stop()
    await pause(20)
    const me = await conversation({ ...doc, title: 'Ma version' })
    await pause(150)
    assert.deepEqual(me.ui.shown, [])
    me.stop()
  })
})

test('a journal written in another format is not read: nothing is offered', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage, [FORMAT_VERSION + 1])
    const me = await conversation(doc)
    await pause(200)
    assert.deepEqual(me.ui.shown, [])
    me.stop()
  })
})

test('yes: I take the room\'s version, mine goes to the history, and what I do next is the room\'s, not a fork', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    const edited = await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await conversation(doc)
    await until(() => me.ui.open, 'the offer')
    const mine = me.tab.store.doc
    assert.equal(me.ui.answers!.accept('Léa'), true)
    assert.equal(content(me.tab.store.doc), content(edited))
    assert.deepEqual(me.log.kept, [mine])
    assert.ok(me.log.said.includes('Your version is in the history'))
    assert.equal(me.ui.open, false)
    select(me.tab.store, id.atelier)
    me.tab.store.moveSelection('down')
    me.tab.sync.flush()
    await until(() => world.seq >= 2, 'the relay has persisted my edit too')
    const afterwards = me.tab.store.doc
    assert.notEqual(content(afterwards), content(edited))
    me.stop()
    // whoever opens the ORIGINAL file alone later is told about my work too
    await pause(20)
    const next = await conversation(doc)
    await until(() => next.ui.open, 'the offer, the next time')
    next.ui.answers!.accept('Noa')
    assert.equal(content(next.tab.store.doc), content(afterwards))
    next.stop()
  })
})

test('no: the document becomes a copy with a new identity, and the old journal is not asked about again', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await conversation(doc)
    await until(() => me.ui.open, 'the offer')
    me.ui.answers!.decline()
    assert.equal(me.log.copies, 1)
    assert.notEqual(me.tab.store.doc.docId, doc.docId)
    assert.equal(me.ui.open, false)
    assert.equal(me.tab.sync.gate.accepted, false)
    me.stop()
  })
})

test('opening twice asks only the first time: yes WITHOUT saving, then reopening the old file, is silent', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const first = await conversation(doc)
    await until(() => first.ui.open, 'the offer')
    first.ui.answers!.accept('Léa') // and the file on disk stays the old one
    first.stop()
    await pause(20)
    const again = await conversation(doc)
    await until(() => again.catchUp.loaded, 'the journal was read the second time')
    await pause(30)
    assert.deepEqual(again.ui.shown, [])
    again.stop()
  })
})

test('no is remembered too; a room that has changed since is asked about again; another document is independent', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const first = await conversation(doc)
    await until(() => first.ui.open, 'the offer')
    first.ui.answers!.decline()
    first.stop()
    await pause(20)
    const silent = await conversation(doc)
    await until(() => silent.catchUp.loaded, 'the journal was read')
    await pause(30)
    assert.deepEqual(silent.ui.shown, [])
    silent.stop()
    // someone else works in the room afterwards: the state is no longer the one answered
    const worker = await openTab(doc, true)
    await pause(100)
    select(worker.tab.store, id.atelier)
    worker.tab.store.moveSelection('down')
    worker.tab.sync.flush()
    await until(() => world.seq >= 2, 'the relay has persisted the new edit')
    worker.stop()
    await pause(20)
    const changed = await conversation(doc)
    await until(() => changed.ui.open, 'the offer, the room having changed')
    assert.deepEqual(changed.ui.shown, [{ kind: 'journal' }])
    changed.stop()
    // another document has its own memory (and its own room)
    assert.equal(remembered.has('a-planning-of-another-room'), false)
  })
})

test('24 hours after the last person left, with no connection in between, there is no journal', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    await world.tick(24 * HOUR)
    const me = await conversation(doc)
    await pause(150)
    assert.equal(me.catchUp.loaded, false)
    assert.deepEqual(me.ui.shown, [])
    me.stop()
  })
})

test('someone arriving just after the journal was read replaces the dialog\'s words; it is not stacked', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await conversation(doc, [{ ...doc, title: 'La version de quelqu\'un d\'autre' }])
    await until(() => me.ui.open, 'the offer')
    await me.room.converge() // the other tab of this machine is heard
    assert.equal(me.ui.open, true)
    assert.deepEqual(me.ui.shown.map((offer) => offer.kind), ['journal', 'present'])
    me.stop()
  })
})

test('the catch-up dialog has its French text', () => {
  assert.ok(FR['A picasso with the same identity was edited by others in the last 24 hours, and your version does not match. Download their changes?'])
})

test('saying yes alone sends the room no more than the two snapshots of its restart, at that moment', async () => {
  await inRelay(async (world) => {
    const { doc, id } = sample()
    await someoneEditsAndLeaves(world, doc, id.montage)
    const me = await conversation(doc)
    await until(() => me.ui.open, 'the offer')
    const snaps: string[] = []
    me.tab.sync.connect(() => ({ kind: 'probe', send: (frame) => { if (frame.t === 'snap') snaps.push(frame.t) }, close() { /* nothing */ } }))
    me.ui.answers!.accept('Léa')
    await pause(100)
    assert.ok(snaps.length <= 2, `${snaps.length} snapshots`) // attach() and the hello after it each carry the fork state: harmless, peers ignore a snapshot unless waiting
    me.stop()
  })
})

// what a hostile or broken journal does: nothing is offered, nothing is thrown

test('the catch-up reads nothing it cannot trust: corrupt, foreign, oversized or unanchored journals offer nothing and throw nothing', () => {
  const { doc } = sample()
  const good = { doc: { docId: doc.docId, nodes: [] } as never, state: { v: SYNC_V, fv: FORMAT_VERSION } as never }
  const read = (feed: (c: CatchUp) => void, q = 3): { loaded: boolean; differs: boolean } => {
    const c = createCatchUp(FORMAT_VERSION)
    c.connecting()
    feed(c)
    c.ready(q)
    return { loaded: c.loaded, differs: c.differs(doc) }
  }
  const ops = (fv: number, count: number): never => ({ t: 'ops', a: 'x', fv, ops: Array.from({ length: count }, () => ({ k: 'set' })) }) as never
  // no snapshot at all
  assert.deepEqual(read(() => { /* nothing came */ }), { loaded: false, differs: false })
  // a snapshot of another format (the engine's own version is fine), or of none
  assert.deepEqual(read((c) => { c.snap(good.doc, { v: SYNC_V, fv: FORMAT_VERSION + 1 } as never) }), { loaded: false, differs: false })
  assert.deepEqual(read((c) => { c.snap(good.doc, { v: SYNC_V } as never) }), { loaded: false, differs: false })
  // data that make the engine or the planning builder throw
  assert.doesNotThrow(() => read((c) => { c.snap({ nodes: 7 } as never, good.state) }))
  assert.deepEqual(read((c) => { c.snap(null as never, good.state) }), { loaded: false, differs: false })
  assert.doesNotThrow(() => read((c) => { c.snap(good.doc, good.state); c.frame(ops(FORMAT_VERSION, 1)) }))
  // too many batches, too many operations
  assert.equal(read((c) => { c.snap(good.doc, good.state); for (let i = 0; i <= MAX_BATCHES; i++) c.frame(ops(FORMAT_VERSION, 0)) }).loaded, false)
  assert.equal(read((c) => { c.snap(good.doc, good.state); c.frame(ops(FORMAT_VERSION, MAX_OPS + 1)) }).loaded, false)
  // a clean one still reads
  assert.equal(read((c) => { c.snap(good.doc, good.state) }).loaded, true)
})
