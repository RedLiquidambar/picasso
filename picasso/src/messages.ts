// SPDX-License-Identifier: MIT
// What the app says, and whether it may be left to fade (ruban slice, notes
// 294). Two kinds: a TRANSIENT message is routine — « enregistré » may
// evaporate — and a PERSISTENT one must be read — « je n'ai pas pu écrire le
// fichier » may not, so it stays until it is dismissed. The choice is made
// here, once, so no call site decides it with a flag it can get wrong.

/** How long a transient message stays before it fades, in milliseconds. */
export const TRANSIENT_MS = 5000

/** What a message needs to be said: an English source string (through `t()`
 *  by the shell), and the parameters it takes. */
export interface Message {
  key: string
  params?: Record<string, string>
  persistent: boolean
}

/** What a save came to. The same strings as `save.ts`'s outcome. */
export type SaveOutcomeName = 'saved' | 'saved-as' | 'downloaded' | 'cancelled'

/** A save that worked is transient. One that produced a download instead of
 *  rewriting the file is persistent: the leader must know the file on disk is
 *  not the one they have been editing. A cancel says nothing was written and
 *  may fade — the picker's own closing already told them. */
export function saveMessage(outcome: SaveOutcomeName): Message {
  switch (outcome) {
    case 'saved':
    case 'saved-as': return { key: 'Saved', persistent: false }
    // "sent", not "downloaded": the kernel hands the copy to the browser and
    // reports success as soon as it has — whether the download actually lands
    // is something no page is told. Claiming more than we know is precisely
    // the failure this product is supposed to not have.
    case 'downloaded': return { key: 'Copy sent to your downloads', persistent: true }
    case 'cancelled': return { key: 'Save cancelled — nothing was written', persistent: false }
  }
}

/** A save that threw. Always persistent. */
export function saveFailure(error: unknown): Message {
  return { key: 'Could not save: {error}', params: { error: String(error) }, persistent: true }
}
