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

// ---------------------------------------------------------------------------
// The question itself (slice « nouveau picasso, identité, mettre à jour »,
// notes 405–408).
//
// The gate stopped asking « this file or a copy? » and asks the question that
// decides everything else: IS THIS THE SAME PLANNING, OR A NEW ONE? A leader
// duplicates a file in their file manager — that is how a camp's planning has
// always been copied — and the two files then claim one `docId`, on which the
// history, this memory and (one slice from now) the collaboration room are all
// keyed. The trigger is unchanged; what changes is what is asked, and what the
// answer commits the session to.
//
// The three answers and their consequences are arithmetic, so they are here
// rather than in the dialog that shows them: a test can read what each branch
// promises, where no test can read a button.

/** What a leader answered to « Ce planning a-t-il déjà été modifié ici ? ».
 *  `cancel` is also what Escape and the backdrop mean. */
export type GateAnswer = 'continue' | 'new-planning' | 'copy' | 'cancel'

/** What one answer commits the session to. */
export interface GateOutcome {
  /** Édition begins at all. False only for Annuler, which must leave the
   *  mode, the document and the dirty state exactly as they were. */
  edit: boolean
  /** The document takes a new identity *in place*, from the content it
   *  already holds: a new `docId`, no `collab`, the title the dialog's field
   *  was left holding. No file is picked and nothing is written — but the
   *  next ordinary save then rewrites the file that was opened. */
  reidentify: boolean
  /** What the next save must do: true for « en faire une copie », where it
   *  picks a file and mints the identity then and the file on disk stays
   *  untouched; false where it writes the file that was opened. */
  arm: boolean
  /** Whether this computer records, now, that it edited the identity being
   *  edited. False for the armed copy alone: it has no identity of its own
   *  yet, and stamping the ORIGINAL's would exempt that file from the gate
   *  for three weeks whatever became of the copy. */
  remember: boolean
}

/** What the shell must do about an answer. « Continuer » is also what
 *  entering Édition with no question at all means. */
export function gateOutcome(answer: GateAnswer): GateOutcome {
  switch (answer) {
    case 'continue': return { edit: true, reidentify: false, arm: false, remember: true }
    case 'new-planning': return { edit: true, reidentify: true, arm: false, remember: true }
    case 'copy': return { edit: true, reidentify: false, arm: true, remember: false }
    case 'cancel': return { edit: false, reidentify: false, arm: false, remember: false }
  }
}

/** Why the gate is asking — the dialog's subtitle, which says which of the
 *  two cases this is. One dialog serves both (notes 405). */
export type GateReason =
  /** Never edited on this computer: an unknown file, or someone else's. */
  | { kind: 'never' }
  /** Edited here, but long ago — `count` of `unit`, rounded to what a leader
   *  would say. « depuis huit mois » is the fact; « depuis 243 jours » is a
   *  measurement, and nobody reads it as « last year's camp ». */
  | { kind: 'stale'; unit: 'week' | 'month' | 'year'; count: number }

/** How long ago, in a unit worth saying. Weeks up to two months, then
 *  months up to a year, then years: the question only ever asks past three
 *  weeks, so the smallest answer it can give is « three weeks ». */
function since(elapsed: number): { unit: 'week' | 'month' | 'year'; count: number } {
  const days = Math.max(0, elapsed) / DAY_MS
  if (days < 56) return { unit: 'week', count: Math.max(1, Math.round(days / 7)) }
  // the mean month and the mean year: a calendar is not needed to say « eight
  // months », and rounding to it is honest in a way that 30-day months are not
  if (days < 365) return { unit: 'month', count: Math.round(days / 30.44) }
  return { unit: 'year', count: Math.max(1, Math.round(days / 365.25)) }
}

/** What the gate's subtitle says about `docId`. Read after `needsGate` said
 *  yes; anything it is given outside that is still answered honestly. */
export function gateReason(memory: ModeMemory, docId: string, now: number): GateReason {
  const at = lastEdited(memory, docId)
  if (at === null) return { kind: 'never' }
  return { kind: 'stale', ...since(now - at) }
}
