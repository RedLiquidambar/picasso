// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Bento authors
// Local version history, backed by IndexedDB: one store, one timeline per
// docId.
//
// There is no separate "recovery" snapshot. The newest entry of a document's
// history IS the safety net: the app keeps rewriting it while work is unsaved,
// and offers it back at the next opening if it differs from the file. A backup
// and a version are the same thing, so keeping two stores meant two answers to
// "what did I lose?" (docs/DECISIONS.md, 2026-10-18).
//
// What goes IN an entry, and which entries survive, is the app's business:
// this module stores and returns them and knows only their age. `hash` and
// `base` are opaque strings the app compares; the kernel never reads them.
//
// Snapshots hold the plain document JSON (a few KB–tens of KB), NOT the HTML
// shell. Encrypted documents are never snapshotted here (that would write
// plaintext to disk); their file write-back stays encrypted.

import { appConfig } from './app.ts'

/**
 * One database PER APP, named from the appId — `picasso-autosave` for appId
 * 'picasso'. Inherited from Bento, where a database shared between apps was
 * two problems, not one: snapshots piling into one store wherever apps share
 * an origin, and a shared `DB_VERSION` — one app bumping it would make every
 * ALREADY-SHIPPED shell of every other app throw `VersionError` on open and
 * lose autosave entirely. Files in the world are frozen code; scoping the
 * name per app gives each its own version line.
 *
 * Called lazily rather than at module scope: `appConfig()` throws before
 * `configureApp()` runs, and a kernel module that explodes at import time
 * depending on evaluation order is the import-order trap app.ts exists to
 * avoid.
 */
const dbName = () => `${appConfig().appId}-autosave`

// The stores changed shape (the recovery store went) before any Picasso file
// existed in the world, so this stays at 1: nothing was ever written under an
// older layout to migrate.
const DB_VERSION = 1
const VERSIONS = 'versions'

/** The most entries one document keeps. The app's retention policy decides
 *  WHICH; this is the ceiling it works under. */
export const MAX_VERSIONS = 20
/** The longest an entry lives, whatever the policy says: the five weeks the
 *  policy reaches back, plus a little. Housekeeping across all documents. */
export const PRUNE_DAYS = 35

export interface Snapshot {
  /** Assigned by the store on first write; absent until then. */
  id?: number
  docId: string
  /** When this entry was last written, epoch milliseconds. */
  at: number
  title: string
  /** The document, serialized. */
  json: string
  /** Opaque to the kernel: the app's identity of `json`... */
  hash: string
  /** ...and of the file content the entry started from. */
  base: string
}

let dbPromise: Promise<IDBDatabase | null> | null = null

/** Open a database by name, creating this build's store. */
function open(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return }
    let req: IDBOpenDBRequest
    try { req = indexedDB.open(name, DB_VERSION) } catch { resolve(null); return }
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(VERSIONS)) {
        const s = db.createObjectStore(VERSIONS, { keyPath: 'id', autoIncrement: true })
        s.createIndex('docId', 'docId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
    req.onblocked = () => resolve(null)
  })
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = (async () => {
    let name: string
    try { name = dbName() } catch { return null } // configureApp() never ran
    return open(name)
  })()
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDb().then((db) => {
    if (!db) return null
    return new Promise<T | null>((resolve) => {
      let t: IDBTransaction
      try { t = db.transaction(VERSIONS, mode) } catch { resolve(null); return }
      const req = fn(t.objectStore(VERSIONS))
      req.onsuccess = () => resolve(req.result as T)
      req.onerror = () => resolve(null)
    })
  })
}

/**
 * Write an entry — a new one when it has no `id`, the same one rewritten when
 * it has — and return its id.
 *
 * Returns null when it did NOT store. `tx()` resolves null on every failure
 * rather than throwing — no IndexedDB at all, a blocked open, a failed
 * transaction — which is right for a best-effort backstop but means a caller
 * cannot assume success. That distinction is load-bearing now that the editor
 * tells the author their work is "backed up in this browser": Safari in private
 * browsing and some `file://` contexts have no usable IndexedDB, and on iOS
 * that is exactly where a shared file tends to be opened. Claiming a backstop
 * that isn't there would be worse than saying nothing.
 */
export async function putVersion(entry: Snapshot): Promise<number | null> {
  const key = await tx<IDBValidKey>('readwrite', (s) => s.put(entry))
  return typeof key === 'number' ? key : null
}

/** Every entry for a docId, newest first. */
export async function listVersions(docId: string): Promise<Snapshot[]> {
  const db = await openDb()
  if (!db) return []
  return new Promise((resolve) => {
    let t: IDBTransaction
    try { t = db.transaction(VERSIONS, 'readonly') } catch { resolve([]); return }
    const idx = t.objectStore(VERSIONS).index('docId')
    const out: Snapshot[] = []
    const req = idx.openCursor(IDBKeyRange.only(docId))
    req.onsuccess = () => {
      const cur = req.result
      if (cur) { out.push(cur.value as Snapshot); cur.continue() }
      else resolve(out.sort((a, b) => b.at - a.at || (b.id ?? 0) - (a.id ?? 0))) // newest first
    }
    req.onerror = () => resolve([])
  })
}

export async function deleteVersions(ids: number[]): Promise<void> {
  await Promise.all(ids.map((id) => tx('readwrite', (s) => s.delete(id))))
}

/** Delete every entry for a docId. Used when a document is encrypted — the
 *  plaintext written before encryption was turned on must not linger in
 *  IndexedDB and defeat it — and by the app's own "erase history". */
export async function clearVersions(docId: string): Promise<void> {
  const all = await listVersions(docId)
  await deleteVersions(all.map((v) => v.id!))
}

/** Drop entries older than PRUNE_DAYS across all docs (housekeeping). */
export async function pruneOld(): Promise<void> {
  const cutoff = Date.now() - PRUNE_DAYS * 24 * 60 * 60 * 1000
  const db = await openDb()
  if (!db) return
  try {
    const t = db.transaction(VERSIONS, 'readwrite')
    const req = t.objectStore(VERSIONS).openCursor()
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) return
      if ((cur.value as Snapshot).at < cutoff) cur.delete()
      cur.continue()
    }
  } catch { /* best effort */ }
}
