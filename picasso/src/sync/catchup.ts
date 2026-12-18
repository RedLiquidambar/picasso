// SPDX-License-Identifier: MIT
// Catching up on the room's last 24 hours (sync spec, ticket 09; stories
// 25-29): what a person who opens a picasso ALONE is told when others have
// edited it in the room since this file was written.
//
// The relay's replay (kernel `OnlineTransport`) hands a joiner the room's
// newest snapshot, then the operations after it, then `ready`. While the
// leader has not said yes the adapter applies none of it (`gate.ts`): it is
// COLLECTED here instead — never touching the store — and, at `ready`,
// REPLAYED onto a copy: a scratch engine restored from the snapshot's state,
// fed the operations, its wire document turned into the planning it describes
// (`fromWire`). That copy is compared with the open document by `contentHash`
// — the shared content only, `modified` and each person's own screen left out
// — and equal contents ask nothing.
//
// Abstentions (nothing is ever offered on a doubt): the room has seen no
// operation at all (`q === 0`: nobody has edited anything, a snapshot there is
// merely whoever opened the room first), no snapshot came (a replay that began
// midway), a frame or the snapshot came from another format (the snapshot
// carries `fv` in its state, stamped by `relay.ts`), the engine state is not
// this build's, the journal is larger than any planning's day (`MAX_*`), or
// reading it THROWS: the data come from anyone who holds the file, so any
// failure is « nothing to offer », never an exception into the offer.
//
// Asked once per room state: the answer (yes or no) is remembered on this
// computer, per document, as the hash of the state it was given about (`memory`,
// never in the file). The same state is not offered again; a room that changed is.
//
// Pure: no DOM, no storage. `replica.ts` takes the copy as the room's state
// when the leader says yes (`adoptReplay`).

import { SYNC_V } from '../../../kernel/src/sync/crdt.ts'
import type { Op, SyncStateJSON } from '../../../kernel/src/sync/crdt.ts'
import type { Frame, SyncDoc } from '../../../kernel/src/sync/session.ts'
import type { PlanningDoc } from '../model/types.ts'
import { contentHash } from './offer.ts'
import { PlanningEngine } from './replica.ts'
import { fromWire } from './wire.ts'
import type { WireDoc } from './wire.ts'

/** The room as the journal leaves it: the document and the engine state that
 *  goes with it, ready to be taken as one's own (`adoptReplay`). */
export interface Replay { doc: SyncDoc; state: SyncStateJSON }

/** More than this is not a day of a planning's edits: no offer. */
export const MAX_BATCHES = 5000
export const MAX_OPS = 50_000

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** The snapshot, then the operation batches after it, in the order they came.
 *  Null where the journal cannot be read with confidence (see above). */
export function replayJournal(snap: Replay | null, batches: readonly Op[][], q: number): Replay | null {
  if (q <= 0 || snap === null || snap.state.v !== SYNC_V) return null
  if (!Array.isArray((snap.doc as { nodes?: unknown } | null)?.nodes)) return null // not a planning's wire form
  const doc = clone(snap.doc)
  const engine = PlanningEngine.fromJSON('journal-replay', clone(snap.state))
  for (const ops of batches) engine.apply(doc, ops)
  return { doc, state: clone(engine.toJSON()) }
}

/** What this computer remembers, for one document, of the room state it last answered. */
export interface AnsweredMemory { get(): string | null; set(hash: string): void }

export interface CatchUp {
  /** The relay's hooks (`relay.ts` feeds them, nothing else does). */
  connecting(): void
  snap(doc: SyncDoc, state: SyncStateJSON): void
  frame(frame: Frame & { fv?: number }): void
  ready(q: number): void
  /** The journal was read and can be replayed. */
  readonly loaded: boolean
  /** The room's last 24 hours hold changes this planning does not, and were not answered. */
  differs(mine: PlanningDoc): boolean
  /** The room as a copy, to be adopted: null when there is nothing to adopt. */
  replay(): Replay | null
  /** Called when `differs` may have changed (the journal was just read, or answered). */
  onChange(fn: () => void): () => void
  /** Answered, yes or no: this room state is remembered and not offered again. */
  answered(): void
}

export function createCatchUp(formatVersion: number, memory?: AnsweredMemory): CatchUp {
  let snap: Replay | null = null
  let batches: Op[][] = []
  let opCount = 0
  let unreadable = false
  let firstReplayRead = false
  let replayed: Replay | null = null
  let lastMine: PlanningDoc | null = null
  let verdict: { doc: PlanningDoc; differs: boolean; roomHash: string | null } | null = null
  const listeners = new Set<() => void>()
  const changed = (): void => { for (const fn of [...listeners]) fn() }

  const judge = (mine: PlanningDoc): { differs: boolean; roomHash: string | null } => {
    if (replayed === null) return { differs: false, roomHash: null }
    try {
      const wire = replayed.doc as unknown as WireDoc
      // built on the room's own identity, so the same state hashes the same whichever copy asks
      const roomHash = contentHash(fromWire(wire, { ...mine, docId: wire.docId }))
      return { differs: roomHash !== contentHash(mine) && roomHash !== memory?.get(), roomHash }
    } catch (error) {
      console.info('[picasso-sync] the room’s journal could not be read; nothing is offered', error)
      return { differs: false, roomHash: null }
    }
  }

  return {
    // each connection begins a replay of its own; only the first one counts
    connecting() { if (!firstReplayRead) { snap = null; batches = []; opCount = 0; unreadable = false } },
    snap(doc, state) {
      if (firstReplayRead) return
      snap = { doc, state }
      // the snapshot is stamped with the format of whoever wrote it
      if ((state as { fv?: number }).fv !== formatVersion) unreadable = true
    },
    frame(frame) {
      if (firstReplayRead || frame.t !== 'ops') return
      if (frame.fv !== formatVersion) { unreadable = true; return }
      batches.push(frame.ops)
      opCount += frame.ops.length
      if (batches.length > MAX_BATCHES || opCount > MAX_OPS) { unreadable = true; batches = [] }
    },
    ready(q) {
      if (firstReplayRead) return
      firstReplayRead = true
      try {
        replayed = unreadable ? null : replayJournal(snap, batches, q)
      } catch (error) {
        console.info('[picasso-sync] the room’s journal could not be replayed; nothing is offered', error)
        replayed = null
      }
      snap = null
      batches = []
      changed()
    },
    get loaded() { return replayed !== null },
    differs(mine) {
      lastMine = mine
      if (verdict === null || verdict.doc !== mine) verdict = { doc: mine, ...judge(mine) }
      return verdict.differs
    },
    replay: () => replayed,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    answered() {
      const roomHash = lastMine === null ? null : (verdict?.doc === lastMine ? verdict.roomHash : judge(lastMine).roomHash)
      if (roomHash !== null) memory?.set(roomHash)
      verdict = null
      changed()
    },
  }
}
