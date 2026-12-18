// SPDX-License-Identifier: MIT
// What the first row says about live collaboration (sync spec, ticket 05).
//
// Pure data, no kernel and no DOM, so the shell and the tests can both reach it:
// the relay's state as a small observable, and the arithmetic from that state
// and the format check (`gate.ts`) to the one mark the row shows, if any. The
// row itself is drawn by the shell; this says WHAT, never how.

/** What the first row has to say about versions. `update-me`: someone speaks a
 *  newer format than this build. `update-them`: someone speaks an older one (or
 *  a build that does not say). `none`: everyone present speaks ours. */
export type FormatMismatch = 'none' | 'update-me' | 'update-them'

/** The relay as the first row sees it. `off`: not joined (yet, or at all). */
export type RelayState = 'off' | 'connecting' | 'open' | 'closed'

export interface SyncStatus {
  readonly relay: RelayState
  /** The relay has been open at some point since `begin()`: what tells a drop
   *  (it was there and went) from a relay that was never reached. */
  readonly wasOpen: boolean
  set(state: RelayState): void
  /** A room is being joined afresh (the first, or another after leaving one):
   *  forget that the relay was ever open, and start connecting. */
  begin(): void
  subscribe(fn: () => void): () => void
}

/** A set of listeners: `emit` calls them all, `subscribe` returns the way out. */
export function createEmitter(): { emit(): void; subscribe(fn: () => void): () => void } {
  const listeners = new Set<() => void>()
  return {
    emit() { for (const fn of [...listeners]) fn() },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  }
}

export function createSyncStatus(): SyncStatus {
  let relay: RelayState = 'off'
  let wasOpen = false
  const { emit, subscribe } = createEmitter()
  return {
    get relay() { return relay },
    get wasOpen() { return wasOpen },
    set(state) {
      const opened = state === 'open' && !wasOpen
      if (opened) wasOpen = true
      if (state === relay) { if (opened) emit(); return }
      relay = state
      emit()
    },
    begin() {
      const changed = wasOpen || relay !== 'connecting'
      wasOpen = false
      relay = 'connecting'
      if (changed) emit()
    },
    subscribe,
  }
}

/** A mark for the first row: `text` is an English key for `t()`. */
export interface SyncMark { kind: 'unreachable' | 'disconnected' | 'update-me' | 'update-them'; text: string }

/** The mark to show, or null. A relay still being reached shows nothing: a mark
 *  that flashes at every opening would teach people to ignore it. An unreachable
 *  relay is a mark and never a dialog — the app is fully usable without it. */
export function syncMark(relay: RelayState, mismatch: FormatMismatch, wasOpen = false): SyncMark | null {
  // a format that does not match matters more than a wire that is down
  if (mismatch === 'update-me') return { kind: 'update-me', text: 'Someone here has a newer Picasso: update yours to work together' }
  if (mismatch === 'update-them') return { kind: 'update-them', text: 'Someone here has an older Picasso: they must update to work together' }
  // it was there and went: editing goes on, and what is done leaves on return.
  // It stays said while the transport retries (`connecting`), until it is open
  if (wasOpen && (relay === 'closed' || relay === 'connecting')) {
    return { kind: 'disconnected', text: 'Disconnected — your changes will go out on return' }
  }
  if (relay === 'closed') return { kind: 'unreachable', text: 'Live collaboration unreachable' }
  return null
}

/** The small chip the first row shows while a developer's relay is in use. */
export interface RelayChip { kind: 'connecting' | 'open' | 'closed'; text: string; title: string }

/** Only when an override is ACTIVE (a developer's loopback relay): « Local
 *  relay: connecting… / connected / unreachable », the address in the tooltip.
 *  It also makes a remembered override visible, so it cannot be forgotten.
 *  Null otherwise: with Picasso's own relay a healthy connection says nothing. */
export function relayChip(relay: RelayState, override: string | null): RelayChip | null {
  if (override === null || relay === 'off') return null
  const kind = relay === 'open' ? 'open' : relay === 'closed' ? 'closed' : 'connecting'
  const text = kind === 'open' ? 'Local relay: connected' : kind === 'closed' ? 'Local relay: unreachable' : 'Local relay: connecting…'
  return { kind, text, title: override }
}
