// Nothing the board shows may depend on the order of the activities array
// (sync spec, ticket 02; collab-design point 3). Two replicas hold the same
// activities, perhaps in two orders until the engine has settled them, and
// must draw, number, walk and select the same thing. Each test builds ONE
// planning full of ties — same Track, same times — and reads it under several
// permutations of `activities` and `annotations`.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { hitRect, nearestBox } from '../src/board/hit.ts'
import { addCategory, computeActivityPrefix } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { camp, evenMetrics, place } from './board-fixtures.ts'

/** mulberry32, as the room of replicas has it. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tied(): { doc: PlanningDoc; ids: string[] } {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'cat', name: 'Jeux', color: '#3366cc', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'day' } })
  const ids: string[] = []
  const put = (a: Parameters<typeof place>[1]) => { const [next, id] = place(doc, { categoryId: 'cat', ...a }); doc = next; ids.push(id) }
  // three on one Track at the very same time; two of them identical
  put({ dayId: day1, trackId: hiboux, start: '09:00', end: '10:00', label: 'A' })
  put({ dayId: day1, trackId: hiboux, start: '09:00', end: '10:00', label: 'B' })
  put({ dayId: day1, trackId: hiboux, start: '09:00', end: '11:00', label: 'C' })
  put({ dayId: day1, trackId: loutres, start: '09:00', end: '10:00', label: 'D' })
  put({ dayId: day1, start: '09:00', end: '10:00', label: 'E' }) // a band at the same time
  put({ dayId: day2, trackId: hiboux, start: '08:00', end: '09:00', label: 'F' })
  put({ dayId: day2, trackId: hiboux, start: '08:00', end: '09:00', label: 'G' })
  return { doc, ids }
}

/** The same planning with its lists in another order. */
function permuted(doc: PlanningDoc, random: () => number): PlanningDoc {
  const shuffle = <T>(list: T[]): T[] => {
    const out = [...list]
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
    return out
  }
  return { ...doc, activities: shuffle(doc.activities), annotations: shuffle(doc.annotations) }
}

function orders(doc: PlanningDoc): PlanningDoc[] {
  const random = seeded(7)
  return [{ ...doc, activities: [...doc.activities].reverse(), annotations: [...doc.annotations].reverse() }, ...Array.from({ length: 6 }, () => permuted(doc, random))]
}

test('the board is laid out the same whatever the order of the activities', () => {
  const { doc } = tied()
  const want = JSON.stringify(layoutBoard(doc, { mode: 'edit' }))
  for (const other of orders(doc)) assert.equal(JSON.stringify(layoutBoard(other, { mode: 'edit' })), want)
})

test('a number does not depend on the order of the activities', () => {
  const { doc, ids } = tied()
  const want = ids.map((id) => computeActivityPrefix(doc, id))
  for (const other of orders(doc)) assert.deepEqual(ids.map((id) => computeActivityPrefix(other, id)), want)
  assert.equal(new Set(want.slice(0, 3)).size, 3, 'two activities at the same time still get two numbers')
})

test('a lasso and its head do not depend on the order of the activities', () => {
  const { doc, ids } = tied()
  const layout = layoutBoard(doc, { mode: 'edit' })
  const m = evenMetrics(100, 1)
  const rect = { left: 0, right: 100000, top: 0, bottom: 100000 }
  const point = { x: 50, y: 50 }
  const want = [hitRect(layout, m, rect), nearestBox(layout, m, ids, point)]
  for (const other of orders(doc)) {
    const l = layoutBoard(other, { mode: 'edit' })
    assert.deepEqual([hitRect(l, m, rect), nearestBox(l, m, ids, point)], want)
  }
})

test('the arrow walk and the Ctrl+Enter chain do not depend on the order of the activities', () => {
  const { doc, ids } = tied()
  const walk = (d: PlanningDoc) => {
    const store = createStore(d, 'edit')
    const seen: string[] = []
    store.clickBoard({ activityId: ids[0], column: 0 })
    for (let i = 0; i < 12; i++) { seen.push(store.selection.ids.join()); store.walk('down') }
    // chain from the first activity: where does Ctrl+Enter go, step after step
    store.clickBoard({ activityId: ids[0], column: 0 })
    for (let i = 0; i < 8; i++) {
      assert.equal(store.openEditor(store.selection.ids), true)
      store.editorPress({ kind: 'enter', chain: 1 })
      seen.push(`chain ${store.selection.ids.join()}`)
      store.cancelEditor()
    }
    return seen
  }
  const want = walk(doc)
  for (const other of orders(doc)) assert.deepEqual(walk(other), want)
})

test('N after several selected activities that end together does not depend on their order', () => {
  const { doc, ids } = tied()
  const created = (d: PlanningDoc) => {
    const store = createStore(d, 'edit')
    store.clickBoard({ activityId: ids[0], column: 0 })
    store.clickBoard({ activityId: ids[3], column: 1, add: true })
    store.createAfterSelection()
    const made = store.doc.activities.filter((a) => !ids.includes(a.id))
    return made.map((a) => [a.dayId, a.trackId, a.start, a.end])
  }
  const want = created(doc)
  for (const other of orders(doc)) assert.deepEqual(created(other), want)
})
