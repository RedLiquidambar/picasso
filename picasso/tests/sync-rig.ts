// The room of replicas — the main seam of the sync slice (sync spec, « Testing
// decisions », seam 1; ticket 01).
//
// N replicas of one planning, each with a REAL store, the REAL kernel session
// and the REAL adapter (`src/sync/replica.ts`), joined by a fake network that
// can delay, reorder, duplicate and cut frames. They are driven by the
// editor's own mutations — the store's methods, as the shell calls them — and
// what is asserted is what a person would see: the planning each one holds.
//
// Everything random comes from one seeded generator, and so do the actors'
// identifiers and the identifiers the model mints, so a failure replays from
// its seed. The session wants `window` and a BroadcastChannel; both are stubs
// here, and a timer never runs by itself.

import { layoutBoard } from '../src/board/layout.ts'
import { validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { createStore, stacksOf } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import { attachSync } from '../src/sync/replica.ts'
import type { PlanningSync } from '../src/sync/replica.ts'
import type { Frame, Transport } from '../../kernel/src/sync/session.ts'

/** mulberry32: small, seedable, good enough to shuffle a network. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let stubbed = false
const timers = new Map<number, () => void>()
let timerId = 0

/** What the kernel's session finds when it looks for a browser. */
function installBrowserStubs(): void {
  if (stubbed) return
  stubbed = true
  const g = globalThis as unknown as Record<string, unknown>
  g.window = {
    addEventListener() { /* no page to leave */ },
    setTimeout(fn: () => void) { timers.set(++timerId, fn); return timerId },
    clearTimeout(id: number) { timers.delete(id) },
    // the heartbeat never beats: presence is not under test here
    setInterval() { return 0 },
    clearInterval() { /* nothing scheduled */ },
  }
  g.BroadcastChannel = class {
    onmessage: unknown = null
    postMessage() { /* every tab of this machine is a replica of the room instead */ }
    close() { /* nothing open */ }
  }
}

export interface NetOptions {
  /** Which replicas have already accepted, by index. Default: all. The app
   *  itself opens in presence only (`accepted: false`). */
  accepted?: boolean[]
  /** The format version of each replica, by index (default: this build's). */
  formats?: number[]
  /** Chance a frame is delivered twice. */
  duplicate?: number
  /** Largest delay, in ticks, a frame may be given: a later frame may overtake. */
  maxDelay?: number
  /** Each replica's own file, by index, when the files of one picasso differ
   *  at the moment of opening (ticket 07). Same `docId`; default: `planning`. */
  plannings?: PlanningDoc[]
}

interface InFlight { to: number; frame: Frame; due: number; order: number }

/** The fake network: frames go in, come out later, out of order, twice or never. */
export class Net {
  private queue: InFlight[] = []
  private clock = 0
  private counter = 0
  private readonly receivers: Array<((frame: Frame) => void) | undefined> = []
  private readonly down = new Set<number>()
  constructor(private readonly random: () => number, private readonly options: NetOptions = {}) {}

  register(index: number, onFrame: (frame: Frame) => void): void { this.receivers[index] = onFrame }

  /** Every frame ever handed to the network, as the relay would see it. */
  readonly sent: string[] = []

  send(from: number, frame: Frame): void {
    if (this.down.has(from)) return // a cut replica is heard by no one
    this.sent.push(JSON.stringify(frame))
    for (let to = 0; to < this.receivers.length; to++) {
      if (to === from || this.receivers[to] === undefined) continue
      const copies = this.random() < (this.options.duplicate ?? 0) ? 2 : 1
      for (let c = 0; c < copies; c++) {
        const delay = Math.floor(this.random() * ((this.options.maxDelay ?? 0) + 1))
        this.queue.push({ to, frame: JSON.parse(JSON.stringify(frame)) as Frame, due: this.clock + delay, order: this.counter++ })
      }
    }
  }

  /** The replica can neither send nor hear until `restore`. */
  cut(index: number): void { this.down.add(index) }
  restore(index: number): void { this.down.delete(index) }
  isCut(index: number): boolean { return this.down.has(index) }

  /** Deliver what is due, in due order, one tick on. Frames for a cut replica are lost. */
  tick(): void {
    this.clock += 1
    this.deliver((m) => m.due <= this.clock)
  }

  /** Deliver everything, until nothing is in flight, however long it takes. */
  async quiet(settle: () => Promise<void>): Promise<void> {
    for (let guard = 0; guard < 10_000; guard++) {
      if (this.queue.length === 0) { await settle(); if (this.queue.length === 0) return }
      this.clock = Math.max(this.clock, ...this.queue.map((m) => m.due))
      this.deliver((m) => m.due <= this.clock)
      await settle()
    }
    throw new Error('the network never went quiet')
  }

  private deliver(due: (m: InFlight) => boolean): void {
    const now = this.queue.filter(due).sort((a, b) => a.due - b.due || a.order - b.order)
    this.queue = this.queue.filter((m) => !due(m))
    for (const m of now) {
      if (this.down.has(m.to)) continue
      this.receivers[m.to]?.(m.frame)
    }
  }
}

export interface Replica {
  readonly index: number
  readonly store: EditorStore
  readonly sync: PlanningSync
  /** Every state this replica's store announced that `validatePlanning` refused. */
  readonly invalid: string[]
  transport: Transport
}

export interface Room {
  readonly net: Net
  readonly replicas: Replica[]
  readonly random: () => number
  /** Send what each replica has changed, deliver everything, settle, and — when
   *  cuts are open — bring every replica back first. */
  converge(): Promise<void>
  /** Cut a replica off and bring it back with a fresh hello: what it missed is replayed. */
  reconnect(index: number): void
}

let minted = 0

/** `count` replicas of `planning`, all in edit mode, joined by one fake network. */
export function createRoom(count: number, planning: PlanningDoc, seed: number, options: NetOptions = {}): Room {
  installBrowserStubs()
  const random = seeded(seed)
  // actor ids come from Math.random inside the session, and new ids from
  // crypto.randomUUID inside the model: both replay from the seed
  const realRandom = Math.random
  const realUuid = crypto.randomUUID.bind(crypto)
  Math.random = random
  ;(crypto as unknown as { randomUUID: () => string }).randomUUID = () => `00000000-0000-4000-8000-${String(++minted).padStart(12, '0')}`
  const net = new Net(random, options)
  const replicas: Replica[] = []
  try {
    for (let index = 0; index < count; index++) {
      const store = createStore(structuredClone(options.plannings?.[index] ?? planning), 'edit')
      const sync = attachSync(store, { accepted: options.accepted?.[index] ?? true, formatVersion: options.formats?.[index] })
      const invalid: string[] = []
      const check = () => {
        const result = validatePlanning(store.doc)
        if (!result.ok) invalid.push(result.problems.map((p) => `${p.path}: ${p.message}`).join('; '))
        // and so is every snapshot of the undo and redo stacks, at every announcement
        const { past, future } = stacksOf(store)
        for (const snapshot of [...past, ...future]) {
          const verdict = validatePlanning(snapshot)
          if (!verdict.ok) invalid.push(`a stacked snapshot: ${verdict.problems.map((p) => `${p.path}: ${p.message}`).join('; ')}`)
        }
      }
      store.subscribe(check)
      const replica: Replica = {
        index, store, sync, invalid,
        transport: sync.connect((_docId, onFrame) => {
          net.register(index, onFrame)
          return { kind: 'fake', send: (frame) => net.send(index, frame), close() { /* the net keeps the receiver */ } }
        }),
      }
      replicas.push(replica)
    }
  } finally {
    Math.random = realRandom
    ;(crypto as unknown as { randomUUID: () => string }).randomUUID = realUuid
  }
  const settle = async () => { await Promise.all(replicas.map((r) => r.sync.settled())) }
  return {
    net, replicas, random,
    async converge() {
      for (let round = 0; round < 6; round++) {
        for (const r of replicas) { net.restore(r.index); r.sync.flush() }
        // a hello from each replica makes the others say what they hold
        for (const r of replicas) reconnectOne(r)
        await net.quiet(settle)
        for (const r of replicas) r.sync.flush()
        await net.quiet(settle)
      }
    },
    reconnect(index) { net.restore(index); reconnectOne(replicas[index]) },
  }

  function reconnectOne(r: Replica): void {
    r.sync.disconnect(r.transport)
    r.transport = r.sync.connect((_docId, onFrame) => {
      net.register(r.index, onFrame)
      return { kind: 'fake', send: (frame) => net.send(r.index, frame), close() { /* kept */ } }
    })
  }
}

/** What a person would compare: the planning, minus the stamp of its last save. */
export function content(doc: PlanningDoc): string {
  const { modified: _modified, view, ...rest } = doc
  // a person's own screen (which blocs are shown, where, the panels' sizes) is
  // theirs and differs between replicas by design; the camp's part must agree
  const shared = sharedViewOnly(view)
  return JSON.stringify(shared === undefined ? rest : { ...rest, view: shared }, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : value)
}

function sharedViewOnly(view: PlanningDoc['view']): PlanningDoc['view'] {
  if (view === undefined) return undefined
  const { blocks, panels: _panels, ...plain } = view
  void _panels
  const kept: Record<string, unknown> = {}
  for (const [name, own] of Object.entries(blocks ?? {})) {
    const facts = { ...(own.printOn === undefined ? {} : { printOn: own.printOn }), ...(own.paperPlace === undefined ? {} : { paperPlace: own.paperPlace }) }
    if (Object.keys(facts).length > 0) kept[name] = facts
  }
  const out = { ...plain, ...(Object.keys(kept).length > 0 ? { blocks: kept } : {}) }
  return Object.keys(out).length === 0 ? undefined : out as PlanningDoc['view']
}

/** The column that holds an activity — where a click on it would land. */
export function columnOf(doc: PlanningDoc, activityId: string): number {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (activity === undefined) return -1
  const layout = layoutBoard(doc, { mode: 'edit' })
  return layout.columns.findIndex((c) => c.dayId === activity.dayId && (activity.trackId === undefined || c.trackId === activity.trackId))
}

/** Select an activity as a click would. False when it is not on the board. */
export function select(store: EditorStore, activityId: string): boolean {
  const column = columnOf(store.doc, activityId)
  if (column < 0) return false
  store.clickBoard({ activityId, column })
  return store.selection.ids.includes(activityId)
}
