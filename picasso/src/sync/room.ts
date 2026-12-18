// SPDX-License-Identifier: MIT
// The room a picasso joins, named by the file itself (sync spec, ticket 05).
//
// Nothing is created and nothing is stored: the room's name and its key are two
// one-way hashes of the document's `docId`, under two different labels. Two
// leaders who open the same file derive the same room without a word said;
// two files never share one; and what the relay is told — a name — cannot be
// turned back into the `docId`, nor into the key (the labels keep the two
// hashes apart: knowing the name proves nothing about the key).
//
// The name starts with `d`. The relay reads the first letter of a room's name
// as its kind: `w` is a room whose name commits to a signing key, `d` is a room
// anyone who can name it may enter, with nobody signing. A derived room is the
// second kind, and must never be taken for the first (ticket 06).
//
// The one honest limit, written here so nobody has to rediscover it: the file
// IS the capability. Whoever holds the file holds the `docId`, hence the key.
// That is the design (PLATFORM §5, 2026-12-15) and it is why the app applies
// nothing it hears until its user has agreed (`gate.ts`).

/** Where Picasso's own relay will answer, once it is deployed (ticket 10).
 *  Until then this is a name that CANNOT resolve (`.invalid`, RFC 6761): a build
 *  can never reach another project's relay by accident, and an unreachable
 *  relay is a mark in the first row, never an error. It is handed to the kernel
 *  through `configureApp({ syncHost })` in `main.ts`; changing it is changing
 *  this one line. Never Bento's. */
// TEMPORARY (2026-12-18, Julien's request): the local relay, so that the sync can be
// tried without any setup. RESTORE `'wss://sync.picasso-relay.invalid'` — then the real
// address — when ticket 10 is done (DECISIONS 2026-12-18, « adresse locale provisoire »).
export const PICASSO_RELAY_HOST = 'ws://127.0.0.1:8787'

const NAME_LABEL = 'picasso/sync/room-name/v1\n'
const KEY_LABEL = 'picasso/sync/room-key/v1\n'

export interface DerivedRoom {
  /** `d` + 43 characters of base64url: what the relay sees of the room. */
  name: string
  /** The room's 256-bit key, base64url: it never leaves this machine. */
  key: string
}

function base64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
}

export async function deriveRoom(docId: string): Promise<DerivedRoom> {
  return {
    name: `d${base64url(await sha256(NAME_LABEL + docId))}`,
    key: base64url(await sha256(KEY_LABEL + docId)),
  }
}

/** The address of a room on a relay: the shape the kernel's transport reads. */
export function roomUrl(host: string, name: string): string {
  return `${host.replace(/\/+$/, '')}/d/${name}`
}
