// Black-box tests for the sizes a planning carries (spec:
// .scratch/picasso-grid-shape/, ticket 03): a Track's width, the time axis's
// width and the row height — optional, never stamped, reported when absurd.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import {
  addTrack, createPlanning, resolveView, setAxisWidth, setRowHeight, setTrackWidth, validatePlanning,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const problemsOf = (doc: unknown) => validatePlanning(doc).problems.map((p) => p.path)

test('a new planning carries none of the three sizes, and a new Track gets the default', () => {
  let doc = createPlanning('Camp', { dayCount: 2 })
  assert.equal(doc.view, undefined)
  assert.equal(doc.tracks[0].width, undefined)
  doc = setTrackWidth(doc, doc.tracks[0].id, 30)
  doc = addTrack(doc, { label: 'B' })
  assert.equal(doc.tracks[1].width, undefined)
  assert.deepEqual([resolveView(doc).axisWidth, resolveView(doc).rowHeight], [null, null])
})

test('the setters set, clear back to nothing, and leave the input alone', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const id = doc.tracks[0].id
  const shaped = setRowHeight(setAxisWidth(setTrackWidth(doc, id, 20), 9), 1.5)
  assert.deepEqual([shaped.tracks[0].width, shaped.view?.axisWidth, shaped.view?.rowHeight], [20, 9, 1.5])
  assert.equal(doc.tracks[0].width, undefined)
  const cleared = setRowHeight(setAxisWidth(setTrackWidth(shaped, id, null), null), null)
  assert.deepEqual(cleared, doc)
  assert.ok(!('width' in cleared.tracks[0]))
})

test('the setters refuse a size no column can have', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  for (const bad of [0, -3, 1e6, NaN]) {
    assert.throws(() => setTrackWidth(doc, doc.tracks[0].id, bad))
    assert.throws(() => setAxisWidth(doc, bad))
    assert.throws(() => setRowHeight(doc, bad))
  }
})

test('validation accepts absent sizes and reports a bad one at its own path', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  assert.deepEqual(problemsOf(doc), [])
  for (const bad of [0, -1, 5000, 'wide', NaN]) {
    const broken = JSON.parse(JSON.stringify({
      ...doc, tracks: [{ ...doc.tracks[0], width: bad }], view: { axisWidth: bad, rowHeight: bad },
    }))
    const paths = problemsOf(broken)
    for (const path of ['tracks[0].width', 'view.axisWidth', 'view.rowHeight']) {
      // NaN has no JSON spelling: it round-trips as null, which is absent
      if (Number.isNaN(bad)) assert.ok(!paths.includes(path))
      else assert.ok(paths.includes(path), `${path} for ${JSON.stringify(bad)}`)
    }
  }
})

test('the layout carries the sizes, and an absurd one is not drawn', () => {
  let doc = camp(2, ['A', 'B'])
  doc = setTrackWidth(doc, doc.tracks[1].id, 25)
  doc = setAxisWidth(setRowHeight(doc, 1.8), 9)
  const layout = layoutBoard(doc, SHOW)
  assert.deepEqual(layout.columns.map((c) => c.width), [null, 25, null, 25])
  assert.deepEqual([layout.axisWidth, layout.rowHeight], [9, 1.8])
  const hand = { ...doc, tracks: doc.tracks.map((t) => ({ ...t, width: 0 })), view: { rowHeight: -2 } } as PlanningDoc
  const drawn = layoutBoard(hand, SHOW)
  assert.deepEqual(drawn.columns.map((c) => c.width), [null, null, null, null])
  assert.equal(drawn.rowHeight, null)
})

test('the sizes move no box: only what is new differs from a planning that sets none', () => {
  let plain = camp(2, ['A', 'B'])
  let id: string
  ;[plain, id] = place(plain, { dayId: plain.days[1].id, trackId: plain.tracks[1].id, start: '09:00', end: '10:00', label: 'Jeu' })
  const shaped = setAxisWidth(setRowHeight(setTrackWidth(plain, plain.tracks[1].id, 30), 2), 12)
  const a = layoutBoard(plain, SHOW)
  const b = layoutBoard(shaped, SHOW)
  assert.deepEqual(b.boxes, a.boxes)
  assert.ok(b.boxes.some((box) => box.activityId === id))
  const strip = (l: typeof a) => ({ ...l, columns: l.columns.map(({ width: _w, ...rest }) => rest), axisWidth: 0, rowHeight: 0 })
  assert.deepEqual(strip(b), strip(a))
})
