// The lasso: a rectangle swept across the board takes everything it touches
// (spec: .scratch/picasso-create-resize-select/, ticket 07).
//
// Driven through the store the way the adapter drives it — a grab, a few
// points, a release — and asserted on what is selected, on where the keyboard
// is, and on the undo stack. The rectangle-to-ids step (`hitRect`) is reached
// through the gesture and not called directly: the gesture is the only way it
// is ever asked, and it is what the leader sees.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 100, pxPerMinute: 1.2 }
const NO_MODS = { copy: false }

/** Pixels down for a time of day, on the default grid that starts at 07:00. */
const y = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h * 60 + m - 7 * 60) * METRICS.pxPerMinute
}

/**
 * Two Days of three Tracks (columns 0-2 and 3-5), and one of everything a
 * rectangle can find: a workshop, a game beside it, a long evening beside
 * that, a meal across the whole of Day 1, and an activity on Day 2. Day 2
 * hides its middle Track, behind which another activity sits unseen.
 */
function fixture() {
  let doc = camp(2, ['Castors', 'Hiboux', 'Salamandres'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [castors, hiboux, salamandres] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('atelier', { dayId: day1, trackId: castors, start: '09:00', end: '10:30', label: 'Atelier vannerie' })
  put('jeu', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Jeu de piste' })
  put('longue', { dayId: day1, trackId: salamandres, start: '08:00', end: '20:00', label: 'Grand chantier' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('soir', { dayId: day2, trackId: castors, start: '20:00', end: '21:00', label: 'Veillée' })
  put('cache', { dayId: day2, trackId: hiboux, start: '10:00', end: '11:00', label: 'Sur une piste cachée' })
  doc = hideTrack(doc, day2, hiboux)
  return { doc, id, days: { day1, day2 }, tracks: { castors, hiboux, salamandres } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

const sorted = (store: EditorStore): string[] => [...store.selection.ids].sort()

/** Sweep from `a` to `b` in three points, and let go. */
function sweep(store: EditorStore, a: { x: number; y: number }, b: { x: number; y: number }): void {
  assert.equal(store.beginGesture({ kind: 'lasso' }, METRICS, a), true, 'the lasso did not start')
  store.pointerAt({ x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 }, NO_MODS)
  store.pointerAt({ x: a.x + ((b.x - a.x) * 2) / 3, y: a.y + ((b.y - a.y) * 2) / 3 }, NO_MODS)
  store.pointerAt(b, NO_MODS)
  store.commitGesture()
}

test('a lasso takes what it touches, and a box it only clips at one corner is in', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  // the corner of the workshop (x 0-100, 09:00-10:30) and nothing else
  sweep(store, { x: 95, y: y('10:20') }, { x: 105, y: y('10:40') })
  assert.deepEqual(sorted(store), [id.atelier])
  // and a rectangle that encloses nothing whole still takes the long one
  const long = createStore(doc, 'edit')
  sweep(long, { x: 250, y: y('12:00') }, { x: 280, y: y('12:30') })
  assert.ok(long.selection.ids.includes(id.longue))
})

test('a lasso takes the common activities it crosses', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  // across the meal's hour, in the first column only
  sweep(store, { x: 10, y: y('12:10') }, { x: 40, y: y('12:50') })
  assert.deepEqual(sorted(store), [id.repas])
})

test('a lasso is additive: what was selected stays selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.soir, column: columnOf(doc, days.day2, tracks.castors) })
  sweep(store, { x: 10, y: y('09:10') }, { x: 150, y: y('09:50') })
  assert.deepEqual(sorted(store), [id.atelier, id.jeu, id.soir].sort())
  // and one already selected that the rectangle touches is not duplicated
  sweep(store, { x: 10, y: y('09:10') }, { x: 60, y: y('09:50') })
  assert.equal(store.selection.ids.length, 3)
})

test('the head is the activity nearest the release point, and the cursor the column released in', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  // from the workshop across to the game, let go over the game's column
  sweep(store, { x: 20, y: y('09:30') }, { x: 150, y: y('09:40') })
  assert.deepEqual(sorted(store), [id.atelier, id.jeu].sort())
  assert.equal(store.selection.headId, id.jeu)
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.hiboux })
  // and the other way: the head follows where the hand ENDED, not where it began
  const back = createStore(doc, 'edit')
  sweep(back, { x: 150, y: y('09:40') }, { x: 20, y: y('09:30') })
  assert.equal(back.selection.headId, id.atelier)
  assert.deepEqual(back.selection.cursor, { dayId: days.day1, trackId: tracks.castors })
})

test('a bare arrow after a lasso collapses to the head', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  sweep(store, { x: 20, y: y('09:30') }, { x: 150, y: y('09:40') })
  store.walk('down')
  assert.equal(store.selection.ids.length, 1)
  assert.ok(store.selection.ids[0] !== id.atelier, 'it collapsed to the head, then walked from there')
})

test('a lasso pushes no undo entry and leaves the planning alone', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  sweep(store, { x: 10, y: y('09:10') }, { x: 150, y: y('09:50') })
  assert.equal(store.selection.ids.length, 2)
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
})

test('a lasso that touches nothing leaves the selection exactly as it was', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.castors) })
  const before = store.selection
  // empty grid on Day 2, below its evening and across its middle column
  sweep(store, { x: 410, y: y('13:00') }, { x: 450, y: y('14:00') })
  assert.equal(store.selection, before)
})

test('a drag under eight pixels is a click and selects nothing', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.beginGesture({ kind: 'lasso' }, METRICS, { x: 20, y: y('09:30') }), true)
  store.pointerAt({ x: 24, y: y('09:30') + 4 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, false)
  assert.deepEqual(store.preview?.kind === 'lasso' ? store.preview.ids : null, [])
  store.commitGesture()
  assert.deepEqual(store.selection.ids, [])
})

test('what the lasso would take is on the preview before the release, for the board to ring', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  store.beginGesture({ kind: 'lasso' }, METRICS, { x: 10, y: y('09:10') })
  store.pointerAt({ x: 150, y: y('09:50') }, NO_MODS)
  const shown = store.preview
  assert.ok(shown?.kind === 'lasso')
  assert.deepEqual([...shown.ids].sort(), [id.atelier, id.jeu].sort())
  assert.deepEqual(shown.rect, { left: 10, top: y('09:10'), right: 150, bottom: y('09:50') })
  // nothing is selected until the hand lets go
  assert.deepEqual(store.selection.ids, [])
})

test('the same point twice describes the same lasso, so a scrolling board can re-run it', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.beginGesture({ kind: 'lasso' }, METRICS, { x: 10, y: y('09:10') })
  store.pointerAt({ x: 150, y: y('09:50') }, NO_MODS)
  const once = store.preview
  store.pointerAt({ x: 150, y: y('09:50') }, NO_MODS)
  assert.deepEqual(store.preview, once)
})

test('the rectangle keeps growing as the board scrolls under a still hand', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  store.beginGesture({ kind: 'lasso' }, METRICS, { x: 10, y: y('09:10') })
  store.pointerAt({ x: 150, y: y('09:50') }, NO_MODS)
  // the adapter hands the same pointer back after a scroll, and the point is
  // in content space, so the same hand is now further down and across
  store.pointerAt({ x: 450, y: y('21:00') }, NO_MODS)
  const shown = store.preview
  assert.ok(shown?.kind === 'lasso')
  assert.ok(shown.ids.includes(id.soir), 'it reached Day 2')
  assert.ok(shown.ids.includes(id.repas), 'and crossed the meal on the way')
})

test('an activity on a Track its Day hides cannot be lassoed', () => {
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  sweep(store, { x: 310, y: 0 }, { x: 590, y: y('23:00') })
  assert.ok(store.selection.ids.includes(id.soir))
  assert.ok(!store.selection.ids.includes(id.cache))
})

test('Escape abandons a lasso and the selection is as it was', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.soir, column: columnOf(doc, days.day2, tracks.castors) })
  const before = store.selection
  store.beginGesture({ kind: 'lasso' }, METRICS, { x: 10, y: y('09:10') })
  store.pointerAt({ x: 150, y: y('09:50') }, NO_MODS)
  store.cancelGesture()
  assert.equal(store.selection, before)
  assert.equal(store.preview, null)
})

test('show mode never starts a lasso', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'show')
  assert.equal(store.beginGesture({ kind: 'lasso' }, METRICS, { x: 0, y: 0 }), false)
})
