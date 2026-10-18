// SPDX-License-Identifier: MIT
// The history of a planning on this computer — and with it the crash safety
// net — as decisions, free of the DOM, of IndexedDB and of the clock.
//
// There is ONE timeline per document, not a backup beside a list of versions.
// Its newest entry is the *live head*: while work is unsaved it is rewritten
// shortly after each change, which is what makes a crash cost seconds. It
// freezes into an ordinary version when the planning is saved, or once ten
// minutes of editing have gone into it; the next change then starts another.
//
// At the next opening the newest entry decides whether to offer anything. Each
// entry remembers the hash of its own content and of the FILE it started from
// (its base), and the rule is on those hashes — not on timestamps, which
// disagree across machines and which saving re-stamps, and not on a machine
// identity, which cannot say whether the file is still the one the edits began
// from (docs/DECISIONS.md, 2026-10-18).
//
// Storage and clock are passed IN, like the mode memory (`mode.ts`): this
// module is compiled without the DOM so that what it decides stays arithmetic
// a test can drive with a Map and a clock it winds by hand.

import type { PlanningDoc } from './model.ts'

/** One point on a document's timeline. Same shape the kernel stores. */
export interface HistoryEntry {
  /** Assigned by the storage on first write. */
  id?: number
  docId: string
  /** When it was last written, epoch milliseconds. */
  at: number
  title: string
  /** The planning, serialized, `modified` stamp included: what a restore
   *  gives back. */
  json: string
  /** Identity of the content: the planning with its `modified` stamp left out. */
  hash: string
  /** Identity of the file content this entry started from. */
  base: string
}

/** Where entries live. The kernel's IndexedDB functions satisfy it. */
export interface HistoryStorage {
  /** Every entry of one document, newest first. */
  list(docId: string): Promise<HistoryEntry[]>
  /** Write an entry — a new one without an `id`, the same one again with one.
   *  The id it lives under, or null when it did NOT store. */
  put(entry: HistoryEntry): Promise<number | null>
  remove(ids: number[]): Promise<void>
  clear(docId: string): Promise<void>
}

export interface HistoryClock {
  now(): number
  /** Run `fn` once after `ms`. The returned function cancels it. */
  later(fn: () => void, ms: number): () => void
}

export interface HistoryDeps {
  storage: HistoryStorage
  clock: HistoryClock
  /** A hex digest of some text. */
  hash(text: string): Promise<string>
}

/** What the opening of a file found in its history, when it found something
 *  worth saying. */
export type Opening =
  /** Unsaved work from an earlier session, started from exactly this file. */
  | { kind: 'offer'; entry: HistoryEntry }
  /** Unsaved work was left behind, but the file is no longer the one it
   *  started from: someone saved it since. Nothing is offered — restoring
   *  would erase their changes — and the work waits in the history. */
  | { kind: 'changed-elsewhere' }

export interface History {
  /** Start a session over the file just opened; say whether a previous
   *  session left unsaved work, and whether it can be offered back. */
  open(file: PlanningDoc): Promise<Opening | null>
  /** The planning changed — or went back to clean. Written after a pause. */
  changed(doc: PlanningDoc, dirty: boolean): void
  /** Write what is waiting now rather than after the pause (the page is
   *  being hidden or left). */
  flush(): Promise<void>
  /** The planning reached the disk as `doc`. */
  saved(doc: PlanningDoc): Promise<void>
  /** Take an entry back as the planning, and carry on writing into it. */
  restore(entry: HistoryEntry): PlanningDoc
  /** Refuse an offer: the file as it is becomes the newest entry, so the
   *  offer does not come back, and the refused work stays where it was. */
  discard(file: PlanningDoc): Promise<void>
  /** Resolves when every write started so far has finished. */
  idle(): Promise<void>
  /** Whether the last write really stored; null before any was tried. */
  readonly backedUp: boolean | null
  subscribe(listener: () => void): () => void
}

/** How long after the last change the head is rewritten. */
const PAUSE = 2_000
/** How long one head collects changes before it freezes. */
const FREEZE = 10 * 60_000
/** The most entries kept per document, until retention thins them by age. */
const MAX_ENTRIES = 20

/** Text that is the same for the same planning however its keys happen to be
 *  ordered, and without the stamp saving rewrites. */
function canonical(doc: PlanningDoc): string {
  const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted)
    if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>
      return Object.fromEntries(Object.keys(record).sort().map((key) => [key, sorted(record[key])]))
    }
    return value
  }
  const { modified: _modified, ...content } = doc
  return JSON.stringify(sorted(content))
}

export function createHistory(deps: HistoryDeps): History {
  const { storage, clock } = deps
  const listeners = new Set<() => void>()
  let docId = ''
  /** Hash of the file as it is on disk — what every new entry starts from. */
  let base = ''
  /** The entry being rewritten, if one is. */
  let headId: number | undefined
  let headStartedAt = 0
  /** Whether anything has been written since the file was opened or saved —
   *  what makes "back to clean" worth writing, and a never-edited planning
   *  worth nothing. */
  let touched = false
  let pending: { doc: PlanningDoc; dirty: boolean } | null = null
  let cancelPause: (() => void) | null = null
  let queue: Promise<void> = Promise.resolve()
  let backedUp: boolean | null = null

  const hashOf = (doc: PlanningDoc): Promise<string> => deps.hash(canonical(doc))

  /** Run `job` after everything queued before it: writes must land in the
   *  order they were asked for, or an older head overwrites a newer one. */
  function enqueue(job: () => Promise<void>): Promise<void> {
    queue = queue.then(job).catch(() => { /* best effort: the file is the record */ })
    return queue
  }

  function say(stored: boolean): void {
    if (backedUp === stored) return
    backedUp = stored
    for (const listener of [...listeners]) listener()
  }

  async function entryFor(doc: PlanningDoc, hash: string, fileHash: string): Promise<HistoryEntry> {
    return { docId, at: clock.now(), title: doc.title, json: JSON.stringify(doc), hash, base: fileHash }
  }

  /** Keep the newest MAX_ENTRIES. */
  async function trim(): Promise<void> {
    const all = await storage.list(docId)
    if (all.length > MAX_ENTRIES) await storage.remove(all.slice(MAX_ENTRIES).map((e) => e.id!))
  }

  /** Add an entry unless the newest already says the same thing. */
  async function append(doc: PlanningDoc, hash: string, fileHash: string): Promise<number | null> {
    const [newest] = await storage.list(docId)
    if (newest !== undefined && newest.hash === hash) return newest.id ?? null
    const id = await storage.put(await entryFor(doc, hash, fileHash))
    await trim()
    return id
  }

  async function write(): Promise<void> {
    const work = pending
    pending = null
    if (work === null) return
    const hash = await hashOf(work.doc)
    if (!work.dirty) {
      // Back to the state the file has. If the head holds the work that was
      // undone, it must hold this instead, or the next opening offers it.
      if (headId !== undefined) {
        say((await storage.put({ ...(await entryFor(work.doc, hash, base)), id: headId })) !== null)
      } else if (touched) {
        say((await append(work.doc, hash, base)) !== null)
      }
      headId = undefined
      touched = false
      return
    }
    touched = true
    if (headId !== undefined) {
      const stored = await storage.put({ ...(await entryFor(work.doc, hash, base)), id: headId })
      say(stored !== null)
      // ten minutes in: this was the head's last word
      if (clock.now() - headStartedAt >= FREEZE) headId = undefined
      return
    }
    const id = await append(work.doc, hash, base)
    say(id !== null)
    if (id !== null) { headId = id; headStartedAt = clock.now() }
  }

  function schedule(): void {
    cancelPause?.()
    cancelPause = clock.later(() => { cancelPause = null; void enqueue(write) }, PAUSE)
  }

  return {
    get backedUp() { return backedUp },

    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },

    async open(file) {
      cancelPause?.()
      cancelPause = null
      pending = null
      docId = file.docId
      base = await hashOf(file)
      headId = undefined
      touched = false
      const [newest] = await storage.list(docId)
      if (newest === undefined || newest.hash === base) return null
      if (newest.base === base) return { kind: 'offer', entry: newest }
      // The file is not the one the newest entry started from. The file as it
      // now is becomes the newest entry, so that both states are in the
      // history and this opening is not offered anything the next time. The
      // notice is for unsaved work only: an entry that equals its own base
      // was a saved state, and nothing was shadowed by the file moving on.
      const stored = await append(file, base, base)
      say(stored !== null)
      return newest.hash === newest.base ? null : { kind: 'changed-elsewhere' }
    },

    changed(doc, dirty) {
      if (!dirty && !touched) {
        // clean, and nothing of this session's is stored: nothing to say
        cancelPause?.()
        cancelPause = null
        pending = null
        return
      }
      pending = { doc, dirty }
      schedule()
    },

    flush() {
      cancelPause?.()
      cancelPause = null
      return enqueue(write)
    },

    saved(doc) {
      cancelPause?.()
      cancelPause = null
      pending = null
      return enqueue(async () => {
        const hash = await hashOf(doc)
        base = hash
        if (headId !== undefined) {
          say((await storage.put({ ...(await entryFor(doc, hash, hash)), id: headId })) !== null)
        } else {
          say((await append(doc, hash, hash)) !== null)
        }
        headId = undefined
        touched = false
      })
    },

    restore(entry) {
      headId = entry.id
      headStartedAt = entry.at
      touched = true
      return JSON.parse(entry.json) as PlanningDoc
    },

    discard(file) {
      return enqueue(async () => {
        const hash = await hashOf(file)
        say((await append(file, hash, hash)) !== null)
        headId = undefined
        touched = false
      })
    },

    idle() { return queue },
  }
}
