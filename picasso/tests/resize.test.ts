// Resizing: taking an activity's top or bottom edge and saying when it
// starts or ends instead (spec: .scratch/picasso-create-resize-select/,
// ticket 03).
//
// Driven through the store, the way the DOM adapter drives it — a press on a
// handle, a few points, a release — and asserted on the document that comes
// out, on what is selected and on what undo restores. The handles themselves,
// their three pixels of overflow and their cursors are not here: they are
// markup and a stylesheet, their failures are visual, and the one test that
// could be written about them would freeze what phone mode and the print
// path will want to do differently (spec, Testing Decisions).
//
// The test that matters most in this file is the LAST one: the pointer and
// `E` must produce the same document. Two paths to the same change is how a
// floor or a wall comes to be written twice, and this is what notices.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }
/** One 15-minute step of the default grid, in pixels. */
const STEP_PX = 15 * METRICS.pxPerMinute
const NO_MODS = { copy: false }

/**
 * Two Days of three timelines, and one of everything an edge can be dragged
 * into: a workshop with room either side of it, a meal across the whole Day,
 * an evening ending exactly on the grid's last line (23:00), and a quarter
 * of an hour that is already as short as the grid allows.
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
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('veillee', { dayId: day1, trackId: salamandres, start: '21:30', end: '23:00', label: 'Veillée des contes' })
  put('quart', { dayId: day1, trackId: hiboux, start: '14:00', end: '14:15', label: 'Rassemblement' })
  return { doc, id, days: { day1, day2 }, tracks: { castors, hiboux, salamandres } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

const activityOf = (doc: PlanningDoc, id: string) => {
  const activity = doc.activities.find((a) => a.id === id)
  assert.ok(activity, `no activity ${id}`)
  return activity
}

/** An activity's hours, as the pair every assertion here is about. */
const hoursOf = (doc: PlanningDoc, id: string): [string, string] => {
  const a = activityOf(doc, id)
  return [a.start, a.end]
}

/** A store in edit mode with `id` selected and one of its edges in hand, as
 *  a press on that handle would leave it before the hand starts moving: the
 *  click selects, and the gesture begins on the same press (notes 87). */
function grabbing(doc: PlanningDoc, id: string, column: number, edge: 'start' | 'end'): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column })
  const kind = edge === 'start' ? 'resize-start' : 'resize-end'
  assert.equal(store.beginGesture({ kind, id }, METRICS, { x: 0, y: 0 }), true, 'the resize did not start')
  return store
}

/** The landing of the resize in flight, with the union narrowed once rather
 *  than at every assertion. */
function edged(store: EditorStore) {
  const shown = store.preview
  assert.ok(shown?.kind === 'resize-start' || shown?.kind === 'resize-end', 'no resize is in flight')
  const [only] = shown.landings
  assert.ok(only, 'a resize with nothing in hand')
  return only
}

/** Drag the edge in hand by `dy` pixels — and `dx` across, which an edge
 *  must ignore — and let go, in three points, the way a hand would. */
function dragBy(store: EditorStore, dy: number, dx = 0): void {
  store.pointerAt({ x: dx / 3, y: dy / 3 }, NO_MODS)
  store.pointerAt({ x: (dx * 2) / 3, y: (dy * 2) / 3 }, NO_MODS)
  store.pointerAt({ x: dx, y: dy }, NO_MODS)
  store.commitGesture()
}

/** `E` held, pressed `times` times. */
function pressing(doc: PlanningDoc, id: string, column: number): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column })
  return store
}

test('dragging the bottom edge says when an activity ends, and nothing else', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  dragBy(store, 4 * STEP_PX)
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '11:30'], 'an hour longer, starting where it did')
  const after = activityOf(store.doc, id.atelier)
  assert.equal(after.trackId, tracks.castors)
  assert.equal(after.dayId, days.day1)
  assert.equal(after.label, 'Atelier vannerie', 'and it is the same activity, not a new one')
})

test('dragging the top edge says when it starts, and nothing else', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'start')
  dragBy(store, -2 * STEP_PX)
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['08:30', '10:30'], 'half an hour earlier, ending where it did')
})

test('a hand that drifts sideways while pulling an edge is not asking for another timeline', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  // two whole columns across, which for a move would be another Day
  dragBy(store, 4 * STEP_PX, 2 * METRICS.colWidth)
  const after = activityOf(store.doc, id.atelier)
  assert.equal(after.trackId, tracks.castors, 'a resize moved the activity sideways')
  assert.equal(after.dayId, days.day1)
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '11:30'])
})

test('the landing is on the planning’s own step, wherever the hand stops', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.castors)
  for (const dy of [11, 19, 26, 47, 53, 88, 131, -17, -44]) {
    const store = grabbing(doc, id.atelier, column, 'end')
    dragBy(store, dy)
    const [h, m] = activityOf(store.doc, id.atelier).end.split(':').map(Number)
    assert.equal((h * 60 + m) % 15, 0, `a drag of ${dy}px left the end off the grid`)
  }
})

test('one slot is the floor, from both edges, and the fixed edge does not budge', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.castors)

  // the end dragged a long way UP: it stops one slot below the start
  const fromBelow = grabbing(doc, id.atelier, column, 'end')
  dragBy(fromBelow, -20 * STEP_PX)
  assert.deepEqual(hoursOf(fromBelow.doc, id.atelier), ['09:00', '09:15'])

  // the start dragged a long way DOWN: one slot above the end
  const fromAbove = grabbing(doc, id.atelier, column, 'start')
  dragBy(fromAbove, 20 * STEP_PX)
  assert.deepEqual(hoursOf(fromAbove.doc, id.atelier), ['10:15', '10:30'])
})

test('a resize never turns inside out: past the other edge it clamps, it does not swap', () => {
  // The failure this forbids is not a wrong document but a gesture whose
  // MEANING inverts under the hand: `E`+↑ shortening until it suddenly
  // lengthened upward (notes 95). So what is asserted is that the fixed edge
  // is still the fixed one, however far the moving one was pushed past it.
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.castors)
  for (const dy of [-8 * STEP_PX, -40 * STEP_PX, -400 * STEP_PX]) {
    const store = grabbing(doc, id.atelier, column, 'end')
    dragBy(store, dy)
    const [start, end] = hoursOf(store.doc, id.atelier)
    assert.equal(start, '09:00', `the start moved on a ${dy}px drag of the END`)
    assert.ok(end > start, 'an activity ended before it started')
    assert.equal(end, '09:15')
  }
  for (const dy of [8 * STEP_PX, 40 * STEP_PX, 400 * STEP_PX]) {
    const store = grabbing(doc, id.atelier, column, 'start')
    dragBy(store, dy)
    const [start, end] = hoursOf(store.doc, id.atelier)
    assert.equal(end, '10:30', `the end moved on a ${dy}px drag of the START`)
    assert.equal(start, '10:15')
  }
})

test('the grid’s hours are a wall, and the other edge stays where it was', () => {
  const { doc, id, days, tracks } = fixture()
  // 21:30–23:00 ends on the grid's last line already: its end has nowhere
  // to go, and the start must not be dragged along to make room
  const down = grabbing(doc, id.veillee, columnOf(doc, days.day1, tracks.salamandres), 'end')
  dragBy(down, 20 * STEP_PX)
  assert.deepEqual(hoursOf(down.doc, id.veillee), ['21:30', '23:00'])
  assert.equal(down.canUndo, false, 'an edge that could not move is not an edit')

  // and the same at the first hour: the start stops at 07:00, the end stays
  const up = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'start')
  dragBy(up, -40 * STEP_PX)
  assert.deepEqual(hoursOf(up.doc, id.atelier), ['07:00', '10:30'])
})

test('a common activity resizes like any other, and stays common', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.repas, columnOf(doc, days.day1, tracks.hiboux), 'end')
  dragBy(store, 2 * STEP_PX)
  assert.deepEqual(hoursOf(store.doc, id.repas), ['12:00', '13:30'])
  assert.equal(activityOf(store.doc, id.repas).trackId, undefined, 'the meal left its whole Day')
  // its outline is the Day's width, as a band's always is
  const again = grabbing(store.doc, id.repas, columnOf(doc, days.day1, tracks.hiboux), 'start')
  again.pointerAt({ x: 0, y: -4 * STEP_PX }, NO_MODS)
  assert.equal(edged(again).outline.span, 3, 'a band’s outline covers its Day')
  assert.equal(edged(again).landing.trackId, null)
})

test('an activity already one slot tall can be lengthened, and not shortened', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.hiboux)
  const longer = pressing(doc, id.quart, column)
  assert.equal(longer.resizeSelection('end', 'down'), true)
  assert.deepEqual(hoursOf(longer.doc, id.quart), ['14:00', '14:30'])

  const shorter = pressing(doc, id.quart, column)
  assert.equal(shorter.resizeSelection('end', 'up'), true, 'the key was still ours')
  assert.deepEqual(hoursOf(shorter.doc, id.quart), ['14:00', '14:15'], 'and it changed nothing')
  assert.equal(shorter.canUndo, false)
  assert.equal(shorter.dirty, false)
})

test('a press on a handle that never travels is a plain click: it selects and nothing else', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  store.pointerAt({ x: 2, y: 3 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, false, 'the adapter must show nothing yet')
  // and what it would land on, were it asked, is where it already is
  assert.deepEqual([edged(store).landing.start, edged(store).landing.end], ['09:00', '10:30'])
  store.commitGesture()
  assert.equal(store.doc, doc, 'a tremor on an edge resized an activity')
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
  assert.deepEqual(store.selection.ids, [id.atelier], 'the press still selected what it was aimed at')
})

test('a press on a handle selects the activity whether or not it was selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  // the evening is selected; the hand goes for the workshop's bottom edge
  store.clickBoard({ activityId: id.veillee, column: columnOf(doc, days.day1, tracks.salamandres) })
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.castors) })
  assert.deepEqual(store.selection.ids, [id.atelier], 'the press that grabs is the press that selects')
  assert.equal(store.beginGesture({ kind: 'resize-end', id: id.atelier }, METRICS, { x: 0, y: 0 }), true)
  dragBy(store, 2 * STEP_PX)
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '11:00'])
  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.equal(store.selection.headId, id.atelier, 'and the keyboard is on what was resized')
})

test('Escape abandons the resize, and the selection the press made stands', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  store.pointerAt({ x: 0, y: 6 * STEP_PX }, NO_MODS)
  store.cancelGesture()

  assert.equal(store.doc, doc, 'an abandoned resize replaced the document')
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '10:30'])
  assert.equal(store.preview, null, 'and the adapter is told to show nothing')
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
  assert.deepEqual(store.selection.ids, [id.atelier], 'Escape took a selection away (notes 93)')
  // and the board is usable again straight away
  assert.equal(store.walk('down'), true)
})

test('one resize is one undo entry, however many points it took', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  for (let i = 1; i <= 20; i += 1) store.pointerAt({ x: 0, y: i * 3 }, NO_MODS)
  store.commitGesture()
  // sixty pixels is fifty minutes, which rounds to the three-quarter hour
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '11:15'])
  assert.equal(store.dirty, true)

  assert.equal(store.undo(), true)
  assert.deepEqual(hoursOf(store.doc, id.atelier), ['09:00', '10:30'], 'one undo put the whole resize back')
  assert.equal(store.undo(), false, 'and there was only ever one entry')
  assert.equal(store.dirty, false)
  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.castors })
})

test('the outline shows the moving edge’s hours while the fixed one stays put', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'start')
  // 29 pixels up is 24 minutes: the hand is between two steps, and the
  // outline is on the grid at the half-hour
  store.pointerAt({ x: 0, y: -29 }, NO_MODS)
  const landed = edged(store)
  assert.deepEqual([landed.landing.start, landed.landing.end], ['08:30', '10:30'])
  assert.equal(landed.outline.offsetMinutes, 90, 'minutes from the top of the grid, 07:00 to 08:30')
  assert.equal(landed.outline.heightMinutes, 120)
  assert.equal(landed.outline.span, 1)
  assert.equal(landed.outline.column, columnOf(doc, days.day1, tracks.castors))
})

test('nothing is announced between the press and the release, and exactly once at it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = grabbing(doc, id.atelier, columnOf(doc, days.day1, tracks.castors), 'end')
  let heard = 0
  store.subscribe(() => { heard += 1 })
  for (let i = 1; i <= 10; i += 1) store.pointerAt({ x: 0, y: i * 4 }, NO_MODS)
  assert.equal(heard, 0, 'a repaint mid-gesture would replace the element holding the pointer')
  store.commitGesture()
  assert.equal(heard, 1)
})

test('nothing can be resized in show mode, by hand or by key', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'show')
  assert.equal(store.beginGesture({ kind: 'resize-end', id: id.atelier }, METRICS, { x: 0, y: 0 }), false)
  assert.equal(store.resizeSelection('end', 'down'), false)
  assert.equal(store.doc, doc)
  // nor one the board draws no box for: the gesture has no edge to be about
  const editing = createStore(doc, 'edit')
  editing.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.castors) })
  assert.equal(editing.beginGesture({ kind: 'resize-end', id: 'nobody' }, METRICS, { x: 0, y: 0 }), false)
})

test('`E` does nothing with nothing selected, and nothing with several selected', () => {
  const { doc, id, days, tracks } = fixture()
  const empty = createStore(doc, 'edit')
  assert.equal(empty.resizeSelection('end', 'down'), false, 'a key must not guess an activity')

  // Two activities in one selection, assembled the only way this store can
  // do it today: a move takes hold of several and leaves all of them
  // selected (notes 85). `E` then refuses rather than pick one of them or
  // quietly drop the other (notes 11, 104).
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.atelier, column: columnOf(doc, days.day1, tracks.castors) })
  assert.equal(
    store.beginGesture({ kind: 'move', ids: [id.atelier, id.quart] }, METRICS, { x: 0, y: 0 }),
    true,
  )
  store.pointerAt({ x: 0, y: 4 * STEP_PX }, NO_MODS)
  store.commitGesture()
  assert.deepEqual([...store.selection.ids].sort(), [id.atelier, id.quart].sort())
  const block = store.doc
  assert.equal(store.resizeSelection('end', 'down'), false)
  assert.equal(store.resizeSelection('start', 'up'), false)
  assert.equal(store.doc, block, '`E` resized one of a selection of two')
  assert.equal(store.canUndo, true, 'and left the move it was holding alone')
})

test('a drag of an edge and the same resize by `E` produce the same document', () => {
  // The proof that the floor, the walls and the step are written ONCE and
  // shared, rather than agreed on by accident (notes 91, 102). Three places
  // where the arithmetic could diverge: the ordinary case, the floor, and
  // the grid's last hour.
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.castors)
  const late = columnOf(doc, days.day1, tracks.salamandres)

  const check = (
    what: string,
    edge: 'start' | 'end',
    direction: 'up' | 'down',
    steps: number,
    who: string,
    where: number,
  ) => {
    const dragged = grabbing(doc, who, where, edge)
    dragBy(dragged, (direction === 'down' ? steps : -steps) * STEP_PX)
    const typed = pressing(doc, who, where)
    for (let i = 0; i < steps; i += 1) typed.resizeSelection(edge, direction)
    assert.deepEqual(dragged.doc.activities, typed.doc.activities, `the hand and the key disagreed: ${what}`)
    assert.deepEqual(dragged.selection, typed.selection, `and left the keyboard elsewhere: ${what}`)
    assert.equal(dragged.dirty, typed.dirty, `and disagreed about unsaved work: ${what}`)
  }

  check('the end, four steps down', 'end', 'down', 4, id.atelier, column)
  check('the start, two steps up', 'start', 'up', 2, id.atelier, column)
  check('the end against the floor', 'end', 'up', 20, id.atelier, column)
  check('the start against the floor', 'start', 'down', 20, id.atelier, column)
  check('the end against the grid’s last hour', 'end', 'down', 12, id.veillee, late)
  check('the start against the grid’s first hour', 'start', 'up', 40, id.atelier, column)
})
