// Moving and copying a block (spec: .scratch/picasso-create-resize-select/,
// ticket 08): a drag of one member of a selection takes all of it, Ctrl makes
// copies instead, and `D`+arrow carries the block like the hand does.
//
// Driven through the store the way the adapter drives it. What the adapter
// does ON TOP of this — expanding the pressed activity to its whole selection
// (`blockOf`), refusing to begin a gesture for a Ctrl-press that removed the
// activity, painting a clone per member — is DOM and is tried in a browser;
// what it hands the store is spelled out here, so that the store's half is
// pinned down.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import {
  addCategory, addResponsible, addTeam, setActivityCategory, setActivityResponsible, setActivityTeam,
} from '../src/model.ts'
import type { Activity, PlanningDoc } from '../src/model.ts'
import { SHOW, camp, last, place } from './board-fixtures.ts'

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 100, pxPerMinute: 1.2 }
/** One hour of the default grid, in pixels. */
const HOUR_PX = 60 * METRICS.pxPerMinute
const NO_COPY = { copy: false }
const COPY = { copy: true }

/**
 * Two Days of three Tracks (columns 0-2 and 3-5). On Day 1: an atelier on
 * Castors, a jeu on Hiboux, a veillée on Castors late in the evening, and a
 * meal across the whole Day. The atelier carries a Category, a Responsible
 * and a Team, which a copy must carry too.
 */
function fixture() {
  let doc = camp(2, ['Castors', 'Hiboux', 'Salamandres'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [castors, hiboux, salamandres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'atelier', name: 'Ateliers', color: '#cde', prefix: 'AT' })
  doc = addResponsible(doc, { abbrev: 'MAR', name: 'Marguerite' })
  const responsible = last(doc.responsibles).id
  doc = addTeam(doc, { name: 'Les Lynx' })
  const team = last(doc.teams).id
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('atelier', { dayId: day1, trackId: castors, start: '09:00', end: '10:00', label: 'Atelier vannerie' })
  put('jeu', { dayId: day1, trackId: hiboux, start: '10:00', end: '11:00', label: 'Jeu de piste' })
  put('veillee', { dayId: day1, trackId: castors, start: '21:00', end: '22:30', label: 'Veillée des contes' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  doc = setActivityCategory(doc, [id.atelier], 'atelier')
  doc = setActivityResponsible(doc, [id.atelier], [responsible])
  doc = setActivityTeam(doc, [id.atelier], [team])
  return { doc, id, days: { day1, day2 }, tracks: { castors, hiboux, salamandres } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

const activityOf = (doc: PlanningDoc, id: string): Activity => {
  const activity = doc.activities.find((a) => a.id === id)
  assert.ok(activity, `no activity ${id}`)
  return activity
}

/** A store in edit mode with `ids` selected, the last one the head — the way
 *  a few Ctrl-clicks leave it. */
function selecting(doc: PlanningDoc, ids: string[]): EditorStore {
  const store = createStore(doc, 'edit')
  ids.forEach((id, i) => {
    const column = layoutBoard(doc, SHOW).boxes.find((b) => b.activityId === id)?.column ?? 0
    store.clickBoard({ activityId: id, column, add: i > 0 })
  })
  return store
}

/** What the adapter hands the store for a press on `pressed` in a selection:
 *  the pressed one first, then the rest (`blockOf`). */
function drag(store: EditorStore, pressed: string, dx: number, dy: number, mods = NO_COPY): void {
  const ids = [pressed, ...store.selection.ids.filter((id) => id !== pressed)]
  assert.equal(store.beginGesture({ kind: 'move', ids }, METRICS, { x: 0, y: 0 }), true)
  store.pointerAt({ x: dx / 3, y: dy / 3 }, mods)
  store.pointerAt({ x: (dx * 2) / 3, y: (dy * 2) / 3 }, mods)
  store.pointerAt({ x: dx, y: dy }, mods)
  store.commitGesture()
}

const placed = (doc: PlanningDoc, id: string): [string | null, string, string, string] => {
  const a = activityOf(doc, id)
  return [a.trackId ?? null, a.dayId, a.start, a.end]
}

test('dragging one member of a selection of several moves every member, keeping their shape', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu, id.veillee])
  // an hour later, one column to the right
  drag(store, id.jeu, METRICS.colWidth, -2 * HOUR_PX)
  assert.deepEqual(placed(store.doc, id.atelier), [tracks.hiboux, days.day1, '07:00', '08:00'])
  assert.deepEqual(placed(store.doc, id.jeu), [tracks.salamandres, days.day1, '08:00', '09:00'])
  assert.deepEqual(placed(store.doc, id.veillee), [tracks.hiboux, days.day1, '19:00', '20:30'])
  assert.deepEqual([...store.selection.ids].sort(), [id.atelier, id.jeu, id.veillee].sort(), 'still the selection')
  assert.equal(store.selection.headId, id.veillee, 'with the head it had')
})

test('the whole block stops when any member reaches the end of the grid', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.veillee])
  // three hours down: the veillée (ends 22:30) can only go half an hour
  drag(store, id.atelier, 0, 3 * HOUR_PX)
  assert.deepEqual(placed(store.doc, id.veillee).slice(2), ['21:30', '23:00'], 'it reached the wall')
  assert.deepEqual(placed(store.doc, id.atelier).slice(2), ['09:30', '10:30'], 'and the atelier stopped with it')
})

test('and when any member reaches the grid’s first line', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.veillee])
  drag(store, id.veillee, 0, -5 * HOUR_PX)
  assert.deepEqual(placed(store.doc, id.atelier).slice(2), ['07:00', '08:00'])
  assert.deepEqual(placed(store.doc, id.veillee).slice(2), ['19:00', '20:30'], 'the same two hours, not more')
})

test('the whole block stops at the board’s first and last column', () => {
  const { doc, id, days, tracks } = fixture()
  // Castors is the first column of the board and Hiboux the second
  const left = selecting(doc, [id.atelier, id.jeu])
  drag(left, id.jeu, -3 * METRICS.colWidth, 0)
  assert.equal(left.doc, doc, 'nothing moved: the atelier is already against the wall')
  // the jeu on Salamandres would reach the last column of its Day, not of the board
  const right = selecting(doc, [id.atelier, id.jeu])
  drag(right, id.atelier, 10 * METRICS.colWidth, 0)
  assert.equal(activityOf(right.doc, id.jeu).dayId, days.day2, 'it crossed into the next Day')
  const columns = layoutBoard(right.doc, SHOW).columns
  const at = (i: string) => columns.findIndex((c) => c.trackId === activityOf(right.doc, i).trackId
    && c.dayId === activityOf(right.doc, i).dayId)
  assert.equal(at(id.jeu), columns.length - 1, 'the one furthest right reached the last column')
  assert.equal(at(id.atelier), at(id.jeu) - 1, 'and the other is still exactly one column behind it')
  void tracks
})

test('a press inside a selection keeps it, and a press that never travels collapses it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  const hiboux = columnOf(doc, days.day1, tracks.hiboux)
  // the press: inside the block, so the block stays whole for the drag
  store.clickBoard({ activityId: id.jeu, column: hiboux, keep: true })
  assert.deepEqual([...store.selection.ids].sort(), [id.atelier, id.jeu].sort())
  // let go without having moved: it was a plain click on the jeu after all
  store.beginGesture({ kind: 'move', ids: [id.jeu, id.atelier] }, METRICS, { x: 0, y: 0 })
  store.pointerAt({ x: 2, y: 1 }, NO_COPY)
  store.commitGesture()
  assert.deepEqual(store.selection.ids, [id.jeu])
  assert.equal(store.canUndo, false)
})

test('a press outside the selection collapses to what was pressed', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  store.clickBoard({ activityId: id.veillee, column: columnOf(doc, days.day1, tracks.castors), keep: true })
  assert.deepEqual(store.selection.ids, [id.veillee], 'collapsed to the pressed one')
})

test('a Ctrl-click that never travels still toggles, made on release by the adapter', () => {
  // The adapter HOLDS a Ctrl-press on a box's body until it knows whether the
  // hand will travel (a copy-drag) or not (a toggle), and on release without
  // travel makes exactly this click. The store's half is the toggle itself.
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  const hiboux = columnOf(doc, days.day1, tracks.hiboux)
  store.clickBoard({ activityId: id.jeu, column: hiboux, add: true })
  assert.deepEqual(store.selection.ids, [id.atelier], 'taken out')
  store.clickBoard({ activityId: id.jeu, column: hiboux, add: true })
  assert.deepEqual([...store.selection.ids].sort(), [id.atelier, id.jeu].sort(), 'and back in')
})

test('Ctrl-dragging a SELECTED activity copies the whole selection it is in', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  // the adapter hands over the selection, the pressed one first, and the
  // selection is untouched by the press
  drag(store, id.atelier, 0, 4 * HOUR_PX, COPY)
  const fresh = store.doc.activities.filter((a) => !doc.activities.some((o) => o.id === a.id))
  assert.equal(fresh.length, 2)
  assert.deepEqual([...store.selection.ids].sort(), fresh.map((a) => a.id).sort(), 'the copies are selected')
  assert.ok(doc.activities.every((a) => JSON.stringify(activityOf(store.doc, a.id)) === JSON.stringify(a)))
})

test('Ctrl-dragging an UNSELECTED activity copies just it, and lets go of the earlier selection', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  // the adapter's block for an activity outside the selection is just itself
  assert.equal(store.beginGesture({ kind: 'move', ids: [id.veillee] }, METRICS, { x: 0, y: 0 }), true)
  store.pointerAt({ x: 0, y: -HOUR_PX }, COPY)
  store.commitGesture()
  const fresh = store.doc.activities.filter((a) => !doc.activities.some((o) => o.id === a.id))
  assert.equal(fresh.length, 1)
  assert.deepEqual(store.selection.ids, [fresh[0].id], 'only the copy is selected')
  assert.equal(placed(store.doc, id.veillee)[2], '21:00', 'and the original has not moved')
})

test('Ctrl-drag of one activity makes a copy and leaves the original exactly where it was', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier])
  drag(store, id.atelier, METRICS.colWidth, 2 * HOUR_PX, COPY)
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
  assert.deepEqual(activityOf(store.doc, id.atelier), activityOf(doc, id.atelier), 'the original did not move')
  const [copy] = store.doc.activities.filter((a) => !doc.activities.some((o) => o.id === a.id))
  assert.ok(copy, 'a new activity')
  assert.notEqual(copy.id, id.atelier, 'a fresh id: a new activity, not an alias')
  assert.deepEqual([copy.trackId, copy.dayId, copy.start, copy.end], [tracks.hiboux, days.day1, '11:00', '12:00'])
  const original = activityOf(doc, id.atelier)
  assert.equal(copy.label, original.label)
  assert.equal(copy.categoryId, 'atelier')
  assert.equal(copy.responsibleIds, original.responsibleIds)
  assert.equal(copy.teamIds, original.teamIds)
  assert.deepEqual(store.selection.ids, [copy.id], 'the copy lands selected')
  assert.equal(store.selection.headId, copy.id)
})

test('Ctrl-drag of a block copies the block, as one undo entry that gives back the selection before it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu, id.repas])
  const before = [...store.selection.ids]
  drag(store, id.jeu, 0, 5 * HOUR_PX, COPY)
  const fresh = store.doc.activities.filter((a) => !doc.activities.some((o) => o.id === a.id))
  assert.equal(fresh.length, 3, 'one copy per member')
  assert.equal(new Set([...fresh.map((a) => a.id), ...doc.activities.map((a) => a.id)]).size, doc.activities.length + 3)
  assert.deepEqual(fresh.map((a) => [a.trackId ?? null, a.start]), [
    [tracks.hiboux, '15:00'], [tracks.castors, '14:00'], [null, '17:00'],
  ], 'with the shape of the block, in the order they were in hand')
  assert.ok(doc.activities.every((a) => JSON.stringify(activityOf(store.doc, a.id)) === JSON.stringify(a)), 'no original moved')
  assert.deepEqual([...store.selection.ids].sort(), fresh.map((a) => a.id).sort())
  // the repas was Ctrl-clicked last, so it is the head: its copy is the new one
  assert.equal(store.selection.headId, fresh[2].id, 'the head is the copy of the head')

  assert.equal(store.undo(), true)
  assert.equal(store.canUndo, false, 'one entry, however many were made')
  assert.equal(store.doc, doc)
  assert.deepEqual(store.selection.ids, before, 'and the selection that was live before it')
  void days
})

test('the modifier is read live: the last point decides what the drop does', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier])
  store.beginGesture({ kind: 'move', ids: [id.atelier] }, METRICS, { x: 0, y: 0 })
  store.pointerAt({ x: 0, y: HOUR_PX }, COPY)
  assert.equal(store.preview?.kind === 'move' && store.preview.copy, true)
  store.pointerAt({ x: 0, y: HOUR_PX }, NO_COPY)
  assert.equal(store.preview?.kind === 'move' && store.preview.copy, false, 'changed his mind')
  store.commitGesture()
  assert.equal(store.doc.activities.length, doc.activities.length, 'a move, not a copy')
  assert.equal(placed(store.doc, id.atelier)[2], '10:00')

  const other = selecting(doc, [id.atelier])
  other.beginGesture({ kind: 'move', ids: [id.atelier] }, METRICS, { x: 0, y: 0 })
  other.pointerAt({ x: 0, y: HOUR_PX }, NO_COPY)
  other.pointerAt({ x: 0, y: HOUR_PX }, COPY)
  other.commitGesture()
  assert.equal(other.doc.activities.length, doc.activities.length + 1, 'a copy, not a move')
  assert.equal(placed(other.doc, id.atelier)[2], '09:00')
})

test('Ctrl means nothing during a resize or a whole-day extend', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.castors)
  const resize = createStore(doc, 'edit')
  resize.clickBoard({ activityId: id.atelier, column })
  resize.beginGesture({ kind: 'resize-end', id: id.atelier }, METRICS, { x: 0, y: 0 })
  resize.pointerAt({ x: 0, y: HOUR_PX }, COPY)
  assert.ok(resize.preview && !('copy' in resize.preview), 'an edge has no copy to speak of')
  resize.commitGesture()
  assert.equal(resize.doc.activities.length, doc.activities.length)
  assert.equal(placed(resize.doc, id.atelier)[3], '11:00')

  const extend = createStore(doc, 'edit')
  extend.clickBoard({ activityId: id.atelier, column })
  extend.beginGesture({ kind: 'span', id: id.atelier, side: 'right' }, METRICS, { x: 0, y: 0 })
  extend.pointerAt({ x: 60, y: 0 }, COPY)
  extend.commitGesture()
  assert.equal(extend.doc.activities.length, doc.activities.length, 'promoted, not copied')
  assert.equal(activityOf(extend.doc, id.atelier).trackId, undefined)
})

test('a group drop that changes nothing pushes no entry, and neither does a copy onto itself', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  // past the threshold, but under half a step and half a column
  drag(store, id.atelier, 9, 2)
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
  drag(store, id.atelier, 9, 2, COPY)
  assert.equal(store.doc, doc, 'a copy exactly on its original makes nothing')
  assert.equal(store.canUndo, false)
  assert.deepEqual([...store.selection.ids].sort(), [id.atelier, id.jeu].sort())
})

test('one group move is one undo entry, and undo gives back the selection and the places', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  const before = [...store.selection.ids]
  drag(store, id.atelier, METRICS.colWidth, HOUR_PX)
  assert.notEqual(store.doc, doc)
  assert.equal(store.undo(), true)
  assert.equal(store.canUndo, false, 'one entry for both')
  assert.equal(store.doc, doc)
  assert.deepEqual(store.selection.ids, before)
})

test('a block holding a common activity moves it Day-wise while the rest step columns', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, [id.atelier, id.repas])
  // a whole Day across: three columns for the atelier, one Day for the meal
  drag(store, id.atelier, 3 * METRICS.colWidth, HOUR_PX)
  assert.deepEqual(placed(store.doc, id.atelier), [tracks.castors, days.day2, '10:00', '11:00'])
  assert.deepEqual(placed(store.doc, id.repas), [null, days.day2, '13:00', '14:00'], 'still on no Track')
})

test('D+arrow moves the block, and produces the same document as the equivalent drag', () => {
  const { doc, id } = fixture()
  const byHand = selecting(doc, [id.atelier, id.jeu])
  drag(byHand, id.jeu, METRICS.colWidth, 4 * 15 * METRICS.pxPerMinute)

  const byKey = selecting(doc, [id.atelier, id.jeu])
  assert.equal(byKey.selection.headId, id.jeu)
  assert.equal(byKey.moveSelection('right'), true)
  for (let i = 0; i < 4; i += 1) assert.equal(byKey.moveSelection('down'), true)
  assert.deepEqual(byKey.doc.activities, byHand.doc.activities)
  assert.deepEqual([...byKey.selection.ids].sort(), [id.atelier, id.jeu].sort(), 'the block stays selected')
})

test('D+arrow stops the whole block when any member cannot go further', () => {
  const { doc, id } = fixture()
  const store = selecting(doc, [id.atelier, id.jeu])
  // the atelier is already in the board's first column: nothing may go left
  assert.equal(store.moveSelection('left'), true, 'the key is taken either way')
  assert.equal(store.doc, doc)
  assert.equal(store.canUndo, false)
  // and at the top of the grid
  const top = selecting(doc, [id.atelier, id.jeu])
  for (let i = 0; i < 8; i += 1) top.moveSelection('up')
  assert.deepEqual(placed(top.doc, id.atelier).slice(2), ['07:00', '08:00'])
  assert.deepEqual(placed(top.doc, id.jeu).slice(2), ['08:00', '09:00'], 'still an hour behind it')
})
