// The room a picasso derives from its own identity (sync spec, ticket 05).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PICASSO_RELAY_HOST, deriveRoom, roomUrl } from '../src/sync/room.ts'

test('two sessions on one docId derive the same room and key; two docIds never share', async () => {
  const a = await deriveRoom('7f3c0d7e-aaaa-4bbb-8ccc-000000000001')
  const again = await deriveRoom('7f3c0d7e-aaaa-4bbb-8ccc-000000000001')
  const other = await deriveRoom('7f3c0d7e-aaaa-4bbb-8ccc-000000000002')
  assert.deepEqual(a, again)
  assert.notEqual(a.name, other.name)
  assert.notEqual(a.key, other.key)
})

test('the name is a hash the relay reads as an unsigned room, apart from the key', async () => {
  const docId = '7f3c0d7e-aaaa-4bbb-8ccc-000000000001'
  const { name, key } = await deriveRoom(docId)
  // `d`, never `w`: a `w` name is the relay's signed room
  assert.match(name, /^d[A-Za-z0-9_-]{43}$/)
  assert.match(key, /^[A-Za-z0-9_-]{43}$/)
  assert.ok(!name.includes(docId) && !key.includes(docId))
  // the label keeps them apart: the name says nothing about the key
  assert.notEqual(name.slice(1), key)
})

test('the room address, on a host that is Picasso’s and cannot resolve yet', () => {
  assert.equal(roomUrl('wss://relay.example/', 'dAbc'), 'wss://relay.example/d/dAbc')
  // the placeholder that cannot resolve — or, TEMPORARILY until ticket 10, the local relay
  assert.match(PICASSO_RELAY_HOST, /^(wss:\/\/.+\.invalid|ws:\/\/127\.0\.0\.1:8787)$/)
  assert.doesNotMatch(PICASSO_RELAY_HOST, /bento/i)
})

test('a derived room is always an unsigned `d` room, never the relay’s signed `w`', async () => {
  for (let i = 0; i < 200; i++) assert.equal((await deriveRoom(`doc-${i}`)).name[0], 'd')
})
