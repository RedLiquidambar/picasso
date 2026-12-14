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
import { lsGet } from '../../../kernel/src/storage.ts'
import type { OnlineStatus } from '../../../kernel/src/sync/online.ts'
import type { Frame, SyncDoc, SyncSession, Transport } from '../../../kernel/src/sync/session.ts'
import type { SyncStateJSON } from '../../../kernel/src/sync/crdt.ts'
import type { SyncStatus } from './status.ts'
import type { PlanningSync } from './replica.ts'
import { deriveRoom, roomUrl } from './room.ts'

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

/** The relay host this build uses. The app's own (`configureApp({ syncHost })`)
 *  is the only source; the one exception is the developer's override
 *  (`picasso-sync-url`), read only from a real origin — on `file://` storage is
 *  shared and a hostile local file could plant it — and never allowed to name
 *  Bento's relay. Throws if the app configured none: a build must never fall
 *  back to the kernel's default, which is Bento's. */
export function relayHost(): string {
  let configured: string | undefined
  try { configured = appConfig().syncHost } catch { /* the app was never configured */ }
  if (configured === undefined) throw new Error('no relay host configured: refusing the kernel’s default')
  const override = sharedStorageOrigin() ? null : lsGet('picasso-sync-url')
  if (override !== null && override !== '' && !/(^|[/.])bento\./i.test(override)) return override
  return configured
}

export interface JoinOptions {
  host?: string
  make?: MakeLink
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
  status.set('connecting')
  const { session, gate } = sync
  return sync.connect((_docId, onFrame) => {
    const link = make(url, room.key, room.name, onFrame, {
      // a document the room hands over is applied only to someone who agreed
      onSnap: (doc, state) => { if (gate.accepted) session.applySnapshot(doc, state) },
      getSnapshot: () => session.snapshot(),
      onOpen: () => session.hello(),
      // and nothing of ours is offered to the room before that either
      onReady: (seen) => gate.accepted && session.onRelayReady(seen),
      onRefused: (code, ops) => session.refused(code, ops),
    })
    link.onStatus = (state) => status.set(state)
    return link
  })
}
