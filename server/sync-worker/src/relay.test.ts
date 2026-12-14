// The relay at its second seam: a Room and a Stats instantiated over an
// in-memory store, with a fake clock and fake sockets. No network, no
// Cloudflare runtime. What is asserted is what a client or the relay's owner
// could observe: frames received, what survives, what the counters say.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker, { Room, Stats } from './worker.js'

const HOUR = 3600_000
const DAY0 = Date.UTC(2026, 11, 14, 10, 0, 0) // 2026-12-14 10:00 UTC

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

class Sock {
  sent: any[] = []
  att: unknown
  send(t: string) { this.sent.push(t === 'pong' ? t : JSON.parse(t)) }
  serializeAttachment(a: unknown) { this.att = structuredClone(a) }
  deserializeAttachment() { return this.att }
  close() {}
}

function world(opts: { byteCap?: number; start?: number; stats?: Stats; statsStore?: MemStorage } = {}) {
  let now = opts.start ?? DAY0
  const store = new MemStorage()
  const sockets: Sock[] = []
  const state = {
    storage: store,
    acceptWebSocket: (s: Sock) => { sockets.push(s) },
    getWebSockets: () => sockets.slice(),
    setWebSocketAutoResponse() {},
  }
  const statsStore = opts.statsStore ?? new MemStorage()
  const stats = opts.stats ?? new Stats({ storage: statsStore }, {})
  const room = new Room(state, {}, {
    now: () => now,
    byteCap: opts.byteCap,
    stats: { record: (d: unknown) => stats.record(d) },
  })
  const w = {
    store, statsStore, stats, room, sockets,
    /** Join a room by name; returns the socket, or the refusing Response. */
    async join(name = 'dAAAA', tok = 'tok-0123456789', query = '') {
      const s = new Sock()
      const refused = await room.join(new URL(`wss://relay/d/${name}?tok=${tok}${query}`), s)
      return refused ? refused : s
    },
    async say(s: Sock, frame: unknown) {
      await room.webSocketMessage(s, typeof frame === 'string' ? frame : JSON.stringify(frame))
    },
    async leave(s: Sock) {
      sockets.splice(sockets.indexOf(s), 1)
      await room.webSocketClose(s)
    },
    /** Move the clock and fire the alarm if it has come due, as the platform would. */
    async tick(ms: number) {
      now += ms
      if (store.alarm !== null && store.alarm <= now) {
        store.alarm = null
        await room.alarm()
      }
    },
    counters: async () => Object.fromEntries(await statsStore.list({ prefix: 'day:' })),
  }
  return w
}

const op = (n: number, size = 10) => ({ p: 1, k: `k${n}`, i: `i${n}`, d: 'x'.repeat(size) })

test('an unsigned room replays what was persisted to whoever joins later', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.say(a, op(2))
  await w.leave(a)
  const b = (await w.join()) as Sock
  assert.deepEqual(b.sent.map((f) => f.ctl ?? f.q), [1, 2, 'ready'])
})

test('an unsigned room fans frames out to the others but not back to the sender', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  const b = (await w.join()) as Sock
  await w.say(a, { i: 'presence', d: 'hello' })
  assert.deepEqual(b.sent.filter((f) => f.i === 'presence'), [{ i: 'presence', d: 'hello' }])
  assert.equal(a.sent.filter((f) => f.i === 'presence').length, 0)
})

test('a signed room still drops an unsigned persisted frame, and a second token is refused', async () => {
  const w = await world()
  const name = 'w' + 'B'.repeat(43)
  const a = (await w.join(name)) as Sock // no ?w= : a read-only socket
  await w.say(a, op(1))
  await w.leave(a)
  const b = (await w.join(name)) as Sock
  assert.deepEqual(b.sent.map((f) => f.ctl ?? f.q), ['ready']) // nothing was kept
  const intruder = await w.join(name, 'another-token-123')
  assert.equal((intruder as Response).status, 403)
})

test('everything is gone 24 hours after the last connection', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.leave(a)
  await w.tick(24 * HOUR - 1)
  assert.ok(w.store.map.size > 0, 'still there a moment before')
  await w.tick(1)
  assert.equal(w.store.map.size, 0)
  const b = (await w.join()) as Sock
  assert.deepEqual(b.sent.map((f) => f.ctl), ['ready'])
})

test('a connection in between pushes the expiry back by a full 24 hours', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.leave(a)
  await w.tick(20 * HOUR)
  const b = (await w.join()) as Sock
  await w.leave(b)
  await w.tick(23 * HOUR) // 43 h after the first, 23 h after the last
  assert.ok(w.store.map.size > 0)
  await w.tick(1 * HOUR)
  assert.equal(w.store.map.size, 0)
})

test('a room somebody is still connected to is never wiped', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.tick(25 * HOUR)
  assert.ok(w.store.map.size > 0)
  await w.leave(a)
  await w.tick(23 * HOUR)
  assert.ok(w.store.map.size > 0)
  await w.tick(1 * HOUR)
  assert.equal(w.store.map.size, 0)
})

test('the byte ceiling refuses what would exceed it', async () => {
  const w = await world({ byteCap: 100 })
  const a = (await w.join()) as Sock
  await w.say(a, op(1, 40)) // 2 + 40 = 42 bytes
  await w.say(a, op(2, 40)) // 84
  await w.say(a, op(3, 40)) // 126 > 100
  const refusal = a.sent.find((f) => f.ctl === 'refused')
  assert.equal(refusal.code, 'room-full')
  assert.equal(refusal.k, 'k3')
  await w.leave(a)
  const b = (await w.join()) as Sock
  assert.deepEqual(b.sent.filter((f) => !f.ctl).map((f) => f.q), [1, 2])
})

test('a snapshot supersedes the operations it covers and relieves a full room', async () => {
  const w = await world({ byteCap: 100 })
  const a = (await w.join()) as Sock
  await w.say(a, op(1, 40))
  await w.say(a, op(2, 40))
  await w.say(a, op(3, 40)) // refused, the room is full
  await w.say(a, { snap: 1, q: 2, i: 'snap', d: 'S'.repeat(60) }) // admitted even so
  await w.say(a, op(4, 40)) // there is room again
  assert.equal(a.sent.filter((f) => f.ctl === 'refused').length, 1)
  await w.leave(a)
  const b = (await w.join()) as Sock
  const got = b.sent.map((f) => (f.snap ? 'snap@' + f.q : f.ctl ?? f.q))
  assert.deepEqual(got, ['snap@2', 3, 'ready']) // op 4 took seq 3
})

test('a snapshot claiming to cover operations that do not exist yet is ignored', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.say(a, { snap: 1, q: 99, i: 's', d: 'S' })
  await w.leave(a)
  const b = (await w.join()) as Sock
  assert.deepEqual(b.sent.map((f) => f.snap ? 'snap' : f.ctl ?? f.q), [1, 'ready'])
})

test('the counters are exactly rooms, peak, people per room, frames and bytes, per day', async () => {
  const w = await world()
  const a = (await w.join('dROOMONE')) as Sock
  const b = (await w.join('dROOMONE')) as Sock
  await w.say(a, op(1, 8)) // 2 + 8
  await w.say(b, { i: 'p', d: 'hi' })
  await w.leave(a)
  await w.leave(b)
  const w2 = world({ stats: w.stats, statsStore: w.statsStore }) // a second room, same relay
  const c = (await w2.join('dROOMTWO', 'tok-other-room-1')) as Sock
  await w2.leave(c)
  const days = await w.counters()
  assert.deepEqual(days, {
    'day:2026-12-14': {
      rooms: 2,
      peak: 2,
      people: { '1': 1, '2': 1, '3': 0, '4': 0, '5+': 0 },
      frames: 2,
      bytes: JSON.stringify(op(1, 8)).length + JSON.stringify({ i: 'p', d: 'hi' }).length,
    },
  })
})

test('a room used again the next day is counted again, under that day', async () => {
  const w = await world()
  const a = (await w.join('dROOMONE')) as Sock
  await w.leave(a)
  await w.tick(20 * HOUR) // 2026-12-15 06:00
  const b = (await w.join('dROOMONE')) as Sock
  await w.leave(b)
  const days = await w.counters()
  assert.deepEqual(Object.keys(days), ['day:2026-12-14', 'day:2026-12-15'])
  assert.equal((days['day:2026-12-15'] as any).rooms, 1)
})

test('the counters hold nothing that identifies a file, an address or a pseudonym', async () => {
  const w = await world()
  const room = 'dSECRETROOMNAME'
  const tok = 'tok-SECRETTOKEN-9'
  const a = (await w.join(room, tok, '&w=SECRETWRITER')) as Sock
  const b = (await w.join(room, tok)) as Sock
  await w.say(a, { p: 1, k: 'k1', i: 'SECRETPSEUDONYM', d: 'SECRETCIPHERTEXT' })
  await w.say(b, { i: 'SECRETPRESENCE', d: 'SECRETD' })
  await w.leave(a)
  await w.leave(b)
  const raw = JSON.stringify(await w.counters())
  for (const s of ['SECRET', 'secret', tok]) assert.ok(!raw.includes(s), s)
  // and the shape is closed: nothing but the five counters, numbers all the way down
  const [day] = Object.values(await w.counters()) as any[]
  assert.deepEqual(Object.keys(day).sort(), ['bytes', 'frames', 'peak', 'people', 'rooms'])
  assert.deepEqual(Object.keys(day.people).sort(), ['1', '2', '3', '4', '5+'])
  for (const v of [day.rooms, day.peak, day.frames, day.bytes, ...Object.values(day.people)]) {
    assert.equal(typeof v, 'number')
  }
})

test('the counters ignore a record that carries anything beyond the five counters', async () => {
  const w = await world()
  await w.stats.record({ day: '2026-12-14', rooms: 1, room: 'dLEAK', ip: '1.2.3.4' })
  const raw = JSON.stringify(await w.counters())
  assert.ok(!raw.includes('LEAK') && !raw.includes('1.2.3.4'))
})

test('a first connection that is refused leaves nothing that outlives 24 hours', async () => {
  const w = await world()
  const refused = await w.join('w' + 'C'.repeat(43), 'tok-0123456789', '&w=' + 'x'.repeat(90))
  assert.ok(refused instanceof Response && refused.status >= 400)
  await w.tick(24 * HOUR)
  assert.equal(w.store.map.size, 0)
})

test('joining alone pushes the expiry back: the room outlives the first 24 hours when a later joiner vanishes silently', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.leave(a) // expiry: +24 h
  await w.tick(20 * HOUR)
  const b = (await w.join()) as Sock // renews it to +44 h
  w.sockets.splice(w.sockets.indexOf(b), 1) // gone with no close, no error: only the join renewed anything
  await w.tick(4 * HOUR) // 24 h after the first connection
  assert.ok(w.store.map.size > 0, 'a join must have pushed the expiry back')
  await w.tick(20 * HOUR) // 24 h after the join
  assert.equal(w.store.map.size, 0)
})

test('a signed room accepts a validly signed frame and replays it', async () => {
  const w = await world()
  const b64u = (u8: Uint8Array) => Buffer.from(u8).toString('base64url')
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)))
  const name = 'w' + b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', Buffer.from(pub, 'base64url'))))
  const writer = (await w.join(name, 'tok-0123456789', '&w=' + pub)) as Sock
  const frame = { p: 1, k: 'k1', i: 'ident', d: 'cipher' }
  const g = b64u(new Uint8Array(await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, new TextEncoder().encode(`${frame.i}.${frame.d}`),
  )))
  await w.say(writer, { ...frame, g })
  assert.deepEqual(writer.sent.map((f) => f.ctl ?? f.q), ['ready', 'ack'])
  await w.say(writer, { ...frame, k: 'k2', g: 'A'.repeat(86) }) // a bad signature is dropped
  await w.leave(writer)
  const reader = (await w.join(name)) as Sock
  assert.deepEqual(reader.sent.map((f) => f.ctl ?? f.q), [1, 'ready'])
})

test('/stats is closed without the secret, forbidden with a wrong one, and returns the counters with the right one', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.leave(a)
  const env = (token?: string) => ({
    STATS_TOKEN: token,
    STATS: { idFromName: () => 'all', get: () => ({ fetch: (r: Request) => w.stats.fetch(r) }) },
  })
  const ask = (e: unknown, auth?: string) =>
    worker.fetch(new Request('https://relay/stats', auth ? { headers: { authorization: `Bearer ${auth}` } } : {}), e)
  assert.equal((await ask(env(undefined))).status, 404) // no secret configured
  assert.equal((await ask(env('s3cret-value'))).status, 403) // none presented
  assert.equal((await ask(env('s3cret-value'), 'wrong-value!')).status, 403)
  const ok = await ask(env('s3cret-value'), 's3cret-value')
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), await w.counters())
})

test('a connection that drops by error starts the 24 hours like a clean close', async () => {
  const w = await world()
  const a = (await w.join()) as Sock
  await w.say(a, op(1))
  await w.tick(10 * HOUR)
  w.sockets.splice(w.sockets.indexOf(a), 1)
  await w.room.webSocketError(a)
  await w.tick(23 * HOUR)
  assert.ok(w.store.map.size > 0)
  await w.tick(1 * HOUR)
  assert.equal(w.store.map.size, 0)
})
