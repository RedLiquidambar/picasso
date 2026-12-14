// SPDX-License-Identifier: MIT
// Presence only, until the person has agreed (sync spec, ticket 05; stories 5,
// and the format refusal of story 36).
//
// A picasso that opens joins its room and says « I am here » — nothing else.
// What it hears that is not presence is ignored, and what it would say that is
// not presence is not said, until `accept()` (the dialog is ticket 07). Without
// that, whoever holds a copy of the file could rewrite the one on a leader's
// screen merely by opening theirs.
//
// Every frame also carries the FORMAT VERSION of the planning it speaks for
// (`fv`). A frame from a peer at another version — or from a build that does not
// say — is dropped whole, whatever its kind, before the session reads it: no
// document, no operation and no presence crosses between two formats, because
// the CRDT's state is indexed by identifiers whose arrangement a format change
// moves (collab-design, point 15). What is recorded instead is THAT it
// happened, so the first row can say « update Picasso ».
//
// One frame reaches a gate before it can stamp anything: the `hello` the session
// sends while it is being built. A peer hears it with no `fv`, records that
// actor as « unspoken » — and hears the stamped `hello` the adapter sends right
// after installing the gate, which clears it. Nothing of that first frame is
// delivered to the session either way, and the mark never outlasts the two
// frames (pinned by a test). A real old build is the same case without the
// second frame, and stays recorded: that is the point.
//
// This module is pure. `installGate` is the one place that touches the kernel's
// session, and it does so without editing it: see its comment.

import type { SyncSession } from '../../../kernel/src/sync/session.ts'
import type { Frame } from '../../../kernel/src/sync/session.ts'
import { createEmitter } from './status.ts'
import type { FormatMismatch } from './status.ts'

/** The frames that carry no document: who is here, and who left. */
const PRESENCE_KINDS: ReadonlySet<string> = new Set(['hello', 'p', 'bye'])

/** A frame as it travels: the kernel's, plus the format version we stamp. */
export type GatedFrame = Frame & { fv?: number }

export interface Gate {
  readonly formatVersion: number
  readonly accepted: boolean
  /** Deliver this frame to the session? Records a peer at another format. */
  inbound(frame: GatedFrame): boolean
  /** The frame to send, stamped with our format — or null: not yet allowed. */
  outbound(frame: GatedFrame): GatedFrame | null
  /** From now on documents and operations are exchanged. Idempotent. */
  accept(): void
  mismatch(): FormatMismatch
  /** Called when `accepted` or `mismatch()` may have changed. */
  onChange(fn: () => void): () => void
}

export function createGate(formatVersion: number, options: { accepted?: boolean } = {}): Gate {
  let accepted = options.accepted ?? false
  /** actor → the format it last spoke, for as long as it differs from ours;
   *  'unspoken' is a build that does not say (distinct from « no entry »). */
  const foreign = new Map<string, number | 'unspoken'>()
  const { emit: changed, subscribe } = createEmitter()

  const gate: Gate = {
    formatVersion,
    get accepted() { return accepted },
    inbound(frame) {
      if (frame.t === 'bye') {
        // a departure is heard whatever the format: it only clears a record
        if (foreign.delete(frame.a)) changed()
        return true
      }
      if (frame.fv !== formatVersion) {
        const theirs = frame.fv ?? 'unspoken'
        if (foreign.get(frame.a) !== theirs) {
          foreign.set(frame.a, theirs)
          changed()
        }
        return false
      }
      if (foreign.delete(frame.a)) changed()
      return accepted || PRESENCE_KINDS.has(frame.t)
    },
    outbound(frame) {
      if (!accepted && !PRESENCE_KINDS.has(frame.t)) return null
      return { ...frame, fv: formatVersion }
    },
    accept() {
      if (accepted) return
      accepted = true
      changed()
    },
    mismatch() {
      let result: FormatMismatch = 'none'
      for (const theirs of foreign.values()) {
        if (theirs !== 'unspoken' && theirs > formatVersion) return 'update-me'
        result = 'update-them'
      }
      return result
    },
    onChange: subscribe,
  }
  return gate
}

/** The two private methods of the session this adapter stands in front of. */
interface Gateable {
  onFrame(frame: Frame): void
  send(frame: Frame): void
}

/**
 * Put the gate in front of EVERY door of the session: the same-machine channel
 * the session opens by itself, and any transport added later, both of which
 * call `this.onFrame` / `this.send` on the instance.
 *
 * Without editing the kernel (a shared zone), by shadowing those two methods on
 * this one instance. It leans on two private names, so it checks they exist and
 * throws at once if a kernel change ever renames them — a test builds a session
 * on every run, so the break is loud, never a gate that quietly lets all through.
 * If this ever needs more than two methods, the answer is a small
 * backward-compatible hook in the kernel's session, not more shadowing.
 */
export function installGate(session: SyncSession, gate: Gate): void {
  const target = session as unknown as Gateable
  const proto = Object.getPrototypeOf(session) as Gateable
  if (typeof proto.onFrame !== 'function' || typeof proto.send !== 'function') {
    throw new Error('the sync session no longer has onFrame/send: the presence gate cannot be installed')
  }
  const onFrame = proto.onFrame
  const send = proto.send
  target.onFrame = (frame) => { if (gate.inbound(frame)) onFrame.call(session, frame) }
  target.send = (frame) => {
    const out = gate.outbound(frame)
    if (out !== null) send.call(session, out)
  }
}
