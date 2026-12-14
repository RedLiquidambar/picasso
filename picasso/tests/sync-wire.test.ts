// The planning on the wire, and put right after a merge (sync spec, ticket 01).
// Pure: no session, no network — what `wire.ts` and `repair.ts` promise alone.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { validatePlanning } from '../src/model.ts'
import { fromWire, toWire } from '../src/sync/wire.ts'
import { repairPlanning } from '../src/sync/repair.ts'
import { camp, place } from './board-fixtures.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = place(doc, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Montage' })[0]
  doc = place(doc, { dayId: day1, start: '12:00', end: '13:00', label: 'Repas' })[0]
  doc = place(doc, { dayId: day2, trackId: loutres, start: '09:00', end: '10:00', label: 'Marche' })[0]
  return { doc, day1, day2, hiboux, loutres }
}

test('a planning goes onto the wire and comes back the same, object for object', () => {
  const { doc } = sample()
  const wire = toWire(doc)
  const back = fromWire(wire, doc)
  assert.deepEqual(back, doc)
  assert.equal(back.activities, doc.activities, 'nothing changed: the very same lists')
  assert.equal(back.days[0], doc.days[0])
})

test('an activity\'s place is one value on the wire; the rest are properties of their own', () => {
  const { doc, day1, hiboux } = sample()
  const node = toWire(doc).nodes.find((n) => n.id === `activity:${doc.activities[0].id}`)!
  assert.deepEqual(node.geo, { dayId: day1, trackId: hiboux, start: '09:00', end: '10:00' })
  assert.equal(node.label, 'Montage')
  assert.equal('start' in node, false)
  const common = toWire(doc).nodes.find((n) => n.id === `activity:${doc.activities[1].id}`)!
  assert.equal('trackId' in (common.geo as object), false, 'a common activity has no Track on the wire either')
})

test('what stays on this computer is not on the wire', () => {
  const { doc } = sample()
  const wire = toWire({ ...doc, collab: { room: 'x', key: 'y' }, view: { blocks: { legend: { place: 'left', show: false, order: 2 } }, panels: { left: 20 } } } as typeof doc)
  for (const key of ['collab', 'view', 'format', 'version', 'modified']) assert.equal(key in wire, false, key)
  assert.deepEqual(Object.keys(wire).filter((k) => k.startsWith('view')), [], 'no part of this person\'s screen is on the wire')
  const mine = { blocks: { legend: { place: 'right', show: true } }, panels: { right: 30 } }
  const back = fromWire(wire, { ...doc, view: mine } as typeof doc)
  assert.deepEqual(back.view, mine, 'this person\'s layout is kept')
})

test('the wire holds the camp and the paper, and nothing of a reader\'s comfort', () => {
  const { doc } = sample()
  const full = {
    ...doc, startDate: '2027-07-10', notes: 'x', theme: { accent: '#123456' },
    view: {
      dateFormat: 'Monday', responsibleCounts: true, axisWidth: 6, rowHeight: 2, background: '#ffffff',
      paper: { size: 'A3' }, print: { band: 'first-row' },
      blocks: { legend: { show: false, place: 'left', order: 3, printOn: 'none', paperPlace: 'top' } },
      panels: { left: 20 },
    },
  } as unknown as typeof doc
  const keys = Object.keys(toWire(full)).sort()
  assert.deepEqual(keys, [
    'docId', 'grid', 'nodes', 'notes', 'startDate', 'theme', 'title',
    'view:axisWidth', 'view:background', 'view:bloc:legend:paperPlace', 'view:bloc:legend:printOn', 'view:dateFormat',
    'view:paper:size', 'view:print:band', 'view:responsibleCounts', 'view:rowHeight',
  ])
  assert.equal(toWire(full)['view:bloc:legend:printOn'], 'none')
  // and it comes back whole where the screen's own parts were already
  const back = fromWire(toWire(full), full)
  assert.deepEqual(back, full)
  assert.equal(back.view, full.view)
})

test('the order of Days and Tracks is the order of the nodes', () => {
  const { doc } = sample()
  const wire = toWire(doc)
  wire.nodes.reverse()
  const back = fromWire(wire, doc)
  assert.deepEqual(back.tracks.map((t) => t.id), doc.tracks.map((t) => t.id).reverse())
})

test('a valid planning needs no repair, and is returned as it is', () => {
  const { doc } = sample()
  assert.equal(repairPlanning(doc), doc)
})

test('an activity left on a Day or Track that is gone is removed; what it held is let go of', () => {
  const { doc, loutres, day2 } = sample()
  const noTrack = { ...doc, tracks: doc.tracks.filter((t) => t.id !== loutres) }
  const repaired = repairPlanning(noTrack)
  assert.equal(repaired.activities.some((a) => a.trackId === loutres), false)
  assert.equal(repaired.activities.length, doc.activities.length - 1)
  assert.equal(validatePlanning(repaired).ok, true)
  const noDay = { ...doc, days: doc.days.filter((d) => d.id !== day2) }
  assert.equal(validatePlanning(repairPlanning(noDay)).ok, true)
  const withGhost = { ...doc, activities: doc.activities.map((a, i) => (i === 0 ? { ...a, categoryId: 'gone', responsibleIds: ['gone'], teamIds: ['gone'] } : a)) }
  const cleaned = repairPlanning(withGhost).activities[0]
  assert.equal('categoryId' in cleaned, false)
  assert.equal('responsibleIds' in cleaned, false)
  assert.equal('teamIds' in cleaned, false)
})

test('a repair that must create a Track or a Day derives its identifier: same on every replica', () => {
  const { doc } = sample()
  const bare = { ...doc, tracks: [], days: [], activities: [] }
  const one = repairPlanning(bare)
  const other = repairPlanning(structuredClone(bare))
  assert.deepEqual(one.tracks, other.tracks)
  assert.deepEqual(one.days, other.days)
  assert.equal(one.tracks.length, 1)
  assert.equal(validatePlanning(one).ok, true)
  const elsewhere = repairPlanning({ ...bare, docId: 'another-file' })
  assert.notEqual(elsewhere.tracks[0].id, one.tracks[0].id)
})
