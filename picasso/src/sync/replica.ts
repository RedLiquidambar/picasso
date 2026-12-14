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
// is not yet reached by the shell: wiring the app to it is ticket 05 and 07.

import { SyncEngine, shape } from '../../../kernel/src/sync/crdt.ts'
import { SyncSession } from '../../../kernel/src/sync/session.ts'
import type { Frame, HostStore, SyncDoc, SyncHost, Transport } from '../../../kernel/src/sync/session.ts'
import type { EditorStore } from '../store.ts'
import { FORMAT_VERSION } from '../model/types.ts'
import { createGate, installGate } from './gate.ts'
import type { Gate } from './gate.ts'
import { repairPlanning } from './repair.ts'
import { fromWire, toWire } from './wire.ts'
import type { WireDoc } from './wire.ts'

/** The engine bound to the wire document: one flat list, `nodes`, and no text
 *  register — a name is a whole value, last writer wins. */
const WIRE_SHAPE = shape('nodes', null, '\u0000no-text')

class PlanningEngine extends SyncEngine {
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
  const listeners = new Map<string, Set<() => void>>()
  let pendingRepair: Promise<void> = Promise.resolve()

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
    presence() { return { at: '', sel: [...store.selection.ids] } },
    changeEvents: ['remote'],
    structureEvents: [],
    presenceEvents: [],
    carriesMedia() { return false },
    engine: PlanningEngine as unknown as SyncHost['engine'],
  }

  // a local change: copy the planning into the mirror, tell the session
  store.subscribe(() => {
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
  installGate(session, gate)
  // the hello the session sent while it was being built left before the gate
  // could stamp it; say it again, stamped
  session.hello()
  // accepting is what lets the room's state flow: ask for it
  gate.onChange(() => { if (gate.accepted) session.hello() })

  return {
    session,
    gate,
    connect: (make) => session.addTransport(make),
    disconnect: (transport) => session.removeTransport(transport),
    flush: () => session.flush(),
    settled: () => pendingRepair,
  }
}
