// SPDX-License-Identifier: MIT
// The offer, as a conversation (sync spec, ticket 07; stories 7-24): this is
// what turns the pure decision (`offer.ts`) into a dialog that is raised, held,
// updated, closed, answered — and into what each answer does.
//
// No DOM here: the dialog is a `OfferUi` the shell hands in, and everything the
// answers touch outside the sync adapter (the history, the document's identity,
// the message area, what this computer remembers of the person) is a function
// handed in as well. That is what lets the room-of-replicas tests drive the
// whole conversation, and leaves the shell with nothing to decide.
//
//   - It looks again whenever the room's people change, whenever the planning
//     or the hands change (a gesture ends, a card closes) and when the gate
//     opens — and does so in EVERY mode: Lecture is asked too (story 7).
//   - It raises the dialog only while the hands are free (`store.busy`), so it
//     never steals a click or drops a drag (story 9). Held, it is simply asked
//     again at the next change; if the other has left meanwhile, never shown.
//   - Accepting: the pseudonym is remembered on this computer (never in the
//     file), the gate opens, and — when the room has a synchronised person —
//     its state replaces mine at once; what I gave up goes to the history and
//     the message says where. Declining: this document becomes a copy and
//     leaves the room.
//   - Asked once per arrival, closed when the other leaves, third parties who
//     decline never reach the others: all of that is `decideOffer`'s.

import type { PlanningDoc } from '../model.ts'
import type { Message } from '../messages.ts'
import type { EditorStore } from '../store.ts'
import { contentHash, decideOffer, noMemory } from './offer.ts'
import { cleanPseudonym } from './pseudonym.ts'
import type { Offer, OfferMemory } from './offer.ts'
import type { PlanningSync } from './replica.ts'

/** What the leader can do about the dialog that is on screen. */
export interface OfferAnswers {
  /** Yes, under this pseudonym. False — and nothing done — for an empty one. */
  accept(pseudonym: string): boolean
  decline(): void
  /** The dialog went away without an answer (the browser closed it): while
   *  the question stands it is put back. */
  dismissed(): void
}

/** The dialog, in whatever the shell makes it of. `show` is called again, with
 *  the same answers, when the offer's words change under it. */
export interface OfferUi {
  show(offer: Offer, answers: OfferAnswers, pseudonym: string): void
  close(): void
}

export interface OfferingDeps {
  sync: PlanningSync
  store: EditorStore
  ui: OfferUi
  /** What this computer remembers of the person: never in the file. */
  pseudonym: { get(): string; set(name: string): void }
  /** The version given up by saying yes goes to the history. */
  keepVersion(previous: PlanningDoc): void
  /** Give the planning on screen a new identity — a copy of itself, with its
   *  own history — and nothing else: leaving the room is done here. */
  becomeCopy(): void
  say(message: Message): void
  /** Called once the copy has left the room: where the shell joins the room
   *  of the new identity (alone there, until someone opens that file). */
  afterLeave?: () => void
  /** Ticket 09 (`catchup.ts`): the room's journal of the last 24 hours, read at
   *  the first connection and replayed on a copy. `differs`: its content is not
   *  this file's. `adopt`: alone, the leader said yes — the copy becomes my
   *  state. `answered`: whichever the answer, this room state is not offered again. */
  journal?: { differs(): boolean; adopt(): void; answered(): void }
  /** What the store does not know keeps the hands busy: a modal dialog open, a
   *  field being typed in. Asked only before the dialog first appears. */
  busy?: () => boolean
}

export interface Offering {
  /** The offer the dialog is showing now, or null. */
  readonly offer: Offer | null
  /** Look again now: the shell calls this when something it knows about, and the
   *  store does not (a dialog closed, a field left), may have freed the hands. */
  recheck(): void
  dispose(): void
}

export function createOffering(deps: OfferingDeps): Offering {
  const { sync, store, ui } = deps
  let memory: OfferMemory = noMemory
  let shown: { offer: Offer; key: string } | null = null
  /** In the middle of becoming a copy: the store's announcements are not read. */
  let leaving = false
  let hashed: { doc: PlanningDoc; hash: string } | null = null
  const hash = (): string => {
    if (hashed === null || hashed.doc !== store.doc) hashed = { doc: store.doc, hash: contentHash(store.doc) }
    return hashed.hash
  }

  const answers: OfferAnswers = {
    accept(name) {
      const pseudonym = cleanPseudonym(name)
      if (pseudonym === '') return false
      deps.pseudonym.set(pseudonym)
      const catchingUp = shown?.offer.kind === 'journal'
      sync.join()
      if (catchingUp && !sync.adopting) deps.journal?.adopt() // nobody holds the room's state: its journal does
      deps.journal?.answered()
      refresh()
      return true
    },
    dismissed() {
      shown = null
      refresh()
    },
    decline() {
      leaving = true
      deps.journal?.answered() // remembered under the identity that is about to be left
      try {
        sync.farewell() // while the room is still the one the others are in
        sync.leave() // and nothing more goes to it
        deps.becomeCopy() // the new identity: the same-machine channel follows
        deps.afterLeave?.()
      } finally { leaving = false }
      // a copy is a document of its own, in a room of its own: whoever opens
      // THAT file later is a new arrival like any other
      memory = noMemory
      deps.say({ key: 'This document becomes a copy', persistent: false })
      refresh()
    },
  }

  function refresh(): void {
    if (leaving) return
    const peers = sync.peerViews()
    const journal = deps.journal?.differs() === true
    // the common case, kept cheap: nobody here, nothing to say about the room
    if (sync.gate.accepted || (peers.length === 0 && !journal)) {
      memory = peers.length === 0 ? noMemory : decideOffer(memory, { accepted: true, hash: '', peers, mode: store.mode }).memory
      close()
      return
    }
    const decided = decideOffer(memory, { accepted: false, hash: hash(), peers, journalDiffers: journal, mode: store.mode })
    memory = decided.memory
    if (decided.offer === null) { close(); return }
    // the hands first: a held offer is looked at again when they are free
    if (shown === null && (store.busy || deps.busy?.() === true)) return
    const key = JSON.stringify(decided.offer)
    if (shown?.key === key) return
    shown = { offer: decided.offer, key }
    ui.show(decided.offer, answers, deps.pseudonym.get())
  }

  function close(): void {
    if (shown === null) return
    shown = null
    ui.close()
  }

  const stops = [
    sync.session.onPeers(refresh),
    store.subscribe(refresh),
    sync.gate.onChange(refresh),
    sync.onAdopted((previous) => {
      deps.keepVersion(previous)
      deps.say({ key: 'Your version is in the history', persistent: false })
    }),
  ]

  return {
    get offer() { return shown?.offer ?? null },
    recheck: refresh,
    dispose() { for (const stop of stops) stop(); close() },
  }
}
