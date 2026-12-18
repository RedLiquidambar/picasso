// Seeing each other, and staying connected (sync, ticket 08; stories 57-64,
// 70-73). Driven through the room of replicas: real stores, the real session
// and adapter and gate, a network that can be cut.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createHash } from 'node:crypto'
import { createHistory } from '../src/history.ts'
import type { HistoryEntry } from '../src/history.ts'
import { touchModified } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { readingOrder } from '../src/board/navigate.ts'
import { peersOnBoard } from '../src/sync/peers-on-board.ts'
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
  put('veillee', { dayId: day1, trackId: hiboux, start: '20:00', end: '21:30', label: 'Veillée' })
  return { doc, id }
}

const order = (doc: PlanningDoc): string[] => readingOrder(layoutBoard(doc, { mode: 'edit' })).map((x) => x.id)

test('a person\'s selection reaches the others, with their pseudonym, and clears when they let go', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 81)
  const [a, b] = room.replicas
  await room.converge() // they have met; from here on only presence beats carry a selection (no hello)
  const beat = () => room.net.quiet(async () => { /* nothing to settle */ })
  select(a.store, id.bois)
  await beat()
  const seenByB = b.sync.people().find((p) => !p.me)!
  assert.deepEqual(seenByB.sel, [id.bois])
  assert.equal(seenByB.actor, a.sync.session.actor)
  assert.equal(typeof seenByB.name, 'string')
  assert.equal(b.sync.people().filter((p) => p.me).length, 1)
  // and the board data says which box carries it
  const view = peersOnBoard(b.sync.people(), order(b.store.doc))
  assert.equal(view.boxes.get(id.bois)?.bubbles.length, 1)
  select(a.store, id.montage)
  await beat()
  assert.deepEqual(b.sync.people().find((p) => !p.me)!.sel, [id.montage])
})

test('everyone paints a person in the same colour, and stacks two people on one activity the same way', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 82)
  const [a, b, c] = room.replicas
  select(a.store, id.bois)
  select(b.store, id.bois)
  select(c.store, id.montage)
  await room.converge()
  const views = room.replicas.map((r) => peersOnBoard(r.sync.people(), order(r.store.doc)))
  const colorOf = (view: typeof views[number], actor: string) => view.people.find((p) => p.actor === actor)!.color
  for (const r of room.replicas) {
    const actor = r.sync.session.actor
    assert.equal(new Set(views.map((v) => colorOf(v, actor))).size, 1, 'one colour per person on every screen')
  }
  assert.equal(new Set(views[0].people.map((p) => p.color)).size, 3)
  // the third screen sees both on the same box, stacked
  const stacked = views[2].boxes.get(id.bois)!.bubbles.map((x) => x.actor)
  assert.deepEqual([...stacked].sort(), [a.sync.session.actor, b.sync.session.actor].sort())
  // and the first sees only the other: its own selection carries no colleague's ring
  assert.deepEqual(views[0].boxes.get(id.bois)!.bubbles.map((x) => x.actor), [b.sync.session.actor])
  assert.deepEqual(views[0].boxes.get(id.montage)!.bubbles.map((x) => x.actor), [c.sync.session.actor])
})

test('a selection of several activities carries one bubble, on the first in reading order', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 83)
  const [a, b] = room.replicas
  select(a.store, id.veillee)
  const layout = layoutBoard(a.store.doc, { mode: 'edit' })
  for (const other of [id.bois, id.montage]) {
    a.store.clickBoard({ activityId: other, column: layout.boxes.find((x) => x.activityId === other)!.column, add: true })
  }
  assert.equal(a.store.selection.ids.length, 3)
  await room.converge()
  const view = peersOnBoard(b.sync.people(), order(b.store.doc))
  const withBubble = [...view.boxes].filter(([, m]) => m.bubbles.length > 0).map(([k]) => k)
  assert.equal(view.boxes.size, 3)
  assert.deepEqual(withBubble, [order(b.store.doc).find((x) => [id.veillee, id.bois, id.montage].includes(x))])
})

test('a colleague whose tab is in the background is shown away, not gone', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 84)
  const [a, b] = room.replicas
  const g = globalThis as unknown as { document?: unknown }
  g.document = { hidden: true }
  try {
    select(a.store, id.bois) // presence is said again, now with the tab hidden
    await room.converge()
  } finally { delete g.document }
  assert.equal(b.sync.people().find((p) => !p.me)!.away, true)
  select(a.store, id.montage)
  await room.converge()
  assert.equal(b.sync.people().find((p) => !p.me)!.away, undefined, 'back in the foreground')
})

test('nobody is shown before this person has said yes, and a colleague who has not said yes is not shown either', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 85, { accepted: [true, false, true] })
  const [a, b, c] = room.replicas
  select(a.store, id.bois)
  select(b.store, id.montage)
  await room.converge()
  assert.deepEqual(b.sync.people(), [], 'I have not agreed to anything yet')
  assert.deepEqual(c.sync.people().map((p) => p.actor).sort(), [a.sync.session.actor, c.sync.session.actor].sort(), 'b has not said yes')
})

test('what a colleague is dragging does not move on my board, and nothing of it is sent, until the drop', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 86)
  const [a, b] = room.replicas
  select(a.store, id.bois)
  await room.converge()
  const before = content(b.store.doc)
  const framesBefore = room.net.sent.length
  const metrics = { originX: 0, originY: 0, columnEdges: [0, 100, 200, 300, 400], pxPerMinute: 1 }
  assert.equal(a.store.beginGesture({ kind: 'move', ids: [id.bois] }, metrics, { x: 150, y: 0 }), true)
  a.store.pointerAt({ x: 60, y: 30 }, { copy: false })
  a.store.pointerAt({ x: 10, y: 90 }, { copy: false })
  assert.equal(a.store.gesturing, true)
  a.sync.flush()
  await room.converge()
  assert.equal(content(b.store.doc), before, 'the board has not moved')
  const sinceDrag = room.net.sent.slice(framesBefore).map((s) => (JSON.parse(s) as { t: string }).t)
  assert.ok(!sinceDrag.includes('ops'), `only presence travelled during the drag: ${sinceDrag.join(',')}`)
  a.store.commitGesture()
  await room.converge()
  assert.notEqual(content(b.store.doc), before, 'the drop arrives')
  assert.equal(content(b.store.doc), content(a.store.doc))
})

// ── a drop, and the return ──


test('editing goes on during a drop; on the return what was done goes out, merges by the same rules and ends identical', async () => {
  const { doc, id } = sample()
  const room = createRoom(3, doc, 87)
  const [a, b, c] = room.replicas
  await room.converge()
  room.net.cut(0)
  // a edits while cut: two things, one of which b also edits
  select(a.store, id.bois)
  assert.equal(a.store.moveSelection('down'), true)
  a.store.setTitle('Camp de printemps')
  a.store.renameTrack(a.store.doc.tracks[0].id, 'Hiboux A')
  b.store.renameTrack(b.store.doc.tracks[0].id, 'Hiboux B')
  select(c.store, id.veillee)
  c.store.moveSelection('up')
  room.net.tick()
  const alone = content(a.store.doc)
  assert.notEqual(alone, content(b.store.doc), 'a is apart')
  await room.converge()
  // identical everywhere, and nothing done during the drop is lost
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.equal(content(b.store.doc), content(c.store.doc))
  assert.equal(a.store.doc.title, 'Camp de printemps')
  assert.ok(['Hiboux A', 'Hiboux B'].includes(a.store.doc.tracks[0].label), 'one of the two renames won, by the same rule everywhere')
  const moved = (r: typeof a) => r.store.doc.activities.find((x) => x.id === id.bois)!
  assert.deepEqual([moved(b).start, moved(b).end], [moved(a).start, moved(a).end])
  assert.notEqual(moved(a).start, '10:00', 'a\'s move went out on the return')
  assert.notEqual(c.store.doc.activities.find((x) => x.id === id.veillee)!.start, '20:00', 'and c\'s, made meanwhile, was not lost')
  for (const r of room.replicas) assert.deepEqual(r.invalid, [])
})

test('closing the page before the return leaves the unsent work in the saved file and in the history', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 88)
  const [a, b] = room.replicas
  await room.converge()
  // the local history, wired as the shell wires it
  let now = Date.UTC(2026, 11, 18, 9, 0)
  const timers: Array<{ at: number; fn: () => void }> = []
  const rows: HistoryEntry[] = []
  const history = createHistory({
    clock: { now: () => now, later: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return () => { timers.splice(timers.indexOf(t), 1) } } },
    hash: async (text) => createHash('sha256').update(text).digest('hex'),
    storage: {
      async list(docId) { return rows.filter((e) => e.docId === docId).sort((x, y) => y.at - x.at) },
      async put(entry) { const at = entry.id ?? rows.length + 1; const i = rows.findIndex((e) => e.id === at); const row = { ...entry, id: at }; if (i >= 0) rows[i] = row; else rows.push(row); return at },
      async remove() { /* nothing is thinned here */ },
      async clear() { rows.length = 0 },
    },
  })
  const onDisk = a.store.doc
  await history.open(onDisk)
  a.store.subscribe(() => history.changed(a.store.doc, a.store.dirty))

  room.net.cut(0) // the relay drops
  select(a.store, id.bois)
  a.store.moveSelection('down')
  a.store.setTitle('Camp de printemps')
  select(b.store, id.montage)
  b.store.moveSelection('down')
  room.net.tick()
  assert.notEqual(content(a.store.doc), content(b.store.doc), 'what a did has not gone out')

  // 1. the file saved now holds it: the saved file is the planning, not the wire.
  // `savePlanning` stamps the planning (`touchModified`) and the kernel embeds
  // `JSON.stringify(doc)` (`serializeWith`, which needs a parsed HTML shell and
  // so cannot be called here: JSON.stringify is its one transformation)
  const file = JSON.parse(JSON.stringify(touchModified(a.store.doc, '2026-12-18T10:00:00.000Z'))) as PlanningDoc
  assert.equal('collab' in (file as unknown as Record<string, unknown>), false)
  assert.equal(file.title, 'Camp de printemps')
  assert.notEqual(file.activities.find((x) => x.id === id.bois)!.start, '10:00')
  assert.equal(content(file), content({ ...a.store.doc, modified: file.modified }), 'the file is the screen')

  // 2. so does the local history, written when the page is hidden, and offered back
  now += 100
  await history.flush()
  await history.idle()
  const later = createHistory({
    clock: { now: () => now, later: () => () => { /* nothing runs */ } },
    hash: async (text) => createHash('sha256').update(text).digest('hex'),
    storage: {
      async list(docId) { return rows.filter((e) => e.docId === docId) },
      async put() { return 1 }, async remove() { /* none */ }, async clear() { /* none */ },
    },
  })
  const opening = await later.open(onDisk)
  assert.equal(opening?.kind, 'offer')
  const restored = later.restore((opening as { entry: HistoryEntry }).entry, onDisk)
  assert.equal(restored.title, 'Camp de printemps')
  assert.deepEqual(restored.activities.find((x) => x.id === id.bois), a.store.doc.activities.find((x) => x.id === id.bois))
})

test("a tab going to the background says so through the kernel's own visibility event", async () => {
  const handlers: Array<() => void> = []
  const fake = { hidden: false, addEventListener: (type: string, fn: () => void) => { if (type === 'visibilitychange') handlers.push(fn) } }
  const g = globalThis as unknown as { document?: unknown }
  g.document = fake
  try {
    const { doc } = sample()
    const room = createRoom(2, doc, 89)
    const [, b] = room.replicas
    await room.converge()
    assert.ok(handlers.length >= 2, 'each session listens for visibilitychange')
    const sentBefore = room.net.sent.length
    fake.hidden = true
    for (const fn of handlers) fn()
    await room.net.quiet(async () => { /* nothing to settle */ })
    const frames = room.net.sent.slice(sentBefore).map((x) => JSON.parse(x) as { t: string; p?: { away?: boolean } })
    assert.ok(frames.some((f) => f.t === 'p' && f.p?.away === true), 'a presence frame carrying away went out')
    assert.ok(frames.every((f) => f.t === 'p'), 'nothing but presence')
    assert.equal(b.sync.people().find((p) => !p.me)!.away, true)
    fake.hidden = false
    for (const fn of handlers) fn()
    await room.net.quiet(async () => { /* nothing to settle */ })
    assert.equal(b.sync.people().find((p) => !p.me)!.away, undefined)
  } finally { delete g.document }
})

test('a selection that changes in the middle of a drag travels as presence, and the document still does not', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 90)
  const [a, b] = room.replicas
  select(a.store, id.bois)
  await room.converge()
  const before = content(b.store.doc)
  const metrics = { originX: 0, originY: 0, columnEdges: [0, 100, 200, 300, 400], pxPerMinute: 1 }
  assert.equal(a.store.beginGesture({ kind: 'move', ids: [id.bois] }, metrics, { x: 150, y: 0 }), true)
  a.store.pointerAt({ x: 60, y: 40 }, { copy: false })
  const sentBefore = room.net.sent.length
  const layout = layoutBoard(a.store.doc, { mode: 'edit' })
  a.store.clickBoard({ activityId: id.montage, column: layout.boxes.find((x) => x.activityId === id.montage)!.column })
  await room.net.quiet(async () => { /* nothing to settle */ })
  const kinds = new Set(room.net.sent.slice(sentBefore).map((x) => (JSON.parse(x) as { t: string }).t))
  assert.ok([...kinds].every((k) => k === 'p'), `only presence travelled: ${[...kinds].join(',')}`)
  assert.deepEqual(b.sync.people().find((p) => !p.me)!.sel, a.store.selection.ids, 'what B sees is what A holds, whatever the store did with the click')
  assert.equal(content(b.store.doc), before, 'the board has not moved')
})
