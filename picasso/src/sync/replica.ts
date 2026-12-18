// SPDX-License-Identifier: MIT
// The adapter between the kernel's sync session and Picasso's store (sync
// spec, « The adapter between the engine and the store »; collab-design
// points 1, 4 and 5).
//
// The session wants a document it can mutate in place; the store never lets an
// instantiated snapshot change. So the session is handed a MIRROR — the
// planning in its wire form (`wire.ts`), a private object this module owns —
// and the two are kept in step by copying, never by sharing:
//
//   local edit   store → `toWire(store.doc)` replaces the mirror → the session
//                diffs it against its shadow and sends the difference;
//   remote batch the session applies ops to the mirror → `fromWire` builds a
//                NEW planning from it, `repairPlanning` makes it valid, and the
//                store takes it as the current state (`applyRemote`): not an
//                undo entry, and no snapshot already in the store is touched.
//
// A repair is not hidden: it is written back into the mirror and flushed, so it
// travels like any other change and every replica ends in the same place.
//
// The session needs `window` and a BroadcastChannel, so this module is checked
// in its own project (tsconfig.sync.json) — the model's stays DOM-free — and
// is reached by the shell (`main.ts`: attach, join the room, the offer).

import { SyncEngine, shape } from '../../../kernel/src/sync/crdt.ts'
import type { SyncStateJSON } from '../../../kernel/src/sync/crdt.ts'
import { SyncSession } from '../../../kernel/src/sync/session.ts'
import type { Frame, FrameFilter, HostStore, SyncDoc, SyncHost, Transport } from '../../../kernel/src/sync/session.ts'
import type { EditorStore } from '../store.ts'
import { FORMAT_VERSION } from '../model/types.ts'
import type { PlanningDoc } from '../model/types.ts'
import { contentHash, decodeStamp, encodeStamp } from './offer.ts'
import type { PeerView } from './offer.ts'
import { PRESENCE_KINDS, createGate } from './gate.ts'
import { lsGet } from '../../../kernel/src/storage.ts'
import { PSEUDONYM_KEY } from './offer.ts'
import { peerName } from './pseudonym.ts'
import type { PresentPerson } from './peers-on-board.ts'
import type { Gate } from './gate.ts'
import { repairPlanning } from './repair.ts'
import { fromWire, toWire } from './wire.ts'
import type { WireDoc } from './wire.ts'

/** The engine bound to the wire document: one flat list, `nodes`, and no text
 *  register — a name is a whole value, last writer wins. */
const WIRE_SHAPE = shape('nodes', null, '\u0000no-text')

export class PlanningEngine extends SyncEngine {
  constructor(actor: string) { super(actor, WIRE_SHAPE) }
}

/** What the session finds in `collab`: it only asks that something be there,
 *  so that it neither mints credentials nor reads saved state (the file keeps
 *  none). The mirror is never written to a file. */
const NO_CREDENTIALS = { room: '', key: '' }

export interface PlanningSync {
  readonly session: SyncSession
  /** What may cross: presence only until `gate.accept()` (ticket 05; the dialog
   *  that calls it is ticket 07), and nothing at all from another format. */
  readonly gate: Gate
  /** Plug a transport in (the fake network of the tests; the relay's later). */
  connect(make: (docId: string, onFrame: (frame: Frame) => void) => Transport): Transport
  disconnect(transport: Transport): void
  /** Send what has been changed locally and not yet sent, now. */
  flush(): void
  /** Everything a remote batch needed from the planning has been done: the
   *  store holds its result and a repair, if any, has gone out. */
  settled(): Promise<void>
  /** Who is here, as the offer reads them (ticket 07). */
  peerViews(): PeerView[]
  /** Everyone the board should show (ticket 08): this screen's person
   *  (`me`) and the colleagues who have said yes, as presence tells them —
   *  nobody before this person has said yes themselves. */
  people(): PresentPerson[]
  /** Called whenever who is here, or what they have selected, may have changed. */
  onPeopleChange(fn: () => void): () => void
  /** The person said yes (ticket 07). Opens the gate and, when someone in the
   *  room is already synchronised, asks them for the room's state: `adopting`
   *  is true until it has been taken. */
  join(): void
  readonly adopting: boolean
  /** The room's state has replaced this planning; `previous` is what was on
   *  screen. Not called when the two held the same content. */
  onAdopted(fn: (previous: PlanningDoc) => void): () => void
  /** Ticket 09: alone in the room, take the state its journal describes
   *  (`catchup.ts`) as mine, as `join()` would from a person who held it. */
  adoptReplay(doc: SyncDoc, state: SyncStateJSON): void
  /** Say goodbye to the room as it is NOW. It must be said before the
   *  planning takes another identity: the kernel moves its same-machine
   *  channel the moment the `docId` changes, and a goodbye sent after would
   *  go to a room nobody is in. */
  farewell(): void
  /** Out of the room: drop every transport the app plugged in (the relay's),
   *  so that nothing said afterwards reaches it. Called after `farewell()` and
   *  BEFORE the planning takes its new identity: that change is what makes the
   *  kernel move its same-machine channel to the new `docId` by itself, and it
   *  must find no transport left to carry a stray presence to the old room. */
  leave(): void
}

export interface AttachOptions {
  /** Start already accepted. Only the test rig does: production opens
   *  in presence only, and the leader's answer is what accepts. */
  accepted?: boolean
  /** The format this replica speaks; defaults to this build's. */
  formatVersion?: number
}

export function attachSync(store: EditorStore, options: AttachOptions = {}): PlanningSync {
  const withCredentials = (wire: WireDoc): WireDoc => ({ ...wire, collab: NO_CREDENTIALS })
  let mirror = withCredentials(toWire(store.doc))
  /** The planning the mirror was last built from or given to, to know a store
   *  announcement that changed nothing about the planning (a selection). */
  let lastDoc = store.doc
  let applyingRemote = false
  /** The selection as presence last said it, to announce only a real change. */
  let lastSelected = JSON.stringify(store.selection.ids)
  const listeners = new Map<string, Set<() => void>>()
  let pendingRepair: Promise<void> = Promise.resolve()
  // what presence says about me (offer.ts): when the file was opened, and the
  // answer once given. `rooted`: I said yes with nobody synchronised to adopt
  // from — if an earlier such person turns up, one of us must adopt the other.
  const openedAt = Date.now()
  let acceptedAt: number | undefined = options.accepted === true ? openedAt : undefined
  let waiting = false
  let rooted = false
  const adoptedListeners = new Set<(previous: PlanningDoc) => void>()
  const transports: Transport[] = []

  const hostStore: HostStore = {
    get doc() { return mirror as unknown as SyncDoc },
    on(event, fn) {
      const set = listeners.get(event) ?? new Set()
      set.add(fn)
      listeners.set(event, set)
    },
    emit(event) { for (const fn of [...(listeners.get(event) ?? [])]) fn() },
    commit(fn) { fn() },
    // The kernel's hook is called after a remote batch, and its name lies here:
    // « unsaved » is not a flag. `store.dirty` is computed from the planning's
    // content against the file's, so `applyRemote` already did the work.
    setDirty() { /* nothing to set */ },
  }

  /** Where the engine has put a node: its position key, for the mirror's order. */
  const orderOf = (id: string): string | undefined => session?.state.pos[id]?.o

  const host: SyncHost = {
    store: hostStore,
    heal() { return false }, // repairs are ours: see the 'remote' handler below
    clampView() { return false },
    presence() {
      return {
        at: encodeStamp({
          h: contentHash(store.doc), o: openedAt,
          ...(acceptedAt === undefined ? {} : { a: acceptedAt }),
          ...(waiting ? { w: true as const } : {}),
        }),
        sel: [...store.selection.ids],
      }
    },
    changeEvents: ['remote'],
    structureEvents: [],
    // a person's selection is part of where they are: say it when it changes
    presenceEvents: ['selection'],
    carriesMedia() { return false },
    engine: PlanningEngine as unknown as SyncHost['engine'],
  }

  // a local change: copy the planning into the mirror, tell the session
  store.subscribe(() => {
    const selected = JSON.stringify(store.selection.ids)
    if (selected !== lastSelected) { lastSelected = selected; hostStore.emit('selection') }
    if (applyingRemote || store.doc === lastDoc) return
    lastDoc = store.doc
    mirror = withCredentials(toWire(store.doc, orderOf))
    hostStore.emit('doc')
  })

  // a remote batch has been applied to the mirror, in place
  hostStore.on('remote', () => {
    const merged = fromWire(mirror, store.doc)
    const repaired = repairPlanning(merged)
    if (repaired !== merged) {
      mirror = withCredentials(toWire(repaired, orderOf))
      // the session is still inside its own apply: it will take a diff only
      // once that has returned
      pendingRepair = pendingRepair.then(() => session.flush())
    }
    applyingRemote = true
    try { store.applyRemote(repaired) } finally { applyingRemote = false }
    lastDoc = store.doc
  })

  const session = new SyncSession(host)
  const gate = createGate(options.formatVersion ?? FORMAT_VERSION, { accepted: options.accepted ?? false })
  // `session.send` (a frame the session did not mint: a room state handed to
  // someone who asked, a goodbye) and `session.attach` (start over from the
  // document and state now in the mirror: adopting the room) are public in the
  // kernel for this; the adoption and decline tests exercise both.

  const views = (): PeerView[] => session.peers().map((p) => ({ actor: p.actor, name: peerName(p.name), stamp: decodeStamp(p.slide) }))
  const holders = (): PeerView[] => views().filter((v) => v.stamp?.a !== undefined && v.stamp.w !== true)

  /** Take the room's state as mine: the planning it describes, and the engine
   *  state that goes with it, so that what follows is the room's history and
   *  not a second one. Nothing of mine was ever sent (the gate), and what I
   *  held goes to the history through `onAdopted`. */
  function takeRoomState(doc: SyncDoc, state: SyncStateJSON): void {
    const previous = store.doc
    waiting = false
    rooted = false
    mirror = { ...(JSON.parse(JSON.stringify(doc)) as WireDoc), collab: { ...NO_CREDENTIALS, sync: state } } as unknown as WireDoc
    const next = fromWire(mirror, previous)
    applyingRemote = true
    try { store.applyRemote(next) } finally { applyingRemote = false }
    lastDoc = store.doc
    session.attach() // the engine restarts from the state in the mirror; its hello says who I now am
    if (contentHash(previous) !== contentHash(next)) for (const fn of [...adoptedListeners]) fn(previous)
  }

  const filter: FrameFilter = {
    inbound(frame) {
      if (!gate.inbound(frame)) return false
      // and what the room does meanwhile is read after the state, not before it
      if (waiting && !PRESENCE_KINDS.has(frame.t) && frame.t !== 'snap') return false
      if (frame.t === 'hello' && gate.accepted && !waiting && decodeStamp(frame.p.slide)?.w === true) {
        // someone who has just said yes wants the room's state: hand them mine
        const { doc, state } = session.snapshot()
        session.send({ t: 'snap', a: session.actor, doc, state })
      }
      if (frame.t === 'snap') {
        // a snapshot is read by whoever asked for one, and by no one else:
        // merging two documents is not what this app does
        if (waiting) takeRoomState(frame.doc, frame.state)
        return false
      }
      return true
    },
    // While I wait for the room's state what I did before saying yes must not
    // leave in answer to someone's `need`: only presence does
    outbound: (frame) => (waiting && !PRESENCE_KINDS.has(frame.t) ? null : gate.outbound(frame)),
  }
  session.frameFilter = filter
  // the hello the session sent while it was being built left before the gate
  // could stamp it; say it again, stamped
  session.hello()
  // accepting is what lets the room's state flow: ask for it
  gate.onChange(() => { if (gate.accepted) session.hello() })

  // two people who said yes at the same moment, each with nobody to adopt
  // from, hold two documents: the later adopts the earlier, so every replica
  // ends on one (the earlier by `acceptedAt`, then by actor)
  session.onPeers(() => {
    // the one I was waiting for has gone: no state is coming, mine stays
    if (waiting && holders().length === 0) {
      waiting = false
      rooted = true
      session.hello()
      return
    }
    if (!rooted || waiting || acceptedAt === undefined) return
    const mine = contentHash(store.doc)
    const earlier = holders().some((v) => {
      const at = v.stamp!.a!
      return v.stamp!.h !== mine && (at < acceptedAt! || (at === acceptedAt && v.actor < session.actor))
    })
    if (!earlier) return
    waiting = true
    session.hello()
  })

  return {
    session,
    gate,
    connect: (make) => {
      const transport = session.addTransport(make)
      transports.push(transport)
      return transport
    },
    disconnect: (transport) => {
      const at = transports.indexOf(transport)
      if (at >= 0) transports.splice(at, 1)
      session.removeTransport(transport)
    },
    flush: () => session.flush(),
    settled: () => pendingRepair,
    peerViews: views,
    people() {
      if (!gate.accepted) return []
      const mine: PresentPerson = {
        actor: session.actor, name: peerName(lsGet(PSEUDONYM_KEY)), since: openedAt,
        sel: [...store.selection.ids], me: true,
      }
      const theirs = session.peers().flatMap((p): PresentPerson[] => {
        const stamp = decodeStamp(p.slide)
        // a person who has not said yes is not in the room's work yet
        if (stamp?.a === undefined) return []
        return [{ actor: p.actor, name: peerName(p.name), since: stamp.o, sel: p.sel, ...(p.away === true ? { away: true } : {}) }]
      })
      return [mine, ...theirs]
    },
    onPeopleChange(fn) {
      const offPeers = session.onPeers(fn)
      const offGate = gate.onChange(fn)
      return () => { offPeers(); offGate() }
    },
    join() {
      if (gate.accepted) return
      acceptedAt = Date.now()
      waiting = holders().length > 0
      rooted = !waiting
      gate.accept() // its hello carries the stamp above
    },
    get adopting() { return waiting },
    onAdopted(fn) {
      adoptedListeners.add(fn)
      return () => adoptedListeners.delete(fn)
    },
    adoptReplay(doc, state) {
      takeRoomState(doc, state)
      rooted = true // alone with it, as after saying yes with nobody to adopt from
    },
    farewell() { session.send({ t: 'bye', a: session.actor }) },
    leave() {
      for (const transport of transports.splice(0)) session.removeTransport(transport)
    },
  }
}
