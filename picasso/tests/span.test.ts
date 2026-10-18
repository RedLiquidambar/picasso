// The whole-day extend: an activity's side edge pulled outward makes it a
// common activity across its Day, pulled inward puts it back on one Track
// (spec: .scratch/picasso-create-resize-select/, ticket 04).
//
// Driven through the store as the DOM adapter drives it, and asserted on the
// document, the selection and the undo stack. The last tests are the ones
// that matter most: the pointer and `E` must produce the same document, and
// a demote must leave the cursor where the next one will start from.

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

/**
 * Two Days of three Tracks; the second hides its middle one. A workshop on a
 * Track and a meal across the Day, on each.
 */
function fixture() {
  let doc = camp(2, ['Castors', 'Hiboux', 'Salamandres'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [castors, hiboux, salamandres] = doc.tracks.map((t) => t.id)
  doc = hideTrack(doc, day2, hiboux)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('atelier', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Atelier vannerie' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('jeu', { dayId: day2, trackId: salamandres, start: '14:00', end: '15:00', label: 'Grand jeu' })
  put('gouter', { dayId: day2, start: '16:00', end: '16:30', label: 'Goûter' })
  return { doc, id, days: { day1, day2 }, tracks: { castors, hiboux, salamandres } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

const activityOf = (doc: PlanningDoc, id: string) => {
  const activity = doc.activities.find((a) => a.id === id)
  assert.ok(activity, `no activity ${id}`)
  return activity
}

/** A store with `id` selected by a click on `column` and its `side` edge in
 *  hand at x = `at`, the way a press on that handle leaves it. */
function grabbing(doc: PlanningDoc, id: string, column: number, side: 'left' | 'right', at = 0): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column })
  assert.equal(store.beginGesture({ kind: 'span', id, side }, METRICS, { x: at, y: 0 }), true)
  return store
}

function shown(store: EditorStore) {
  const preview = store.preview
  assert.ok(preview?.kind === 'span', 'no whole-day extend is in flight')
  const [only] = preview.landings
  assert.ok(only)
  return only
}

/** Drag to x = `to` in three points and let go. */
function dragTo(store: EditorStore, from: number, to: number): void {
  store.pointerAt({ x: from + (to - from) / 3, y: 0 }, NO_MODS)
  store.pointerAt({ x: from + ((to - from) * 2) / 3, y: 0 }, NO_MODS)
  store.pointerAt({ x: to, y: 0 }, NO_MODS)
  store.commitGesture()
}

test('either side edge pulled outward makes an activity common across its Day', () => {
  for (const [side, dx] of [['right', 40], ['left', -40]] as const) {
    const { doc, id, days, tracks } = fixture()
    const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.hiboux), side, 150)
    dragTo(store, 150, 150 + dx)
    const after = activityOf(store.doc, id.atelier)
    assert.equal(after.trackId, undefined, `${side}: still on a Track`)
    assert.equal(after.dayId, days.day1)
    assert.deepEqual([after.start, after.end], ['09:00', '10:30'], 'the hours are not the gesture’s business')
    assert.deepEqual(store.selection.ids, [id.atelier])
  }
})

test('the flip is binary at 0.3 of a column of travel, and below it the outline is the activity unchanged', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.hiboux)
  const store = grabbing(doc, id.atelier, column, 'right', 150)
  store.pointerAt({ x: 150 + 29, y: 0 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, true)
  assert.equal(shown(store).landing.trackId, tracks.hiboux, 'decided at 0.29')
  assert.equal(shown(store).outline.span, 1)
  store.pointerAt({ x: 150 + 30, y: 0 }, NO_MODS)
  assert.equal(shown(store).landing.trackId, null, 'not decided at 0.3')
  assert.equal(shown(store).outline.span, 3, 'the outline is the whole Day')
  // and there is nothing in between: much further is the same answer
  store.pointerAt({ x: 150 + 900, y: 0 }, NO_MODS)
  assert.equal(shown(store).outline.span, 3)
  // a hand that comes back lets go of the flip
  store.pointerAt({ x: 150 + 10, y: 0 }, NO_MODS)
  assert.equal(shown(store).landing.trackId, tracks.hiboux)
})

test('a pull the wrong way for the activity decides nothing', () => {
  const { doc, id, days, tracks } = fixture()
  // inward on a Track activity
  const track = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.hiboux), 'right', 150)
  dragTo(track, 150, 20)
  assert.equal(track.doc, doc)
  // outward on a common one
  const band = grabbing(doc, id.repas, columnOf(doc, days.day1, tracks.castors), 'right', 250)
  dragTo(band, 250, 400)
  assert.equal(band.doc, doc)
  assert.equal(band.canUndo, false)
})

test('a common activity pulled inward lands on the Track under the pointer, live', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.repas, columnOf(doc, days.day1, tracks.castors), 'right', 290)
  // the right edge of a three-column Day sits at 300; pull it in over the
  // middle column, then over the first
  store.pointerAt({ x: 150, y: 0 }, NO_MODS)
  assert.equal(shown(store).landing.trackId, tracks.hiboux)
  assert.equal(shown(store).outline.column, 1)
  assert.equal(shown(store).outline.span, 1)
  store.pointerAt({ x: 40, y: 0 }, NO_MODS)
  assert.equal(shown(store).landing.trackId, tracks.castors, 'it follows the pointer')
  store.commitGesture()
  assert.equal(activityOf(store.doc, id.repas).trackId, tracks.castors)
  assert.equal(store.selection.cursor?.trackId, tracks.castors, 'the cursor is left on the Track it landed on')
})

test('released outside the Day’s columns it lands on that Day’s nearest Track', () => {
  const { doc, id, days, tracks } = fixture()
  // the left edge pulled inward and far past the Day's far end
  const right = grabbing(doc, id.repas, columnOf(doc, days.day1, tracks.castors), 'left', 10)
  dragTo(right, 10, 1500)
  assert.equal(activityOf(right.doc, id.repas).trackId, tracks.salamandres)
  assert.equal(activityOf(right.doc, id.repas).dayId, days.day1, 'the Day is the activity’s own')
  // and before the board's first column
  const left = grabbing(doc, id.repas, columnOf(doc, days.day1, tracks.castors), 'right', 290)
  dragTo(left, 290, -900)
  assert.equal(activityOf(left.doc, id.repas).trackId, tracks.castors)
})

test('hidden Tracks are never a demote target, and a promoted activity is as wide as its Day', () => {
  const { doc, id, days, tracks } = fixture()
  // day 2 shows Castors (column 3) and Salamandres (column 4) only
  const layout = layoutBoard(doc, SHOW)
  assert.equal(layout.columns.filter((c) => c.dayId === days.day2).length, 2)
  const store = grabbing(doc, id.jeu, columnOf(doc, days.day2, tracks.salamandres), 'left', 460)
  dragTo(store, 460, 400)
  const promoted = layoutBoard(store.doc, SHOW).boxes.find((b) => b.activityId === id.jeu)
  assert.equal(promoted?.span, 2, 'narrower on a Day that hides a Track')
  // demote by the pointer over where the hidden Track would be: only the two
  // visible columns can answer
  const back = grabbing(store.doc, id.jeu, columnOf(store.doc, days.day2, tracks.castors), 'right', 490)
  dragTo(back, 490, 310)
  assert.equal(activityOf(back.doc, id.jeu).trackId, tracks.castors)
  assert.notEqual(activityOf(back.doc, id.jeu).trackId, tracks.hiboux)
})

test('E+→ promotes; E+← demotes onto the cursor’s Track and puts it back where the click was', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(store.spanSelection('right'), true)
  assert.equal(activityOf(store.doc, id.atelier).trackId, undefined)
  assert.equal(store.spanSelection('left'), true)
  assert.equal(activityOf(store.doc, id.atelier).trackId, tracks.hiboux, 'back on the Track the click was under')
  assert.equal(store.doc.activities.length, doc.activities.length)
})

test('E+← falls back to the Day’s first visible Track when the cursor’s is hidden there', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  // the cursor sits on Hiboux, which Day 2 hides
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.hiboux) })
  store.clickBoard({ activityId: id.gouter, column: null })
  assert.equal(store.spanSelection('left'), true)
  assert.equal(activityOf(store.doc, id.gouter).trackId, tracks.castors)
  assert.equal(store.selection.cursor?.trackId, tracks.castors)
})

test('a flip that changes nothing is no undo entry, and one that does is exactly one', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.repas, column: columnOf(doc, days.day1, tracks.castors) })
  assert.equal(store.spanSelection('right'), true, 'the key is taken either way')
  assert.equal(store.canUndo, false, 'promoting a common activity')
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(store.spanSelection('left'), true)
  assert.equal(store.canUndo, false, 'demoting one already on a Track')
  store.spanSelection('right')
  assert.equal(store.undo(), true)
  assert.equal(store.doc, doc, 'one undo takes the whole flip back')
  assert.equal(store.canUndo, false)
})

test('E does nothing sideways while several activities are selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.hiboux) })
  store.clickBoard({ activityId: id.repas, column: columnOf(doc, days.day1, tracks.castors), add: true })
  assert.equal(store.selection.ids.length, 2)
  assert.equal(store.spanSelection('right'), false)
  assert.equal(store.doc, doc)
})

test('the pointer and E produce the same document, in both directions', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.hiboux)
  const byHand = grabbing(doc, id.atelier, column, 'right', 150)
  dragTo(byHand, 150, 200)
  const byKey = createStore(doc, 'edit')
  byKey.clickBoard({ activityId: id.atelier, column })
  byKey.spanSelection('right')
  assert.deepEqual(byHand.doc.activities, byKey.doc.activities, 'promote')

  const handBack = grabbing(byHand.doc, id.atelier, column, 'right', 290)
  dragTo(handBack, 290, 150)
  assert.deepEqual(handBack.doc.activities, byKey.doc.activities.map((a) => a.id === id.atelier ? { ...a, trackId: tracks.hiboux } : a), 'demote')
  byKey.spanSelection('left')
  assert.deepEqual(handBack.doc.activities, byKey.doc.activities, 'demote')
})

test('Escape and a lost pointer abandon a flip, and show mode never starts one', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.hiboux), 'right', 150)
  store.pointerAt({ x: 250, y: 0 }, NO_MODS)
  store.cancelGesture()
  assert.equal(store.doc, doc)
  assert.equal(store.preview, null)
  const reading = createStore(doc, 'show')
  assert.equal(reading.beginGesture({ kind: 'span', id: id.atelier, side: 'right' }, METRICS, { x: 0, y: 0 }), false)
})
