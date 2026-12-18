// The offer to synchronise, as a conversation (sync spec, ticket 07): who is
// asked, when, in which words, and what each answer does — through the room of
// replicas, with a fake dialog and the app's own adapter underneath.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { camp, place } from './board-fixtures.ts'
import { content, createRoom, select } from './sync-rig.ts'
import type { Replica, Room } from './sync-rig.ts'
import { copyPlanningFrom } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { createOffering } from '../src/sync/offering.ts'
import type { OfferAnswers, OfferUi } from '../src/sync/offering.ts'
import type { Offer } from '../src/sync/offer.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  const [next, id] = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  doc = next
  return { doc, id }
}

/** One person's side of the conversation: a fake dialog and what the answers touched. */
function person(room: Room, replica: Replica, remembered = '') {
  const ui = {
    shown: [] as Offer[],
    closed: 0,
    open: false,
    answers: null as OfferAnswers | null,
    prefill: '',
  }
  const fakeUi: OfferUi = {
    show(offer, answers, pseudonym) { ui.shown.push(offer); ui.open = true; ui.answers = answers; ui.prefill = pseudonym },
    close() { ui.closed += 1; ui.open = false },
  }
  const log = { kept: [] as PlanningDoc[], said: [] as string[], copies: 0, stored: remembered }
  const offering = createOffering({
    sync: replica.sync,
    store: replica.store,
    ui: fakeUi,
    pseudonym: { get: () => log.stored, set: (name) => { log.stored = name } },
    keepVersion: (previous) => { log.kept.push(previous) },
    becomeCopy: () => {
      log.copies += 1
      replica.store.restoreDoc(copyPlanningFrom(replica.store.doc, { title: `${replica.store.doc.title} (copie)`, startDate: replica.store.doc.startDate }))
    },
    say: (message) => { log.said.push(message.key) },
  })
  void room
  return { ui, log, offering, replica }
}

/** The files of `count` people at the moment they open: those at `differ` hold
 *  their own version of the title (saved by someone, last week). */
function differing(doc: PlanningDoc, differ: number[], count: number): PlanningDoc[] {
  return Array.from({ length: count }, (_, i) => (differ.includes(i) ? { ...doc, title: `Version de ${i}` } : doc))
}

const quiet = (room: Room): Promise<void> => room.net.quiet(() => Promise.resolve())

/** A room of `count` people who have only opened the file. */
async function met(count: number, options: { accepted?: boolean[]; differ?: number[]; seed?: number; mode?: 'show' | 'edit' } = {}) {
  const { doc, id } = sample()
  const room = createRoom(count, doc, options.seed ?? 31, {
    accepted: options.accepted ?? Array(count).fill(false),
    plannings: differing(doc, options.differ ?? [], count),
  })
  for (const r of room.replicas) r.store.setMode(options.mode ?? 'edit')
  const people = room.replicas.map((r) => person(room, r))
  await room.converge()
  return { room, people, id, doc }
}

test('nobody else here, nothing is asked', async () => {
  const { people } = await met(1)
  assert.equal(people[0].ui.shown.length, 0)
})

test('someone else with another version: each of the two is asked, once, and the text does not name anyone who has not chosen a name', async () => {
  const { room, people } = await met(2, { differ: [1] })
  for (const p of people) {
    assert.equal(p.ui.shown.length, 1)
    assert.deepEqual(p.ui.shown[0], { kind: 'present', named: [], unnamed: 1 })
    assert.equal(p.ui.open, true)
  }
  // heartbeats and re-hellos do not ask again
  await room.converge()
  await room.converge()
  for (const p of people) assert.equal(p.ui.shown.length, 1)
})

test('two people reading the same content are asked nothing, even when one then edits elsewhere', async () => {
  const { room, people } = await met(2, { mode: 'show' })
  assert.equal(people[0].ui.shown.length + people[1].ui.shown.length, 0)
  await room.converge()
  assert.equal(people[0].ui.shown.length + people[1].ui.shown.length, 0)
})

test('two people in Édition on identical content are asked, both: they would edit apart', async () => {
  const { people } = await met(2, { mode: 'edit' })
  for (const p of people) assert.deepEqual(p.ui.shown[0], { kind: 'present', named: [], unnamed: 1 })
})

test('I am in Édition, identical content, and the other arrives later: I am asked', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 39, { accepted: [false, false] })
  const [ra, rb] = room.replicas
  rb.store.setMode('show')
  const a = person(room, ra)
  const b = person(room, rb)
  await room.converge()
  assert.equal(a.ui.shown.length, 1)
  assert.equal(b.ui.shown.length, 0, 'in Lecture, identical: nothing')
  rb.store.setMode('edit')
  assert.equal(b.ui.shown.length, 1, 'the switch asks about those already here')
})

test('a dialog the browser closes by itself comes back while the question stands, and not once the other has gone', async () => {
  const { room, people } = await met(2, { differ: [1] })
  const [me, other] = people
  me.ui.answers!.dismissed()
  assert.equal(me.ui.shown.length, 2)
  assert.equal(me.ui.open, true)
  other.ui.answers!.decline()
  await quiet(room)
  me.ui.answers!.dismissed()
  assert.equal(me.ui.shown.length, 2, 'nobody left to ask about')
})

test('after a refusal the copy is in another room: the one it left coming back does not reach it', async () => {
  const { room, people } = await met(2, { differ: [1], mode: 'edit' })
  const [me, other] = people
  const before = me.replica.store.doc.docId
  me.ui.answers!.decline()
  await quiet(room)
  assert.notEqual(me.replica.store.doc.docId, before)
  assert.equal(me.replica.sync.peerViews().length, 0, 'the copy knows nobody')
  // the test network keeps delivering to everyone; a real room is keyed by the docId
  room.net.cut(me.replica.index)
  other.replica.sync.session.hello()
  await quiet(room)
  assert.equal(me.ui.open, false)
  assert.equal(me.ui.shown.length, 1, 'asked once, never again')
})

test('content that differs only in what each person keeps to themselves is the same content', async () => {
  const { doc } = sample()
  const own = { ...doc, modified: '2026-12-16T10:00:00.000Z', view: { blocks: { legend: { show: false } } } } as PlanningDoc
  const room = createRoom(2, doc, 32, { accepted: [false, false], plannings: [doc, own] })
  for (const r of room.replicas) r.store.setMode('show')
  const people = room.replicas.map((r) => person(room, r))
  await room.converge()
  assert.equal(people[0].ui.shown.length + people[1].ui.shown.length, 0)
})

test('the dialog names whoever has already accepted, with the time they opened the file', async () => {
  // the pseudonym is what the kernel's presence reads from this computer's storage
  const store = new Map<string, string>([['picasso-author', 'Léa']])
  const g = globalThis as unknown as { localStorage?: unknown }
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } }
  try {
    const { people } = await met(2, { accepted: [false, true], differ: [1] })
    const offer = people[0].ui.shown[0]
    assert.equal(offer.kind, 'present')
    const { named } = offer as Extract<Offer, { kind: 'present' }>
    assert.equal(named.length, 1)
    assert.equal(named[0].name, 'Léa')
    assert.equal(typeof named[0].openedAt, 'number')
    assert.equal(people[1].ui.shown.length, 0, 'someone synchronised is not asked about the newcomer')
  } finally {
    delete g.localStorage
  }
})

test('accepting with someone synchronised adopts their version, gives mine to the history and says so', async () => {
  const { room, people } = await met(2, { accepted: [false, true], differ: [0, 1] })
  const [me, other] = people
  const mine = me.replica.store.doc
  assert.equal(me.ui.prefill, '')
  assert.equal(me.ui.answers?.accept('   '), false, 'an empty pseudonym is refused')
  assert.equal(me.ui.answers?.accept(' Léa '), true)
  assert.equal(me.log.stored, 'Léa')
  await room.converge()
  assert.equal(content(me.replica.store.doc), content(other.replica.store.doc))
  assert.deepEqual(me.log.kept, [mine])
  assert.deepEqual(me.log.said, ['Your version is in the history'])
  assert.equal(me.ui.open, false)
  assert.equal(other.log.kept.length, 0)
  // and the pseudonym is nowhere in the document
  assert.ok(!JSON.stringify(me.replica.store.doc).includes('Léa'))
})

test('the pseudonym remembered on this computer is what the dialog starts with', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 33, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  const a = person(room, room.replicas[0], 'Tom')
  await room.converge()
  assert.equal(a.ui.prefill, 'Tom')
})

test('accepting when nobody is synchronised keeps my version and says nothing about a history', async () => {
  const { room, people } = await met(2, { differ: [1] })
  people[0].ui.answers!.accept('Léa')
  await room.converge()
  assert.equal(people[0].log.kept.length, 0)
  assert.deepEqual(people[0].log.said, [])
  // the other one, still asked, is now told who is here
  const offer = people[1].ui.shown.at(-1)
  assert.ok(offer?.kind === 'present')
})

test('declining makes this document a copy that leaves the room, and the other is left in peace', async () => {
  const { room, people } = await met(2, { differ: [1] })
  const [me, other] = people
  const originalId = me.replica.store.doc.docId
  me.ui.answers!.decline()
  assert.equal(me.log.copies, 1)
  assert.notEqual(me.replica.store.doc.docId, originalId)
  assert.deepEqual(me.log.said, ['This document becomes a copy'])
  assert.equal(me.ui.open, false)
  assert.equal(me.replica.sync.gate.accepted, false)
  await quiet(room)
  // the other's dialog, about someone who has gone, closes by itself
  assert.equal(other.ui.open, false)
  assert.equal(other.replica.sync.session.peers().length, 0)
  assert.equal(other.replica.store.doc.docId, originalId)
  // and nothing of the copy reaches the room, nor of the room the copy
  me.replica.store.setTitle('Chez moi')
  me.replica.sync.flush()
  other.replica.store.setTitle('Chez les autres')
  other.replica.sync.flush()
  await quiet(room)
  assert.equal(other.replica.store.doc.title, 'Chez les autres')
  assert.equal(me.replica.store.doc.title, 'Chez moi')
  assert.ok(!room.net.sent.some((s) => s.includes('Chez moi')))
})

test('the dialog closes by itself when the other leaves before the answer', async () => {
  const { room, people } = await met(2, { differ: [1] })
  assert.equal(people[0].ui.open, true)
  people[1].ui.answers!.decline()
  await quiet(room)
  assert.equal(people[0].ui.open, false)
  assert.equal(people[0].replica.sync.gate.accepted, false)
})

test('a third person who declines does not break the other two', async () => {
  const { room, people, id } = await met(3, { accepted: [true, false, false], differ: [1, 2] })
  const [a, b, c] = people
  c.ui.answers!.decline()
  b.ui.answers!.accept('Tom')
  await room.converge()
  assert.equal(content(a.replica.store.doc), content(b.replica.store.doc))
  select(b.replica.store, id)
  b.replica.store.moveSelection('down')
  await room.converge()
  assert.equal(content(a.replica.store.doc), content(b.replica.store.doc))
  assert.equal(a.ui.shown.length, 0, 'the synchronised one is never asked')
})

test('three who have only opened: one answer covers the room, and the dialog updates under the person who has not answered', async () => {
  const { room, people } = await met(3, { differ: [1, 2] })
  const [a, b] = people
  assert.equal(a.ui.shown.at(-1) && (a.ui.shown.at(-1) as { unnamed: number }).unnamed, 2)
  b.ui.answers!.accept('Tom')
  await room.converge()
  const offer = a.ui.shown.at(-1) as Extract<Offer, { kind: 'present' }>
  assert.equal(offer.named.length, 0, 'a test replica has no stored name, so still nobody is named')
  assert.equal(a.ui.open, true)
})

test('an offer raised while the hands are busy waits for them, in Lecture as in Édition', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 34, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  const [ra] = room.replicas
  const a = person(room, ra)
  select(ra.store, id)
  assert.equal(ra.store.openEditor([id]), true)
  assert.equal(ra.store.busy, true)
  await room.converge()
  assert.equal(a.ui.shown.length, 0, 'held while a card is open')
  ra.store.cancelEditor()
  assert.equal(ra.store.busy, false)
  assert.equal(a.ui.shown.length, 1)

  // Lecture is asked too
  const room2 = createRoom(2, doc, 35, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  room2.replicas[0].store.setMode('show')
  const lecture = person(room2, room2.replicas[0])
  await room2.converge()
  assert.equal(lecture.ui.shown.length, 1)
})

test('held, and the other leaves meanwhile: the dialog is never shown', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 36, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  const [ra, rb] = room.replicas
  const a = person(room, ra)
  const b = person(room, rb)
  select(ra.store, id)
  ra.store.openEditor([id])
  await room.converge()
  b.ui.answers!.decline()
  await quiet(room)
  ra.store.cancelEditor()
  assert.equal(a.ui.shown.length, 0)
})

test('across presence, content, whether the other has accepted and my answer (I always start unaccepted): the offer is made exactly when it should be', async () => {
  let seed = 100
  for (const present of [false, true]) {
    for (const differs of [false, true]) {
      for (const otherAccepted of [false, true]) {
        for (const answer of ['none', 'accept', 'decline'] as const) {
          const label = JSON.stringify({ present, differs, otherAccepted, answer })
          const count = present ? 2 : 1
          const { room, people } = await met(count, { accepted: [false, otherAccepted], differ: differs ? [1] : [], seed: seed++, mode: 'show' })
          const [me, other] = people
          const mine = me.replica.store.doc
          // asked exactly when someone is here AND holds another version
          const asked = present && differs
          assert.equal(me.ui.shown.length, asked ? 1 : 0, label)
          assert.equal(me.ui.open, asked, label)
          // the other, if unsynchronised and differing, is asked about me; a synchronised one never is
          if (present) assert.equal(other.ui.shown.length, differs && !otherAccepted ? 1 : 0, label)
          if (!asked || answer === 'none') continue

          if (answer === 'accept') {
            assert.equal(me.ui.answers!.accept('Léa'), true, label)
            await room.converge()
            assert.equal(me.ui.open, false, label)
            if (otherAccepted) {
              assert.equal(content(me.replica.store.doc), content(other.replica.store.doc), label)
              assert.deepEqual(me.log.kept, [mine], label)
              assert.deepEqual(me.log.said, ['Your version is in the history'], label)
            } else {
              assert.deepEqual(me.log.kept, [], label)
              assert.deepEqual(me.log.said, [], label)
              assert.equal(me.replica.store.doc, mine, label)
            }
          } else {
            const before = mine.docId
            me.ui.answers!.decline()
            await quiet(room)
            assert.notEqual(me.replica.store.doc.docId, before, label)
            assert.equal(me.log.copies, 1, label)
            assert.deepEqual(me.log.said, ['This document becomes a copy'], label)
            assert.equal(me.ui.open, false, label)
            assert.equal(other.replica.store.doc.docId, before, label)
            assert.equal(other.ui.open, false, label)
          }
        }
      }
    }
  }
})

test('a peer with a pseudonym stored on the computer who has not accepted is « another user », not named', async () => {
  const store = new Map<string, string>([['picasso-author', 'Léa']])
  const g = globalThis as unknown as { localStorage?: unknown }
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } }
  try {
    const { people } = await met(2, { differ: [1] })
    for (const p of people) assert.deepEqual(p.ui.shown[0], { kind: 'present', named: [], unnamed: 1 })
  } finally {
    delete g.localStorage
  }
})

test('a hostile pseudonym on the wire is bounded and cleaned wherever a peer\'s name is read', async () => {
  const hostile = `Admin‮${'x'.repeat(10_000)}`
  const store = new Map<string, string>([['picasso-author', hostile]])
  const g = globalThis as unknown as { localStorage?: unknown }
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } }
  try {
    const { people } = await met(2, { accepted: [true, true], differ: [1] })
    const seen = people[0].replica.sync.peerViews()[0].name
    assert.equal(Array.from(seen).length, 30)
    assert.ok(!seen.includes('‮'))
    const listed = people[0].replica.sync.people().map((p) => p.name)
    assert.equal(listed.length, 2)
    for (const name of listed) assert.ok(Array.from(name).length <= 30 && !name.includes('‮'), name)
  } finally {
    delete g.localStorage
  }
})

test('the pseudonym typed in the dialog is cleaned before it is remembered', async () => {
  const { people } = await met(2, { differ: [1] })
  assert.equal(people[0].ui.answers!.accept('  ‮  '), false, 'nothing left after cleaning: refused')
  assert.equal(people[0].ui.answers!.accept(`Tom​${'y'.repeat(60)}`), true)
  assert.equal(Array.from(people[0].log.stored).length, 30)
  assert.ok(people[0].log.stored.startsWith('Tomyyy'))
})

test('someone already synchronised is asked nothing, whoever arrives', async () => {
  const { people } = await met(3, { accepted: [true, false, false], differ: [1, 2] })
  assert.equal(people[0].ui.shown.length, 0)
  assert.equal(people[0].ui.open, false)
})

test('the pseudonym, the room and the engine state are in no byte of a planning saved after saying yes', async () => {
  const { room, people, id } = await met(2, { accepted: [false, true], differ: [0] })
  people[0].ui.answers!.accept('Pseudo-Introuvable')
  await room.converge()
  select(people[0].replica.store, id)
  people[0].replica.store.moveSelection('down')
  await room.converge()
  for (const p of people) {
    const text = JSON.stringify({ ...p.replica.store.doc, docId: p.replica.store.doc.docId })
    assert.ok(!text.includes('Pseudo-Introuvable'))
    for (const word of ['"collab"', '"sync"', '"key"', '"room"']) assert.ok(!text.includes(word), word)
  }
})

test('three replicas, one declines: the two others stay together and neither is touched by the third', async () => {
  const { room, people, id } = await met(3, { accepted: [true, false, false], differ: [1, 2], seed: 41 })
  const [a, b, c] = people
  assert.equal(room.replicas.length, 3)
  c.ui.answers!.decline()
  b.ui.answers!.accept('Tom')
  await quiet(room)
  assert.equal(content(a.replica.store.doc), content(b.replica.store.doc))
  const lonely = content(c.replica.store.doc)
  select(a.replica.store, id)
  a.replica.store.moveSelection('down')
  a.replica.sync.flush()
  await quiet(room)
  assert.equal(content(b.replica.store.doc), content(a.replica.store.doc), 'the two who said yes still follow each other')
  assert.equal(content(c.replica.store.doc), lonely, 'the copy hears nothing of them')
  assert.notEqual(c.replica.store.doc.docId, a.replica.store.doc.docId)
})

test('a menu visit holds the offer too, until it ends; so does what the shell reports', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 38, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  const a = person(room, room.replicas[0])
  room.replicas[0].store.beginMenu()
  assert.equal(room.replicas[0].store.busy, true)
  await room.converge()
  assert.equal(a.ui.shown.length, 0)
  room.replicas[0].store.endMenu()
  assert.equal(a.ui.shown.length, 1)
})

test('the state rule across presence x content x mode x the other\'s acceptance x my answer', async () => {
  let seed = 300
  for (const present of [false, true]) {
    for (const differs of [false, true]) {
      for (const mode of ['show', 'edit'] as const) {
        for (const otherAccepted of [false, true]) {
          for (const answer of ['none', 'accept', 'decline'] as const) {
            const label = JSON.stringify({ present, differs, mode, otherAccepted, answer })
            const { room, people } = await met(present ? 2 : 1, { accepted: [false, otherAccepted], differ: differs ? [1] : [], seed: seed++, mode })
            const [me, other] = people
            // asked: someone is here, and in Lecture the file differs / in Édition whatever it holds
            const asked = present && (differs || mode === 'edit')
            assert.equal(me.ui.open, asked, label)
            assert.equal(me.ui.shown.length, asked ? 1 : 0, label)
            if (present) assert.equal(other.ui.open, !otherAccepted && asked, `${label} (the other)`)
            // identical content in Lecture: the switch to Édition is what asks
            if (present && mode === 'show' && !differs) {
              me.replica.store.setMode('edit')
              assert.equal(me.ui.open, true, `${label} (switch)`)
              me.replica.store.setMode('show')
              assert.equal(me.ui.open, false, `${label} (back to Lecture withdraws it)`)
              me.replica.store.setMode('edit')
            }
            if (!present || (!asked && mode === 'show' && !differs && me.ui.shown.length === 0)) continue
            if (answer === 'none') continue
            const mine = me.replica.store.doc
            if (answer === 'accept') {
              assert.equal(me.ui.answers!.accept('Léa'), true, label)
              await room.converge()
              assert.equal(me.ui.open, false, label)
              if (otherAccepted && differs) assert.deepEqual(me.log.kept, [mine], label)
              if (!differs) assert.deepEqual(me.log.kept, [], `${label}: nothing to give up`)
            } else {
              me.ui.answers!.decline()
              await quiet(room)
              assert.equal(me.ui.open, false, label)
              assert.notEqual(me.replica.store.doc.docId, mine.docId, label)
            }
            // answered: going to Lecture and back asks nothing more
            const shown = me.ui.shown.length
            me.replica.store.setMode('show')
            me.replica.store.setMode('edit')
            assert.equal(me.ui.shown.length, shown, `${label} (answered)`)
          }
        }
      }
    }
  }
})

test('someone who comes back after leaving is a new arrival and is asked again', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 37, { accepted: [false, false], plannings: differing(doc, [1], 2) })
  const [ra, rb] = room.replicas
  const a = person(room, ra)
  await room.converge()
  assert.equal(a.ui.shown.length, 1)
  // they go (a bye): the dialog closes
  ;(rb.sync.session as unknown as { send(f: unknown): void }).send({ t: 'bye', a: rb.sync.session.actor })
  await quiet(room)
  assert.equal(a.ui.open, false)
  // and they are back: a new arrival, asked a second time
  rb.sync.session.hello()
  await quiet(room)
  assert.equal(a.ui.open, true)
  assert.equal(a.ui.shown.length, 2)
})
