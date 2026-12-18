// What leaves this machine when a picasso joins its room, and what the first
// row says when the relay cannot be reached (sync spec, ticket 05).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { configureApp } from '../../kernel/src/app.ts'
import type { Frame } from '../../kernel/src/sync/session.ts'
import { joinRoom, relayHost } from '../src/sync/relay.ts'
import { FR } from '../src/locale-fr.ts'
import { createSyncStatus, syncMark } from '../src/sync/status.ts'
import type { MakeLink, RelayHooks, RelayLink } from '../src/sync/relay.ts'
import { PICASSO_RELAY_HOST } from '../src/sync/room.ts'
import { camp, place } from './board-fixtures.ts'
import { createRoom, select } from './sync-rig.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  const [next, id] = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  doc = next
  return { doc, id }
}

/** A link that records everything it was given and sent, and can be told its state. */
function recorder() {
  const given: unknown[] = []
  const sent: Frame[] = []
  let link: RelayLink | undefined
  let hooks: RelayHooks | undefined
  const make: MakeLink = (url, key, name, _onFrame, h) => {
    hooks = h
    given.push(url, key, name)
    link = { kind: 'fake', onStatus: null, send: (f) => { sent.push(f) }, close() { /* nothing open */ } }
    return link
  }
  return { make, given, sent, hooks: () => hooks!, state: (s: 'connecting' | 'open' | 'closed') => link?.onStatus?.(s) }
}

test('the docId leaves only as a hash: not in the address, the key, the name or any frame', async () => {
  const { doc, id } = sample()
  const docId = doc.docId
  assert.ok(docId.length > 8)
  const room = createRoom(2, doc, 21, { accepted: [true, true] })
  const [a, b] = room.replicas
  const wire = recorder()
  const status = createSyncStatus()
  await joinRoom(a.sync, docId, status, { host: 'wss://relay.example', make: wire.make })
  select(a.store, id)
  a.store.moveSelection('down')
  b.store.setTitle('Un camp')
  await room.converge()
  assert.ok(room.net.sent.length > 0)
  assert.equal(wire.given.length, 3)
  // everything the relay's side was handed or told, and everything the local
  // network carried
  for (const sent of [JSON.stringify(wire.given), JSON.stringify(wire.sent), ...room.net.sent]) {
    assert.ok(!sent.includes(docId), 'the docId appeared in what was sent')
  }
  // and what it was handed is a derived room, not the document's identity
  assert.match(String(wire.given[0]), /^wss:\/\/relay\.example\/d\/d[A-Za-z0-9_-]{43}$/)
})

test('an unreachable relay is a mark in the first row, and goes when it answers', async () => {
  const { doc } = sample()
  const room = createRoom(1, doc, 22)
  const wire = recorder()
  const status = createSyncStatus()
  assert.equal(syncMark(status.relay, 'none'), null)
  await joinRoom(room.replicas[0].sync, doc.docId, status, { host: 'wss://relay.example', make: wire.make })
  assert.equal(status.relay, 'connecting')
  assert.equal(syncMark(status.relay, 'none'), null, 'connecting shows nothing: it would flash at every opening')
  const seen: string[] = []
  status.subscribe(() => seen.push(status.relay))
  wire.state('closed')
  assert.equal(syncMark(status.relay, 'none')?.kind, 'unreachable')
  wire.state('open')
  assert.equal(syncMark(status.relay, 'none'), null)
  assert.deepEqual(seen, ['closed', 'open'])
  // the store goes on being edited: nothing threw, nothing is blocked
  assert.equal(room.replicas[0].store.mode, 'edit')
})

test('a drop after the relay was open says so, and keeps saying so while it retries, until it is back', async () => {
  const { doc } = sample()
  const room = createRoom(1, doc, 23)
  const wire = recorder()
  const status = createSyncStatus()
  await joinRoom(room.replicas[0].sync, doc.docId, status, { host: 'wss://relay.example', make: wire.make })
  const mark = () => syncMark(status.relay, 'none', status.wasOpen)
  wire.state('open')
  assert.equal(mark(), null)
  wire.state('closed')
  assert.equal(mark()?.kind, 'disconnected')
  assert.equal(mark()?.text, 'Disconnected — your changes will go out on return')
  assert.equal(FR[mark()!.text], 'Déconnecté — vos modifications partiront au retour', 'the words a leader reads, through the catalogue')
  wire.state('connecting')
  assert.equal(mark()?.kind, 'disconnected', 'a retry in progress is not a return')
  wire.state('closed')
  assert.equal(mark()?.kind, 'disconnected')
  wire.state('open')
  assert.equal(mark(), null, 'back')
  // leaving the room for another begins afresh: not a drop
  status.begin()
  assert.equal(mark(), null)
  wire.state('closed')
  assert.equal(mark()?.kind, 'unreachable', 'never opened in this room: the other case')
  // and a format that does not match still outranks both
  assert.equal(syncMark('closed', 'update-me', true)?.kind, 'update-me')
})

test('a version that does not match outranks an unreachable relay in the first row', () => {
  assert.equal(syncMark('closed', 'update-me')?.kind, 'update-me')
  assert.equal(syncMark('open', 'update-them')?.kind, 'update-them')
})

test('the relay is Picasso’s own, and never Bento’s', () => {
  // the kernel's own default is still Bento's: an app that did not say where
  // its relay is must not get there by accident
  assert.throws(() => relayHost(), /no relay host configured/)
  configureApp({ appId: 'picasso', appName: 'Picasso', manifestUrl: 'https://example.invalid/m.json', version: 'dev', syncHost: PICASSO_RELAY_HOST })
  assert.equal(relayHost(), PICASSO_RELAY_HOST)
  assert.doesNotMatch(relayHost(), /bento/i)
})

test('a developer override is read only from a real origin, and can never be Bento’s', () => {
  configureApp({ appId: 'picasso', appName: 'Picasso', manifestUrl: 'https://example.invalid/m.json', version: 'dev', syncHost: PICASSO_RELAY_HOST })
  const g = globalThis as unknown as Record<string, unknown>
  const stored: Record<string, string> = { 'picasso-sync-url': 'ws://localhost:8787' }
  g.localStorage = { getItem: (k: string) => stored[k] ?? null, setItem() { /* unused */ }, removeItem() { /* unused */ } }
  try {
    // no location: an opaque, shared origin (file://) — the override is ignored
    assert.equal(relayHost(), PICASSO_RELAY_HOST)
    g.location = { protocol: 'https:', origin: 'https://camp.example' }
    assert.equal(relayHost(), 'ws://localhost:8787')
    stored['picasso-sync-url'] = 'wss://sync.bento.page'
    assert.equal(relayHost(), PICASSO_RELAY_HOST)
    stored['picasso-sync-url'] = ''
    assert.equal(relayHost(), PICASSO_RELAY_HOST)
  } finally {
    delete g.localStorage
    delete g.location
  }
})

test('a snapshot or a ready signal from the room is not acted on before I accept', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 23, { accepted: [false, true] })
  const [a, b] = room.replicas
  const wire = recorder()
  await joinRoom(a.sync, doc.docId, createSyncStatus(), { host: 'wss://relay.example', make: wire.make })
  // b has done something, and the room offers its snapshot to a
  select(b.store, id)
  b.store.moveSelection('down')
  b.sync.flush()
  const offered = b.sync.session.snapshot()
  const before = JSON.stringify(a.store.doc)
  wire.hooks().onSnap(offered.doc, offered.state)
  assert.equal(JSON.stringify(a.store.doc), before, 'a snapshot was applied before acceptance')
  // the room's replay is done: nothing of ours is offered, and no snapshot is asked for
  assert.equal(wire.hooks().onReady(new Set(), 0), false)
  assert.equal(wire.sent.filter((f) => f.t === 'ops').length, 0)
  // once accepted, the same snapshot is taken
  a.sync.gate.accept()
  wire.hooks().onSnap(offered.doc, offered.state)
  assert.notEqual(JSON.stringify(a.store.doc), before)
})
