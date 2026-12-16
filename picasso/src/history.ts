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

import { upgradePlanning } from './model.ts'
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
  /** Take an entry back as the planning, and carry on writing into it. Under
   *  the identity of `live`, the planning that is open: `withLiveIdentity`. */
  restore(entry: HistoryEntry, live: PlanningDoc): PlanningDoc
  /** Take an older entry back as new work — unlike `restore`, it does not
   *  carry on writing into that entry: an old version stays what it was. */
  take(entry: HistoryEntry, live: PlanningDoc): PlanningDoc
  /** Every entry of this planning, newest first. */
  list(): Promise<HistoryEntry[]>
  /** Delete this planning's history from this computer, and nothing else's. */
  erase(): Promise<void>
  /** Refuse an offer: the file as it is becomes the newest entry, so the
   *  offer does not come back, and the refused work stays where it was. */
  discard(file: PlanningDoc): Promise<void>
  /** Keep this planning as an entry of its own, now: a version somebody may
   *  want back (the one a leader gave up by joining a room, sync ticket 07).
   *  Not a head — nothing rewrites it — and not written twice when the newest
   *  entry already says the same thing. */
  keep(doc: PlanningDoc): Promise<void>
  /** Start the timeline of `copy`, a planning that has just become a document
   *  of its own (a new `docId`): every entry of this one is COPIED under the
   *  new identity, and the old identity keeps all of its own — two tabs of
   *  one computer may still be working on it. Then carries on as `open(copy)`
   *  would, over the new identity. */
  inherit(copy: PlanningDoc): Promise<void>
  /** Resolves when every write started so far has finished. */
  idle(): Promise<void>
  /** Whether the last write really stored; null before any was tried. */
  readonly backedUp: boolean | null
  /** Called after a write, an erase, or any other change to what `list` and
   *  `backedUp` would say. */
  subscribe(listener: () => void): () => void
}

/** How long after the last change the head is rewritten. */
const PAUSE = 2_000
/** How long one head collects changes before it freezes. */
const FREEZE = 10 * 60_000
/** How many of the newest entries are always kept, whatever their age. */
const RECENT = 5
/** How many calendar days, today included, keep their last state. */
const DAYS = 12
/** How many calendar weeks beyond those keep their last state. */
const WEEKS = 3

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
  // `collab` is the room's wiring and the sync engine's state, not the camp's
  // content: it changes at every save (the state is stamped into the file) and
  // is no part of what a restore gives back — see `withLiveIdentity`
  const { modified: _modified, collab: _collab, ...content } = doc
  return JSON.stringify(sorted(content))
}

/** The planning as a history entry keeps it: content only. `collab` carries
 *  the room's id and its keys — the read key, the writer's private key — and
 *  an entry lives in IndexedDB, which every local file shares under `file://`:
 *  any other page could read them there, or file an entry of its own carrying
 *  a room of its choosing. Bento learnt this the hard way (#520, #611). */
function contentOnly(doc: PlanningDoc): string {
  const { collab: _collab, ...content } = doc
  return JSON.stringify(content)
}

/**
 * An older state of the planning, brought back — as content, under the
 * identity of the planning that is open.
 *
 * Restoring an entry rolls back what the camp says, never WHO the document is:
 * its `docId` and its `collab` (the room, the keys, the capability to write)
 * stay those of the live planning. Otherwise a restore could bring back a room
 * whose keys were rotated since — a cut-off copy rejoining — or move the file
 * to a room an entry forged for it (Bento #605, #611, `type: undo moves
 * content, never identity`). The same rule holds for undo (`store.ts`).
 */
export function withLiveIdentity(entry: PlanningDoc, live: PlanningDoc): PlanningDoc {
  const { collab: _theirs, ...content } = entry
  const doc: PlanningDoc = { ...content, docId: live.docId }
  if (live.collab !== undefined) doc.collab = live.collab
  return doc
}

const DAY_MS = 86_400_000

/** The leader's calendar day, as a whole number: the same for every moment
 *  between their midnights, wherever they are. Built from the local date's
 *  parts so a shifted clock (summer time) cannot split or merge a day. */
function dayOf(moment: number): number {
  const date = new Date(moment)
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)
}

/** The Monday-to-Sunday week a day falls in. Day 0 is a Thursday, so a week
 *  begins three days before it. */
const weekOf = (day: number): number => Math.floor((day + 3) / 7)

/**
 * Which entries of a document survive, `entries` being newest first.
 *
 * Recent work is dense and old work is coarse, because a state from last
 * Tuesday is worth more than the tenth state of this afternoon:
 *  · the RECENT newest are kept as they are — unless they are older than the
 *    longest reach, which nothing outlives;
 *  · of the older ones, the last of each calendar day, over the DAYS days
 *    ending today;
 *  · of those older still, the last of each week, over the WEEKS weeks that
 *    precede the daily window;
 *  · everything else goes. That is at most 5 + 12 + 3 = 20 entries and about
 *    five weeks of reach.
 * A day or week nobody edited has no entry; nothing is invented for it.
 */
function retain(entries: HistoryEntry[], now: number): HistoryEntry[] {
  const today = dayOf(now)
  const dailyFrom = today - (DAYS - 1)
  // the newest week the weekly tier may use is the one holding the day just
  // before the daily window; it and the WEEKS - 1 before it are in reach
  const newestWeek = weekOf(dailyFrom - 1)
  // the Monday of the oldest week in reach
  const reachFrom = (newestWeek - (WEEKS - 1)) * 7 - 3
  const lastDays = new Set<number>()
  const lastWeeks = new Set<number>()
  return entries.filter((entry, index) => {
    const day = dayOf(entry.at)
    if (day < reachFrom) return false
    if (index < RECENT) return true
    if (day >= dailyFrom) {
      // newest first: the first entry met for a day is that day's last state
      if (lastDays.has(day)) return false
      lastDays.add(day)
      return true
    }
    const week = weekOf(day)
    if (week > newestWeek - WEEKS && week <= newestWeek) {
      if (lastWeeks.has(week)) return false
      lastWeeks.add(week)
      return true
    }
    return false
  })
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

  function say(stored: boolean | null): void {
    backedUp = stored
    for (const listener of [...listeners]) listener()
  }

  async function entryFor(doc: PlanningDoc, hash: string, fileHash: string): Promise<HistoryEntry> {
    return { docId, at: clock.now(), title: doc.title, json: contentOnly(doc), hash, base: fileHash }
  }

  /** Let go of what retention no longer keeps. */
  async function trim(): Promise<void> {
    const all = await storage.list(docId)
    const kept = new Set(retain(all, clock.now()))
    const gone = all.filter((entry) => !kept.has(entry)).map((entry) => entry.id!)
    if (gone.length > 0) await storage.remove(gone)
  }

  /** Add an entry unless the newest already says the same thing. `added` is
   *  false for that case, and its id is then the NEWEST's — an entry that is
   *  somebody's version, not a head to rewrite. */
  async function append(doc: PlanningDoc, hash: string, fileHash: string): Promise<{ id: number | null; added: boolean }> {
    const [newest] = await storage.list(docId)
    if (newest !== undefined && newest.hash === hash) return { id: newest.id ?? null, added: false }
    const id = await storage.put(await entryFor(doc, hash, fileHash))
    await trim()
    return { id, added: true }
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
        say((await append(work.doc, hash, base)).id !== null)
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
    const { id, added } = await append(work.doc, hash, base)
    say(id !== null)
    // only an entry this write made is a head to go on rewriting: a state
    // that was already the newest is a version, and stays what it was
    if (added && id !== null) { headId = id; headStartedAt = clock.now() }
  }

  /** Drop the write that was waiting for the pause, if any. */
  function stopPause(): void {
    cancelPause?.()
    cancelPause = null
  }

  function schedule(): void {
    stopPause()
    cancelPause = clock.later(() => { cancelPause = null; void enqueue(write) }, PAUSE)
  }

  return {
    get backedUp() { return backedUp },

    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },

    async open(file) {
      stopPause()
      pending = null
      docId = file.docId
      // what has aged out since the last session goes now, not at the next
      // write: a file only ever read would otherwise keep names for ever
      await trim()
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
      say(stored.id !== null)
      return newest.hash === newest.base ? null : { kind: 'changed-elsewhere' }
    },

    changed(doc, dirty) {
      if (!dirty && !touched) {
        // clean, and nothing of this session's is stored: nothing to say
        stopPause()
        pending = null
        return
      }
      pending = { doc, dirty }
      schedule()
    },

    flush() {
      stopPause()
      return enqueue(write)
    },

    saved(doc) {
      stopPause()
      pending = null
      return enqueue(async () => {
        const hash = await hashOf(doc)
        base = hash
        if (headId !== undefined) {
          say((await storage.put({ ...(await entryFor(doc, hash, hash)), id: headId })) !== null)
        } else {
          say((await append(doc, hash, hash)).id !== null)
        }
        headId = undefined
        touched = false
      })
    },

    restore(entry, live) {
      headId = entry.id
      headStartedAt = entry.at
      touched = true
      return withLiveIdentity(upgradePlanning(JSON.parse(entry.json)) as PlanningDoc, live)
    },

    take(entry, live) {
      headId = undefined
      touched = true
      return withLiveIdentity(upgradePlanning(JSON.parse(entry.json)) as PlanningDoc, live)
    },

    list() { return storage.list(docId) },

    erase() {
      stopPause()
      pending = null
      return enqueue(async () => {
        await storage.clear(docId)
        headId = undefined
        touched = false
        // nothing is backed up any more, and the bar must stop saying so
        say(null)
      })
    },

    discard(file) {
      return enqueue(async () => {
        const hash = await hashOf(file)
        say((await append(file, hash, hash)).id !== null)
        headId = undefined
        touched = false
      })
    },

    keep(doc) {
      return enqueue(async () => {
        const hash = await hashOf(doc)
        say((await append(doc, hash, base)).id !== null)
        // whatever head was being rewritten is not this entry: it must never
        // be overwritten by the planning that replaces it
        headId = undefined
        touched = true
      })
    },

    inherit(copy) {
      stopPause()
      pending = null
      return enqueue(async () => {
        const from = docId
        const entries = await storage.list(from)
        // oldest first, so the copies keep their order in the new timeline
        for (const entry of [...entries].reverse()) {
          const { id: _id, ...rest } = entry
          await storage.put({ ...rest, docId: copy.docId })
        }
        docId = copy.docId
        base = await hashOf(copy)
        headId = undefined
        touched = false
        await trim()
        const [newest] = await storage.list(docId)
        if (newest === undefined || newest.hash !== base) say((await append(copy, base, base)).id !== null)
        else say(true)
      })
    },

    idle() { return queue },
  }
}
