// SPDX-License-Identifier: MIT
// The offer to synchronise: WHEN it is made, to whom it speaks, and in which
// words (sync spec, ticket 07; stories 8-12, 18, 22, 23, 26-29).
//
// Pure data, no DOM, no kernel. The shell raises the dialog, `offering.ts`
// drives it; this module only decides, from what presence says, and is tested
// in isolation and through the room of replicas.
//
// What presence carries. The kernel's presence has one free string, `slide`
// (« where this person is »), which a planning has no use for; the app puts a
// STAMP in it: a hash of the SHARED content (what synchronising would
// exchange, `modified` and each person's own screen left out), the moment the
// file was opened, and whether the person has accepted (and when). Content is
// compared by hash so that nothing of the document leaves a machine before its
// owner agreed (`gate.ts`).
//
// The rule, in one line each:
//   - someone else is present whose content differs: ONE offer, naming those
//     who have accepted (« Léa, ouvert à 14 h 02 »), « un autre utilisateur »
//     for the rest;
//   - the verdict « same » or « differs » is taken ONCE per arrival, the first
//     time we hear the person's content — an edit later does not turn a silent
//     arrival into a question; their leaving forgets the verdict, so coming
//     back is a new arrival;
//   - the offer closes when nobody it speaks of remains;
//   - someone already synchronised is never asked about anybody: it is the
//     newcomer who chooses (the synchronised group is the ones who accepted);
//   - THE SEAM of ticket 09: `journalDiffers` — the room's journal of the last
//     24 hours holds changes this file does not — makes the second text of the
//     same dialog when nobody is present. Nothing here replays a journal.

import { canonical } from './equal.ts'
import { toWire } from './wire.ts'
import type { PlanningDoc } from '../model.ts'

/** The key of this computer's storage that holds the pseudonym. The kernel's
 *  presence reads this very key for a person's `name`; the file never holds it. */
export const PSEUDONYM_KEY = 'picasso-author'
/** What a presence calls someone with no pseudonym (the kernel's default). */
export const GUEST_NAME = 'Guest'

/** What one person's presence says about their file. */
export interface Stamp {
  /** Hash of the shared content (`contentHash`). */
  h: string
  /** When they opened the file, epoch ms. */
  o: number
  /** When they accepted synchronising, epoch ms: absent until they did. */
  a?: number
  /** They have accepted and are waiting for the room's state. */
  w?: true
}

export interface PeerView {
  actor: string
  /** The pseudonym in their presence; meaningful only once `stamp.a` is set. */
  name: string
  /** null: presence from a build that stamps nothing. */
  stamp: Stamp | null
}

export function encodeStamp(stamp: Stamp): string { return JSON.stringify(stamp) }

export function decodeStamp(text: string): Stamp | null {
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null) return null
    const s = value as Record<string, unknown>
    if (typeof s.h !== 'string' || typeof s.o !== 'number') return null
    return {
      h: s.h, o: s.o,
      ...(typeof s.a === 'number' ? { a: s.a } : {}),
      ...(s.w === true ? { w: true as const } : {}),
    }
  } catch { return null }
}

/** Two 32-bit FNV-1a runs over the shared content, as one string: equal
 *  content, equal hash, whatever order the lists were written in. */
export function contentHash(doc: PlanningDoc): string {
  const wire = toWire(doc)
  const text = canonical({ ...wire, nodes: [...wire.nodes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) })
  let h1 = 0x811c9dc5
  let h2 = 0x9747b28c
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) ^ (h2 >>> 13)
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}-${text.length.toString(36)}`
}

/** The verdict taken, per person present, when they were first heard. */
export interface OfferMemory { readonly verdicts: Readonly<Record<string, 'same' | 'differs'>> }
export const noMemory: OfferMemory = { verdicts: {} }

export type Offer =
  /** Someone else is here. `named` have accepted; `unnamed` is how many have not. */
  | { kind: 'present'; named: readonly { name: string; openedAt: number }[]; unnamed: number }
  /** The room's last 24 hours hold changes this file does not (ticket 09). */
  | { kind: 'journal' }

export interface OfferInput {
  accepted: boolean
  hash: string
  peers: readonly PeerView[]
  /** Ticket 09: the room's journal, replayed on a copy, differs from this file. */
  journalDiffers?: boolean
  /** Lecture or Édition, as the leader has it now (decision 502). */
  mode: 'show' | 'edit'
}

const isUnnamed = (name: string): boolean => name === '' || name === 'Guest'

export function decideOffer(memory: OfferMemory, input: OfferInput): { memory: OfferMemory; offer: Offer | null } {
  const verdicts: Record<string, 'same' | 'differs'> = {}
  const asking: PeerView[] = []
  for (const peer of input.peers) {
    const kept = memory.verdicts[peer.actor]
    const verdict = kept ?? (peer.stamp !== null && peer.stamp.h === input.hash ? 'same' : 'differs')
    verdicts[peer.actor] = verdict
    // In Lecture only a different file asks; in Édition anyone present who is
    // not synchronised with me does, whatever they hold: to edit beside
    // someone without working together is the one thing to avoid.
    if (verdict === 'differs' || input.mode === 'edit') asking.push(peer)
  }
  const next: OfferMemory = { verdicts }
  if (input.accepted) return { memory: next, offer: null }
  if (asking.length > 0) {
    const named = asking
      .filter((p) => p.stamp?.a !== undefined && !isUnnamed(p.name))
      .map((p) => ({ name: p.name, openedAt: p.stamp!.o }))
      .sort((a, b) => a.openedAt - b.openedAt || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    return { memory: next, offer: { kind: 'present', named, unnamed: asking.length - named.length } }
  }
  if (input.peers.length === 0 && input.journalDiffers === true) return { memory: next, offer: { kind: 'journal' } }
  return { memory: next, offer: null }
}
