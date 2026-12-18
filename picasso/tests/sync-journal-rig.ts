// The relay for real, in memory (sync spec, ticket 09; « Testing decisions »):
// the relay's own `Room` — the code a Worker runs — over a store in memory and
// a fake clock, and the kernel's own `OnlineTransport` (real encryption, real
// replay, real snapshots) reaching it through a fake `WebSocket`. Nothing is
// mocked between a replica and the journal it leaves behind, so what the
// catch-up reads is what a browser would be handed.

import { createRequire } from 'node:module'

// The relay is plain JavaScript with no package of its own, which Node reads
// as CommonJS: its named exports come through `require`, as in its own tests.
const { Room } = createRequire(import.meta.url)('../../server/sync-worker/src/worker.js') as { Room: new (state: unknown, env: unknown, opts: unknown) => RoomLike }
interface RoomLike {
  join(url: URL, socket: unknown): Promise<Response | null>
  webSocketMessage(socket: unknown, data: string): Promise<void>
  webSocketClose(socket: unknown): Promise<void>
  alarm(): Promise<void>
}

export const HOUR = 3600_000

class MemStorage {
  map = new Map<string, unknown>()
  alarm: number | null = null
  async get(k: string) { return this.map.get(k) }
  async put(k: string, v: unknown) { this.map.set(k, structuredClone(v)) }
  async delete(k: string | string[]) { for (const x of Array.isArray(k) ? k : [k]) this.map.delete(x) }
  async deleteAll() { this.map.clear() }
  async setAlarm(t: number) { this.alarm = t }
  async list(o: { start?: string; end?: string; prefix?: string } = {}) {
    const out = new Map<string, unknown>()
    for (const k of [...this.map.keys()].sort()) {
      if (o.prefix !== undefined && !k.startsWith(o.prefix)) continue
      if (o.start !== undefined && k < o.start) continue
      if (o.end !== undefined && k >= o.end) continue
      out.set(k, this.map.get(k))
    }
    return out
  }
}

export interface RelayWorld {
  /** Move the relay's clock, and fire its alarm if it has come due. */
  tick(ms: number): Promise<void>
  /** What the relay keeps, as it would be after the clock's moves. */
  readonly kept: number
  /** How many operation batches the relay has persisted, and whether it holds a snapshot. */
  readonly seq: number
  readonly hasSnapshot: boolean
  /** Stand in for the browser's `WebSocket` until `restore()`. */
  install(): () => void
  /** Wait until `condition` holds (the transport's work is asynchronous). */
  until(condition: () => boolean, what: string): Promise<void>
}

export function relayWorld(start = Date.UTC(2026, 11, 18, 10, 0, 0)): RelayWorld {
  let now = start
  const store = new MemStorage()
  const sockets: ServerSide[] = []
  const state = {
    storage: store,
    acceptWebSocket: (s: ServerSide) => { sockets.push(s) },
    getWebSockets: () => sockets.slice(),
    setWebSocketAutoResponse() { /* no keepalive here */ },
  }
  const room = new Room(state, {}, { now: () => now, stats: { record() { /* counters are not under test */ } } })

  /** What the relay sees of one connection. */
  class ServerSide {
    att: unknown
    private open: ((text: string) => void) | null = null
    private early: string[] = []
    send(text: string): void {
      if (this.open !== null) this.open(text)
      else this.early.push(text)
    }
    deliverTo(fn: (text: string) => void): void {
      this.open = fn
      for (const text of this.early.splice(0)) fn(text)
    }
    serializeAttachment(a: unknown) { this.att = structuredClone(a) }
    deserializeAttachment() { return this.att }
    close() { /* the client side ends itself */ }
  }

  class FakeSocket {
    static readonly OPEN = 1
    readyState = 0
    onopen: (() => void) | null = null
    onmessage: ((ev: { data: string }) => void) | null = null
    onclose: (() => void) | null = null
    onerror: (() => void) | null = null
    private readonly server = new ServerSide()
    private inbox: Promise<unknown> = Promise.resolve()
    constructor(url: string) {
      void (async () => {
        const refused = await room.join(new URL(url.replace(/^ws/, 'http')), this.server)
        if (refused) { this.onclose?.(); return }
        this.readyState = 1
        this.onopen?.()
        this.server.deliverTo((text) => { setTimeout(() => { this.onmessage?.({ data: text }) }, 0) })
      })()
    }
    send(text: string): void {
      this.inbox = this.inbox.then(() => room.webSocketMessage(this.server, text))
    }
    addEventListener(_: string, fn: () => void): void { void fn }
    close(): void {
      if (this.readyState === 3) return
      this.readyState = 3
      const at = sockets.indexOf(this.server)
      if (at >= 0) sockets.splice(at, 1)
      void room.webSocketClose(this.server).then(() => { this.onclose?.() })
    }
  }

  return {
    async tick(ms) {
      now += ms
      if (store.alarm !== null && store.alarm <= now) {
        store.alarm = null
        await room.alarm()
      }
    },
    get kept() { return store.map.size },
    get seq() { return (store.map.get('seq') as number | undefined) ?? 0 },
    get hasSnapshot() { return store.map.has('snap') },
    install() {
      const g = globalThis as unknown as Record<string, unknown>
      const before = g.WebSocket
      g.WebSocket = FakeSocket
      return () => { g.WebSocket = before }
    },
    async until(condition, what) {
      for (let i = 0; i < 400; i++) {
        if (condition()) return
        await new Promise((resolve) => setTimeout(resolve, 5))
      }
      throw new Error(`never happened: ${what}`)
    },
  }
}
