// Two clients against a REAL relay (server/sync-worker under `wrangler dev`).
//
// Not part of `npm test` (the name does not end in `.test.ts`): it needs the
// relay running and a Node with a global WebSocket (>= 22). Run it with
//
//   cd server/sync-worker && npx wrangler dev --port 8787      # one terminal
//   cd picasso && npm run test:relay        (RELAY=ws://127.0.0.1:8787 by default)
//
// It plays what the app does — `attachSync` and `joinRoom`, with the kernel's
// real `OnlineTransport` over a real socket and a room derived from a docId —
// twice, and checks that presence crosses before acceptance and that an edit
// crosses after. Exit code 0 = it works; anything else prints what did not.

import { createStore } from '../src/store.ts'
import { attachSync } from '../src/sync/replica.ts'
import { joinRoom } from '../src/sync/relay.ts'
import { createSyncStatus } from '../src/sync/status.ts'
import { camp, place } from './board-fixtures.ts'

const host = process.env.RELAY ?? 'ws://127.0.0.1:8787'

// what the kernel's session finds when it looks for a browser
const g = globalThis as unknown as Record<string, unknown>
g.window = {
  addEventListener() { /* no page to leave */ },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
  setInterval: (fn: () => void, ms?: number) => setInterval(fn, ms),
  clearInterval: (id: number) => clearInterval(id),
}
g.BroadcastChannel = class { onmessage: unknown = null; postMessage() { /* */ } close() { /* */ } }

const wait = async (what: string, ok: () => boolean, ms = 8000): Promise<void> => {
  const end = Date.now() + ms
  while (!ok()) {
    if (Date.now() > end) throw new Error(`timed out waiting for: ${what}`)
    await new Promise((r) => setTimeout(r, 50))
  }
}

async function main(): Promise<void> {
  if (typeof WebSocket === 'undefined') throw new Error('no global WebSocket: use Node >= 22')
  let doc = camp(2, ['Hiboux'])
  const [day1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  const [next, id] = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Montage' })
  doc = next
  // a fresh docId, so a leftover room of an earlier run cannot answer
  doc = { ...doc, docId: `live-${Date.now()}-${Math.random().toString(36).slice(2)}` }

  const clients = [0, 1].map(() => {
    const store = createStore(structuredClone(doc), 'edit')
    const sync = attachSync(store)
    const status = createSyncStatus()
    return { store, sync, status }
  })
  for (const c of clients) await joinRoom(c.sync, doc.docId, c.status, { host })
  await wait('both sockets open', () => clients.every((c) => c.status.relay === 'open'))
  console.log('ok: both clients are connected (status open)')
  await wait('presence both ways', () => clients.every((c) => c.sync.session.peers().length === 1))
  console.log('ok: each sees the other before anything is accepted')

  const [a, b] = clients
  a.sync.gate.accept()
  b.sync.gate.accept()
  a.store.clickBoard({ activityId: id, column: 0 })
  a.store.moveSelection('down')
  a.sync.flush()
  const moved = a.store.doc.activities.find((x) => x.id === id)!.start
  await wait('the edit crosses', () => b.store.doc.activities.find((x) => x.id === id)?.start === moved)
  console.log('ok: an edit made on one arrives on the other, start =', moved)
}

main().then(() => process.exit(0), (e: unknown) => {
  console.error('FAILED:', e)
  if (String(e).includes('both sockets open')) {
    console.error(`The relay probably is not running at ${host}: start it with  cd server/sync-worker && npx wrangler dev --port 8787  (Node >= 22.19)`)
  }
  process.exit(1)
})
