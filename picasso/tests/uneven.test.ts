// Black-box tests for the gestures on a board whose columns are not all the
// same width (spec: .scratch/picasso-grid-shape/, ticket 05): a move lands in
// the column its subject's centre is over, a block keeps its shape, and the
// whole-day flip reads pixels.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import type { BoardMetrics } from '../src/board/layout.ts'
import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const NO_COPY = { copy: false }

/** Three columns of 50, 150 and 50 — one Day of a narrow Track, a wide one
 *  and a narrow one — and the same again for a second Day. */
const edges = (days: number): number[] => {
  const out = [0]
  for (let d = 0; d < days; d++) for (const w of [50, 150, 50]) out.push(out[out.length - 1] + w)
  return out
}
const metrics = (days: number): BoardMetrics => ({ originX: 0, originY: 0, columnEdges: edges(days), pxPerMinute: 1.2 })

function fixture(days = 1) {
  let doc = camp(days, ['A', 'B', 'C'])
  const [d1, d2] = doc.days.map((d) => d.id)
  const [a, b, c] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('narrow', { dayId: d1, trackId: a, start: '09:00', end: '10:00', label: 'Étroit' })
  put('wide', { dayId: d1, trackId: b, start: '11:00', end: '12:00', label: 'Large' })
  put('last', { dayId: d1, trackId: c, start: '13:00', end: '14:00', label: 'Dernier' })
  put('band', { dayId: d1, start: '15:00', end: '16:00', label: 'Repas' })
  return { doc, id, days: [d1, d2], tracks: [a, b, c] }
}

const activityOf = (doc: PlanningDoc, id: string) => doc.activities.find((a) => a.id === id)!

/** Press on `pressed` among `selected`, and carry the hand `dx` across. */
function drag(doc: PlanningDoc, pressed: string, dx: number, selected: string[] = [pressed], days = 1): EditorStore {
  const store = createStore(doc, 'edit')
  const layout = layoutBoard(doc, SHOW)
  selected.forEach((id, i) => {
    store.clickBoard({ activityId: id, column: layout.boxes.find((b) => b.activityId === id)!.column, add: i > 0 })
  })
  const ids = [pressed, ...selected.filter((id) => id !== pressed)]
  assert.equal(store.beginGesture({ kind: 'move', ids }, metrics(days), { x: 0, y: 0 }), true)
  store.pointerAt({ x: dx / 2, y: 0 }, NO_COPY)
  store.pointerAt({ x: dx, y: 0 }, NO_COPY)
  store.commitGesture()
  return store
}

test('a box leaves a narrow column when its centre passes the edge, and not before', () => {
  const { doc, id, tracks } = fixture()
  // centre at 25; the edge of the wide column is 25px away
  assert.equal(activityOf(drag(doc, id.narrow, 24).doc, id.narrow).trackId, tracks[0])
  assert.equal(activityOf(drag(doc, id.narrow, 26).doc, id.narrow).trackId, tracks[1])
  // across the whole wide one: the next edge is at 200, 175px of travel
  assert.equal(activityOf(drag(doc, id.narrow, 174).doc, id.narrow).trackId, tracks[1])
  assert.equal(activityOf(drag(doc, id.narrow, 176).doc, id.narrow).trackId, tracks[2])
})

test('and back the other way, out of the wide column', () => {
  const { doc, id, tracks } = fixture()
  // centre at 125: the narrow column ends at 50, 75px to the left
  assert.equal(activityOf(drag(doc, id.wide, -74).doc, id.wide).trackId, tracks[1])
  assert.equal(activityOf(drag(doc, id.wide, -76).doc, id.wide).trackId, tracks[0])
  assert.equal(activityOf(drag(doc, id.wide, 76).doc, id.wide).trackId, tracks[2])
})

test('a block is aimed by its subject, keeps its shape, and clamps as a whole', () => {
  const { doc, id, tracks } = fixture()
  // the narrow one is pressed: it goes to the wide column, and the one that was
  // there goes one further, whatever its own centre would say
  const moved = drag(doc, id.narrow, 26, [id.narrow, id.wide]).doc
  assert.deepEqual([activityOf(moved, id.narrow).trackId, activityOf(moved, id.wide).trackId], [tracks[1], tracks[2]])
  // a block already at the board's edge stays put, whole
  const wall = drag(doc, id.wide, 76 + 400, [id.wide, id.last]).doc
  assert.deepEqual([activityOf(wall, id.wide).trackId, activityOf(wall, id.last).trackId], [tracks[1], tracks[2]])
})

test('a band and a timeline box agree about which Day the same hand lands on', () => {
  const { doc, id, days, tracks } = fixture(2)
  const box = drag(doc, id.wide, 130, [id.wide], 2).doc
  const band = drag(doc, id.band, 130, [id.band], 2).doc
  assert.equal(activityOf(box, id.wide).dayId, days[1])
  assert.equal(activityOf(band, id.band).dayId, days[1])
  assert.equal(activityOf(box, id.wide).trackId, tracks[0])
  // and a short pull leaves both where they were
  assert.equal(activityOf(drag(doc, id.wide, 40, [id.wide], 2).doc, id.wide).dayId, days[0])
  assert.equal(activityOf(drag(doc, id.band, 40, [id.band], 2).doc, id.band).dayId, days[0])
})

test('the whole-day flip is the same travel on a narrow Track and on a wide one', () => {
  const { doc, id } = fixture()
  for (const pressed of [id.narrow, id.wide]) {
    for (const [dx, whole] of [[33, false], [34, true]] as const) {
      const store = createStore(doc, 'edit')
      assert.equal(store.beginGesture({ kind: 'span', id: pressed, side: 'right' }, metrics(1), { x: 100, y: 0 }), true)
      store.pointerAt({ x: 100 + dx, y: 0 }, NO_COPY)
      store.commitGesture()
      assert.equal(activityOf(store.doc, pressed).trackId === undefined, whole, `${dx}px`)
    }
  }
})

test('a create reaches across a Day of unequal columns by their centres', () => {
  const { doc, tracks, days } = fixture()
  const layout = layoutBoard(doc, SHOW)
  const spot = { column: 0, dayId: days[0], trackId: tracks[0], minutes: 17 * 60 }
  const reach = (toX: number) => {
    const store = createStore(doc, 'edit')
    store.beginGesture({ kind: 'create', spot }, metrics(1), { x: 25, y: 0 })
    store.pointerAt({ x: toX, y: 40 }, NO_COPY)
    return store.preview?.kind === 'create' ? store.preview.landing.trackId : 'none'
  }
  assert.equal(layout.columns.length, 3)
  // the last column's centre is at 225
  assert.equal(reach(224), tracks[0])
  assert.equal(reach(226), null)
})
