// Deleting, and the cursor that survives it
// (spec: .scratch/picasso-create-resize-select/, ticket 02).
//
// Driven at the store, the way the shell drives it — a click, then the key —
// and asserted on the DOCUMENT that comes out, on what is selected
// afterwards, on the dirty position and on what undo puts back. Which key
// press means "delete" is the shell's half and a browser's to confirm; what
// is here is everything that has to be true whatever the markup, and in
// particular that pressing Delete twice prunes a column upward without ever
// asking for the mouse again (notes 99).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

/** A screen's measurements, as `tests/drag.test.ts` uses them: 7rem columns
 *  at a 16px root, and the board's 1.2 pixels per minute. */
const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }
/** One 15-minute step of the default grid, in pixels. */
const STEP_PX = 15 * METRICS.pxPerMinute
const NO_MODS = { copy: false }

/**
 * Two Days of three timelines. The first Day's Hiboux column is a full one —
 * five things on the Track and the Day's meal across it — because what a
 * delete has to get right is which of them is left selected afterwards.
 *
 * The Hiboux column of Day 1, top to bottom: montage (09:00), atelier
 * (10:45), repas (12:00, common to the whole Day), jeu (14:00), veillée
 * (20:00), rangement (21:45). The Loutres column of the same Day reads bois
 * (10:00) then that same repas.
 *
 * Columns: 0-2 Day 1 (Hiboux, Loutres, Castors), 3-5 Day 2.
 */
function fixture() {
  let doc = camp(2, ['Hiboux', 'Loutres', 'Castors'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres, castors] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('montage', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage du camp' })
  put('atelier', { dayId: day1, trackId: hiboux, start: '10:45', end: '11:45', label: 'Atelier matelotage' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('jeu', { dayId: day1, trackId: hiboux, start: '14:00', end: '15:30', label: 'Grand jeu des cimes' })
  put('veillee', { dayId: day1, trackId: hiboux, start: '20:00', end: '21:30', label: 'Veillée des étoiles' })
  put('rangement', { dayId: day1, trackId: hiboux, start: '21:45', end: '22:45', label: 'Rangement du matériel' })
  put('bois', { dayId: day1, trackId: loutres, start: '10:00', end: '11:00', label: 'Corvée de bois' })
  put('marche', { dayId: day2, trackId: castors, start: '09:30', end: '11:30', label: 'Marche au col' })
  return { doc, id, days: { day1, day2 }, tracks: { hiboux, loutres, castors } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** Which activities the planning still has, by label — what a leader would
 *  see left on the board. */
const labels = (doc: PlanningDoc): string[] => doc.activities.map((a) => a.label)

const has = (doc: PlanningDoc, id: string): boolean => doc.activities.some((a) => a.id === id)

/** A store in edit mode with `id` selected, in the column it is drawn in —
 *  the state a press on the board leaves behind. */
function selecting(doc: PlanningDoc, id: string, dayId: string, trackId: string): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column: columnOf(doc, dayId, trackId) })
  return store
}

/**
 * A store with several activities selected, and already clean.
 *
 * Until ctrl-click and the lasso arrive (ticket 08) the only way through the
 * store's own API to put more than one activity in the selection is a group
 * move's drop, which leaves what it moved selected. So the block is dragged
 * one step down and the result taken as saved: what the delete below is then
 * driven against is a leader who has a block selected and no unsaved work,
 * which is what makes the dirty assertions mean something.
 */
function holding(doc: PlanningDoc, ids: string[], dayId: string, trackId: string): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: ids[0], column: columnOf(doc, dayId, trackId) })
  assert.equal(store.beginGesture({ kind: 'move', ids }, METRICS, { x: 0, y: 0 }), true, 'the block was not taken hold of')
  store.pointerAt({ x: 0, y: STEP_PX / 2 }, NO_MODS)
  store.pointerAt({ x: 0, y: STEP_PX }, NO_MODS)
  store.commitGesture()
  assert.deepEqual(store.selection.ids, ids, 'the drop left the block selected')
  store.markSaved(store.doc)
  assert.equal(store.dirty, false, 'the block is selected and the file is up to date')
  return store
}

test('Delete removes the selected activity and leaves the one above it selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.jeu, days.day1, tracks.hiboux)

  assert.equal(store.deleteSelection(), true, 'the editor takes the key')
  assert.equal(has(store.doc, id.jeu), false, 'the cancelled activity left the board')
  assert.equal(store.doc.activities.length, doc.activities.length - 1, 'and took nothing with it')
  // the previous one in the column, which here is the Day's meal: the band
  // is on this column's path like anything else (notes 44)
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.hiboux }, 'the keyboard stayed put')
  assert.equal(store.selection.headId, id.repas, 'and the next arrow walks from what is now ringed')
  assert.equal(store.dirty, true)
  assert.deepEqual(validatePlanning(store.doc), { ok: true, problems: [] })
})

test('Delete pressed again and again prunes the column upward, never asking for the mouse', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.rangement, days.day1, tracks.hiboux)

  const walked: string[] = []
  for (let i = 0; i < 6; i += 1) {
    assert.equal(store.deleteSelection(), true, `press ${i + 1} was not taken`)
    walked.push(store.selection.ids[0] ?? 'nothing')
  }
  assert.deepEqual(walked, [id.veillee, id.jeu, id.repas, id.atelier, id.montage, 'nothing'],
    'each press stepped one place up the column')
  assert.deepEqual(labels(store.doc), ['Corvée de bois', 'Marche au col'], 'the column is empty, the rest untouched')
  // Hiboux is the FIRST column of the planning, so there is no previous one
  // to fall back to and the cursor goes with the last activity (notes 99,
  // amended 2026-10-18). What is left of the camp is to the RIGHT of the
  // hand, and the rule deliberately does not go looking that way: a delete
  // walks a Track leftward the way it walks it upward.
  assert.equal(store.selection.cursor, null, 'a cursor with nothing to its left points nowhere')
  assert.equal(store.selection.headId, null, 'with nothing ringed, nothing is the head either')
  assert.equal(store.deleteSelection(), false, 'an empty selection is not a key the editor takes')
})

test('with nothing above it, the activity below is selected instead', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.montage, days.day1, tracks.hiboux)

  assert.equal(store.deleteSelection(), true)
  assert.deepEqual(store.selection.ids, [id.atelier], 'deleting the first of a column still leaves somewhere to be')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.hiboux })
})

test('a common activity deletes like any other, and its neighbour is read in the column the reader was in', () => {
  const { doc, id, days, tracks } = fixture()
  // the meal reached from the Loutres column, where what sits above it is
  // the Loutres' own chore and not the Hiboux' workshop
  const store = selecting(doc, id.repas, days.day1, tracks.loutres)

  assert.equal(store.deleteSelection(), true)
  assert.equal(has(store.doc, id.repas), false, 'the band left every column of its Day at once')
  assert.deepEqual(store.selection.ids, [id.bois])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.loutres })
})

test('several selected activities leave together, as one undo entry', () => {
  const { doc, id, days, tracks } = fixture()
  const block = [id.jeu, id.veillee, id.rangement]
  const store = holding(doc, block, days.day1, tracks.hiboux)
  const moved = store.doc

  assert.equal(store.deleteSelection(), true)
  assert.deepEqual(labels(store.doc).sort(), [
    'Atelier matelotage', 'Corvée de bois', 'Marche au col', 'Montage du camp', 'Repas de midi',
  ], 'a cleared afternoon is one gesture')
  // the neighbour of the block, which is the meal just above it
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.equal(store.dirty, true)

  assert.equal(store.undo(), true)
  assert.deepEqual(store.doc, moved, 'one undo brings the whole block back, not one activity per press')
  assert.deepEqual(store.selection.ids, block, 'and puts the reader back in front of what changed (notes 7)')
  assert.equal(store.dirty, false, 'undone back to what was saved, the planning is honestly clean again')
  assert.equal(store.redo(), true)
  assert.deepEqual(store.selection.ids, [id.repas], 'and redo deletes it again, selection and all')
})

test('undo after a single delete puts the activity and the selection back as they were', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.atelier, days.day1, tracks.hiboux)
  store.deleteSelection()

  assert.equal(store.undo(), true)
  assert.equal(has(store.doc, id.atelier), true, 'the activity is back')
  assert.deepEqual(store.selection.ids, [id.atelier], 'and so is the ring that was on it')
  assert.equal(store.dirty, false, 'a file that was clean at the open is clean again')
  assert.equal(store.canUndo, false, 'and undo does not reach back past the moment the file was opened')
})

test('nothing is deleted in show mode, and nothing with nothing selected', () => {
  const { doc, id, days, tracks } = fixture()
  // a reader who had something selected and then went back to reading: the
  // ring goes, the cursor stays, and the key must do nothing at all
  const reading = selecting(doc, id.jeu, days.day1, tracks.hiboux)
  reading.setMode('show')
  assert.equal(reading.deleteSelection(), false)
  assert.equal(reading.doc, doc, 'show mode changed the planning')

  const editing = createStore(doc, 'edit')
  assert.equal(editing.deleteSelection(), false, 'nothing selected: the key is not ours')
  assert.equal(editing.doc, doc)
})

test('deleting never writes into the document it was given', () => {
  const { doc, id, days, tracks } = fixture()
  const opened = JSON.stringify(doc)
  const store = selecting(doc, id.veillee, days.day1, tracks.hiboux)
  store.deleteSelection()
  store.deleteSelection()

  assert.equal(JSON.stringify(doc), opened, 'the document the store was handed was written into')
  assert.notEqual(store.doc, doc, 'and the one on screen is a different value')
  assert.deepEqual(validatePlanning(store.doc), { ok: true, problems: [] })
})
