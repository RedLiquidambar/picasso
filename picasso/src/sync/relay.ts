// SPDX-License-Identifier: MIT
// Joining the room on the relay, and what the first row says about it (sync
// spec, ticket 05).
//
// `joinRoom` derives the room from the document's identity (`room.ts`), plugs
// the kernel's encrypted transport into the session, and reports whether the
// relay can be reached. An unreachable relay is a STATE (`'closed'`), never an
// error: the app is fully usable, the transport retries by itself, and the first
// row shows a mark. Nothing here asks the person anything.
//
// The `docId` goes into `deriveRoom`, and into the session, which names its
// same-MACHINE channel after it (that never leaves the computer). The relay's
// transport is handed only the room's address, its key, and the room's NAME
// where it asks for an identifier (it uses that to remember a device key for
// signed rooms, which a derived room does not have).

import { appConfig } from '../../../kernel/src/app.ts'
import { OnlineTransport } from '../../../kernel/src/sync/online.ts'
import { sharedStorageOrigin } from '../../../kernel/src/net.ts'
import { lsGet, lsSet } from '../../../kernel/src/storage.ts'
import type { OnlineStatus } from '../../../kernel/src/sync/online.ts'
import type { Frame, SyncDoc, SyncSession, Transport } from '../../../kernel/src/sync/session.ts'
import type { SyncStateJSON } from '../../../kernel/src/sync/crdt.ts'
import type { SyncStatus } from './status.ts'
import type { PlanningSync } from './replica.ts'
import { deriveRoom, roomUrl } from './room.ts'
import type { CatchUp } from './catchup.ts'

/** The kernel's transport, as far as this module needs it (a test hands a fake). */
export interface RelayLink extends Transport {
  onStatus: ((state: OnlineStatus) => void) | null
}

export interface RelayHooks {
  onSnap: (doc: SyncDoc, state: SyncStateJSON) => void
  getSnapshot: () => { doc: SyncDoc; state: SyncStateJSON }
  onOpen: () => void
  onReady: (seen: Set<string>, seq: number) => boolean
  onRefused: SyncSession['refused']
}

export type MakeLink = (url: string, key: string, name: string, onFrame: (frame: Frame) => void, hooks: RelayHooks) => RelayLink

const realLink: MakeLink = (url, key, name, onFrame, hooks) =>
  new OnlineTransport(url, key, name, onFrame, hooks as ConstructorParameters<typeof OnlineTransport>[4])

/** The key under which a developer's relay is remembered on this computer. It
 *  is the one the kernel has always read, unprefixed (`kernel/src/storage.ts`). */
export const RELAY_OVERRIDE_KEY = 'picasso-sync-url'

/** A relay address a developer may point the app at: a websocket on THIS
 *  computer — `127.0.0.1`, `localhost` or `[::1]`, with or without a port — and
 *  nothing else. The host is read by parsing the address, never by searching
 *  the string, so a path or a query that happens to say « bento » is just a
 *  path; and Bento's relay is not on the loopback. Returns the address reduced
 *  to scheme, host and port, or null.
 *
 *  Why so narrow: a LINK to the app can carry `?relay=…`. If any host were
 *  taken, a link would re-point everyone's collaboration at a stranger's
 *  server — silently, for good — and hand it the room hashes, the sizes, the
 *  IP and who is present. A developer's relay is on the developer's machine. */
export function acceptableRelay(value: string | null): string | null {
  if (value === null) return null
  let url: URL
  try { url = new URL(value.trim()) } catch { return null }
  if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return null
  if (url.username !== '' || url.password !== '') return null
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost' && url.hostname !== '[::1]') return null
  return `${url.protocol}//${url.host}`
}

/** The relay a developer pointed this computer at, or null: only from a real
 *  origin (on `file://` storage is shared and a hostile local file could plant
 *  one), and only a loopback address — whatever was stored. */
export function relayOverride(): string | null {
  if (sharedStorageOrigin()) return null
  return acceptableRelay(lsGet(RELAY_OVERRIDE_KEY))
}

/**
 * Read `?relay=` from the page's address, ONCE, at startup, and remember it:
 * `?relay=ws://127.0.0.1:8787` stays for the next loads, `?relay=` forgets it,
 * anything else (a remote host, Bento, junk) is ignored and nothing is stored.
 * Never on `file://`. Kept out of `relayHost()` so that asking for the host has
 * no side effect.
 */
export function adoptRelayFromAddress(): void {
  if (sharedStorageOrigin()) return
  const where = (globalThis as { location?: { search: string } }).location
  const asked = where === undefined ? null : new URLSearchParams(where.search).get('relay')
  if (asked === null) return
  if (asked.trim() === '') { lsSet(RELAY_OVERRIDE_KEY, ''); return }
  const ok = acceptableRelay(asked)
  if (ok !== null) lsSet(RELAY_OVERRIDE_KEY, ok)
}

/**
 * The relay host this build uses: Picasso's own (`configureApp({ syncHost })`),
 * or a developer's loopback relay (`relayOverride`). Never Bento's, and no side
 * effect. Throws if the app configured no host: a build must never fall back to
 * the kernel's default, which is Bento's.
 */
export function relayHost(): string {
  let configured: string | undefined
  try { configured = appConfig().syncHost } catch { /* the app was never configured */ }
  if (configured === undefined) throw new Error('no relay host configured: refusing the kernel’s default')
  return relayOverride() ?? configured
}

export interface JoinOptions {
  host?: string
  make?: MakeLink
  /** Ticket 09: collects what the room replays at the first connection, for a
   *  person who has not said yes (nothing of it is applied). */
  catchUp?: CatchUp
}

/**
 * Join the room of `docId`. Resolves once the transport is plugged in; the
 * connection itself, and its retries, are the transport's. The caller keeps
 * `status` for the first row.
 */
export async function joinRoom(sync: PlanningSync, docId: string, status: SyncStatus, options: JoinOptions = {}): Promise<Transport> {
  const room = await deriveRoom(docId)
  const url = roomUrl(options.host ?? relayHost(), room.name)
  const make = options.make ?? realLink
  status.begin()
  const { session, gate } = sync
  const { catchUp } = options
  return sync.connect((_docId, onFrame) => {
    const link = make(url, room.key, room.name, (frame) => { catchUp?.frame(frame); onFrame(frame) }, {
      // a document the room hands over is applied only to someone who agreed
      onSnap: (doc, state) => { catchUp?.snap(doc, state); if (gate.accepted) session.applySnapshot(doc, state) },
      // stamped with the format it was written in: the catch-up reads no other
      getSnapshot: () => { const taken = session.snapshot(); return { doc: taken.doc, state: { ...taken.state, fv: gate.formatVersion } as SyncStateJSON } },
      onOpen: () => { catchUp?.connecting(); session.hello() },
      // and nothing of ours is offered to the room before that either
      onReady: (seen, q) => { catchUp?.ready(q); return gate.accepted && session.onRelayReady(seen) },
      onRefused: (code, ops) => session.refused(code, ops),
    })
    link.onStatus = (state) => status.set(state)
    return link
  })
}
