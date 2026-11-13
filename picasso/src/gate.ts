// SPDX-License-Identifier: MIT
// The gate in front of Édition (ruban slice, notes 280–286): a file always
// opens in Lecture, and entering Édition asks a question when this computer
// has never edited that document, or not for three weeks — « modifier ce
// fichier », « modifier une copie », « annuler ». An old file gets the same
// protection as a new one: opening last year's picasso to copy from it must
// not be one careless double-click from overwriting the record of a camp that
// is over.
//
// What this machine remembers is no longer a mode but a TIMESTAMP: when it
// last edited this document. Pure — the clock and the storage are passed in,
// so a plain `Map` and a number drive it in tests — and kept apart from
// `mode.ts`, whose one invariant (Édition's layout is a superset of Lecture's)
// is about what Édition ADDS and is not touched by when it is entered.

import type { ModeMemory } from './mode.ts'

const DAY_MS = 24 * 60 * 60 * 1000

/** How long a document may go unedited here before the gate asks again. */
export const GATE_DAYS = 21

/** Where one document's last edit is remembered: per `docId`, under the
 *  `picasso-*` convention of the other reader-local preferences. */
export const editedKey = (docId: string): string => `picasso-edited-${docId}`

/** When this computer last edited `docId`, in ms since the epoch — or null
 *  for never, and for anything stored that is not a time (a value written by
 *  hand or by another version reads as never, which asks: the safe side). */
export function lastEdited(memory: ModeMemory, docId: string): number | null {
  const raw = memory.get(editedKey(docId))
  if (raw === null) return null
  const at = Number(raw)
  return Number.isFinite(at) && raw.trim() !== '' ? at : null
}

/** Remember that this computer edited `docId` at `now`. */
export function rememberEdit(memory: ModeMemory, docId: string, now: number): void {
  memory.set(editedKey(docId), String(now))
}

/** Whether entering Édition on `docId` must ask first: never edited here, or
 *  last edited 21 days ago or more. A clock set back — a last edit in the
 *  future — is not a reason to ask. */
export function needsGate(memory: ModeMemory, docId: string, now: number): boolean {
  const at = lastEdited(memory, docId)
  return at === null || now - at >= GATE_DAYS * DAY_MS
}

/** The title a copy is offered under. The suffix is the leader's to edit; a
 *  title already ending in it is not suffixed twice. */
export function copyTitle(title: string, suffix: string): string {
  return title.endsWith(suffix) ? title : `${title} ${suffix}`
}
