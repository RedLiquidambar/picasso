// The drag: taking hold of an activity and putting it somewhere else
// (spec: .scratch/picasso-editing-foundation/, ticket 05).
//
// Driven entirely through the store, the way the DOM adapter drives it —
// a grab, a few points, a release — with the board's measurements supplied
// as the plain numbers they are. What is asserted is the document that comes
// out, the preview the adapter would have painted, and what undo restores.
// Nothing here reaches into the geometry or the gesture machine directly:
// they are reachable through the gesture that uses them, and testing them
// apart would freeze an API nothing else needs (spec, Testing Decisions).
//
// The metrics are a screen's: 7rem columns at a 16px root, and the board's
// 1.2 pixels per minute. A gesture is given them ONCE, at the grab — the
// API has nowhere to pass them a second time, which is the shape that lets
// a board scroll under a still hand without being measured again.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }
/** One 15-minute step of the default grid, in pixels. */
const STEP_PX = 15 * METRICS.pxPerMinute
const NO_MODS = { copy: false }

/**
 * Three Days of three timelines. Day 1 carries a workshop on the first
 * timeline, a meal across the whole Day, and an evening that ends on the
 * grid's last line; Day 2 hides its middle timeline, so it is two columns
 * wide and a band landing on it must take that width.
 *
 * Columns: 0-2 Day 1, 3-4 Day 2 (Lynx, Pinsons), 5-7 Day 3.
 */
function fixture() {
  let doc = camp(3, ['Lynx', 'Grizzlis', 'Pinsons'])
  const [day1, day2, day3] = doc.days.map((d) => d.id)
  const [lynx, grizzlis, pinsons] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('atelier', { dayId: day1, trackId: lynx, start: '09:00', end: '10:30', label: 'Atelier matelotage' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('veillee', { dayId: day1, trackId: pinsons, start: '21:30', end: '23:00', label: 'Veillée contes' })
  doc = hideTrack(doc, day2, grizzlis)
  return { doc, id, days: { day1, day2, day3 }, tracks: { lynx, grizzlis, pinsons } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

const activityOf = (doc: PlanningDoc, id: string) => {
  const activity = doc.activities.find((a) => a.id === id)
  assert.ok(activity, `no activity ${id}`)
  return activity
}

/** Where an activity is, as one readable string. */
const placeOf = (doc: PlanningDoc, id: string): string => {
  const a = activityOf(doc, id)
  return [a.dayId, a.trackId ?? 'common', a.start, a.end].join(' ')
}

/** A store in edit mode with `id` selected, as a pointer press would leave
 *  it before the hand starts moving. */
function holding(doc: PlanningDoc, id: string, column: number): EditorStore {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column })
  assert.equal(store.beginGesture({ kind: 'move', ids: [id] }, METRICS, { x: 0, y: 0 }), true, 'the gesture did not start')
  return store
}

/** The single landing of the move in flight.
 *
 *  A move's preview carries a LIST of landings, one per activity in hand
 *  (notes 85) — and nothing puts more than one in it until a block can be
 *  dragged. This is that one, with the narrowing a union asks for done in
 *  one place rather than at every assertion. */
function carried(store: EditorStore) {
  const shown = store.preview
  assert.ok(shown?.kind === 'move', 'no move is in flight')
  const [only] = shown.landings
  assert.ok(only, 'a move with nothing in hand')
  return only
}

/** Drag the held activity by `dx, dy` pixels and let go — in three points,
 *  the way a hand would. */
function dragBy(store: EditorStore, dx: number, dy: number): void {
  store.pointerAt({ x: dx / 3, y: dy / 3 }, NO_MODS)
  store.pointerAt({ x: (dx * 2) / 3, y: (dy * 2) / 3 }, NO_MODS)
  store.pointerAt({ x: dx, y: dy }, NO_MODS)
  store.commitGesture()
}

test('dragging an activity moves it in time', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  dragBy(store, 0, 4 * STEP_PX)
  const after = activityOf(store.doc, id.atelier)
  assert.deepEqual([after.start, after.end], ['10:00', '11:30'], 'an hour later, ninety minutes long still')
  assert.equal(after.trackId, tracks.lynx)
  assert.equal(after.dayId, days.day1)
})

test('dragging an activity sideways takes it to another timeline, and on to another Day', () => {
  const { doc, id, days, tracks } = fixture()
  const toNextTrack = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  dragBy(toNextTrack, METRICS.colWidth, 0)
  assert.equal(activityOf(toNextTrack.doc, id.atelier).trackId, tracks.grizzlis)
  assert.equal(activityOf(toNextTrack.doc, id.atelier).dayId, days.day1)

  // three columns over is the next Day's first timeline, and a rained-off
  // workshop reaches it without being recreated
  const toNextDay = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  dragBy(toNextDay, 3 * METRICS.colWidth, 2 * STEP_PX)
  const landed = activityOf(toNextDay.doc, id.atelier)
  assert.equal(landed.dayId, days.day2)
  assert.equal(landed.trackId, tracks.lynx)
  assert.deepEqual([landed.start, landed.end], ['09:30', '11:00'])
  assert.equal(landed.id, id.atelier, 'the same activity, not a lookalike')
})

test('a movement under eight pixels is a click: nothing moves, nothing is undoable', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  const before = store.doc
  store.pointerAt({ x: 3, y: 4 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, false, 'the adapter must show nothing yet')
  // and what it would land on, were it asked, is where it already is
  assert.equal(carried(store).landing.start, '09:00')
  store.commitGesture()
  assert.equal(store.doc, before, 'a tremor rescheduled an activity')
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
})

test('eight pixels is where a drag begins, and crossing back does not make it a click again', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  store.pointerAt({ x: 0, y: 8 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, true)
  // the hand comes back almost to where it started: this is still a drag,
  // and it lands where it is now
  store.pointerAt({ x: 0, y: 1 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, true, 'a drag that returns is still a drag')
  store.commitGesture()
  assert.equal(activityOf(store.doc, id.atelier).start, '09:00', 'and it landed back on its own slot')
  assert.equal(store.canUndo, false, 'which changed nothing, so there is nothing to undo')
})

test('the landing time is always a multiple of the planning’s own step', () => {
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.lynx)
  // a hand stops wherever it stops: every one of these is between steps
  for (const dy of [11, 19, 26, 47, 53, 88, 131, -17, -44, -96]) {
    const store = holding(doc, id.atelier, column)
    dragBy(store, 0, dy)
    const [h, m] = activityOf(store.doc, id.atelier).start.split(':').map(Number)
    assert.equal((h * 60 + m) % 15, 0, `a drag of ${dy}px landed off the grid`)
  }
})

test('a drag past the grid’s last hour lands at the last hour, duration intact', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.veillee, columnOf(doc, days.day1, tracks.pinsons))
  // 21:30–23:00, dragged a long way down: the edge is a wall, not a trap
  dragBy(store, 0, 40 * STEP_PX)
  const after = activityOf(store.doc, id.veillee)
  assert.deepEqual([after.start, after.end], ['21:30', '23:00'])
  assert.equal(store.canUndo, false, 'and a drop that changes nothing is not an edit')

  // the same at the top
  const up = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  dragBy(up, 0, -100 * STEP_PX)
  assert.deepEqual(
    [activityOf(up.doc, id.atelier).start, activityOf(up.doc, id.atelier).end],
    ['07:00', '08:30'],
  )
})

test('a hidden timeline is never a landing place', () => {
  const { doc, id, days, tracks } = fixture()
  // Day 2 hides its middle timeline, so the column after Day 1's last is
  // Day 2's Lynx — never the hidden Grizzlis
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  dragBy(store, 4 * METRICS.colWidth, 0)
  const after = activityOf(store.doc, id.atelier)
  assert.equal(after.dayId, days.day2)
  assert.equal(after.trackId, tracks.pinsons, 'Day 2 shows Lynx and Pinsons, in that order')
})

test('a common activity moves from Day to Day, and takes the width of the Day it lands on', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.repas, columnOf(doc, days.day1, tracks.grizzlis))
  // its horizontal step is the width of a DAY — three columns here — not of
  // a column: dragging it one column over is not yet another Day
  store.pointerAt({ x: METRICS.colWidth, y: 0 }, NO_MODS)
  assert.equal(carried(store).landing.dayId, days.day1, 'one column is less than half a Day')
  store.pointerAt({ x: 3 * METRICS.colWidth, y: 0 }, NO_MODS)
  assert.equal(carried(store).landing.dayId, days.day2)
  // Day 2 hides a timeline, so the outline is two columns wide, not three
  assert.equal(carried(store).outline.span, 2, 'a band takes the width of the Day it lands on')
  assert.equal(carried(store).outline.column, columnOf(doc, days.day2, tracks.lynx))
  store.commitGesture()
  const after = activityOf(store.doc, id.repas)
  assert.equal(after.dayId, days.day2)
  assert.equal(after.trackId, undefined, 'and it is still a common activity')
  assert.deepEqual([after.start, after.end], ['12:00', '13:00'])
})

test('the clone follows the hand freely while the outline shows the snapped landing', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  // 29 pixels down is 24 minutes: the hand is between two steps…
  store.pointerAt({ x: 17, y: 29 }, NO_MODS)
  const shown = store.preview
  assert.ok(shown?.kind === 'move')
  // …the clone is exactly where the hand is, unsnapped…
  assert.deepEqual(shown.freeOffset, { dx: 17, dy: 29 })
  // …and the outline is on the grid, at the half-hour
  const landed = carried(store)
  assert.equal(landed.landing.start, '09:30')
  assert.equal(landed.outline.offsetMinutes, 150, 'minutes from the top of the grid, 07:00 to 09:30')
  assert.equal(landed.outline.heightMinutes, 90)
  assert.equal(landed.outline.span, 1)
})

test('the same point twice describes the same thing, so a scrolling board does not make it creep', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  store.pointerAt({ x: 60, y: 44 }, NO_MODS)
  const first = JSON.stringify(store.preview)
  // the autoscroll re-runs the gesture with an unchanged pointer, every
  // frame (notes 71)
  for (let i = 0; i < 5; i += 1) store.pointerAt({ x: 60, y: 44 }, NO_MODS)
  assert.equal(JSON.stringify(store.preview), first)
})

test('Escape puts the activity back, and writes nothing to put back', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  const where = placeOf(doc, id.atelier)
  store.pointerAt({ x: 2 * METRICS.colWidth, y: 6 * STEP_PX }, NO_MODS)
  store.cancelGesture()

  assert.equal(store.doc, doc, 'an abandoned drag replaced the document')
  assert.equal(placeOf(store.doc, id.atelier), where)
  assert.equal(store.preview, null, 'and the adapter is told to show nothing')
  assert.equal(store.canUndo, false, 'an abandoned drag left something on the undo stack')
  assert.equal(store.dirty, false)
  assert.deepEqual(store.selection.ids, [id.atelier], 'what was taken hold of is still selected')
  // and the board is usable again straight away
  assert.equal(store.walk('down'), true)
})

test('one drag is one undo entry, however many points it took', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  const where = placeOf(doc, id.atelier)
  for (let i = 1; i <= 20; i += 1) store.pointerAt({ x: i * 6, y: i * 3 }, NO_MODS)
  store.commitGesture()
  assert.notEqual(placeOf(store.doc, id.atelier), where)
  assert.equal(store.dirty, true)

  assert.equal(store.undo(), true)
  assert.equal(placeOf(store.doc, id.atelier), where, 'one undo put the whole drag back')
  assert.equal(store.undo(), false, 'and there was only ever one entry')
  assert.equal(store.dirty, false)
  // the selection comes back as it was when the hand took hold
  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
})

test('a drag and the same move by keyboard produce the same document', () => {
  // The proof that the two paths share their arithmetic rather than agreeing
  // by accident: one step down and one column right, done by hand and done
  // by `D`+arrow.
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.lynx)

  const dragged = holding(doc, id.atelier, column)
  dragBy(dragged, METRICS.colWidth, STEP_PX)

  const typed = createStore(doc, 'edit')
  typed.clickBoard({ activityId: id.atelier, column })
  typed.moveSelection('right')
  typed.moveSelection('down')

  assert.deepEqual(dragged.doc.activities, typed.doc.activities, 'the hand and the keyboard disagreed')
  assert.deepEqual(dragged.selection, typed.selection, 'and they left the keyboard in different places')
  // and the same at the grid's wall, where the clamping is the arithmetic
  // most likely to be written twice
  const draggedFar = holding(doc, id.veillee, columnOf(doc, days.day1, tracks.pinsons))
  dragBy(draggedFar, 0, 20 * STEP_PX)
  const typedFar = createStore(doc, 'edit')
  typedFar.clickBoard({ activityId: id.veillee, column: columnOf(doc, days.day1, tracks.pinsons) })
  for (let i = 0; i < 20; i += 1) typedFar.moveSelection('down')
  assert.deepEqual(draggedFar.doc.activities, typedFar.doc.activities)
})

test('nothing is announced between the grab and the drop', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  let heard = 0
  store.subscribe(() => { heard += 1 })
  for (let i = 1; i <= 10; i += 1) store.pointerAt({ x: i * 10, y: i * 4 }, NO_MODS)
  assert.equal(heard, 0, 'a repaint mid-gesture would replace the element holding the pointer')
  store.commitGesture()
  assert.equal(heard, 1, 'and exactly one when the hand lets go')
})

test('a gesture in flight owns the board: nothing else may change what is drawn', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  store.pointerAt({ x: 40, y: 40 }, NO_MODS)
  const drawn = store.doc
  // every one of these would repaint, and a repaint would kill the gesture
  assert.equal(store.walk('down'), false)
  assert.equal(store.moveSelection('down'), false)
  assert.equal(store.undo(), false)
  assert.equal(store.redo(), false)
  store.clickBoard({ activityId: id.repas, column: 1 })
  store.setMode('show')
  assert.equal(store.mode, 'edit')
  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.equal(store.doc, drawn)
  // …and a second gesture cannot start on top of the first
  assert.equal(store.beginGesture({ kind: 'move', ids: [id.repas] }, METRICS, { x: 0, y: 0 }), false)
})

test('nothing can be taken hold of in show mode', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'show')
  assert.equal(store.beginGesture({ kind: 'move', ids: [id.atelier] }, METRICS, { x: 0, y: 0 }), false)
  assert.equal(store.preview, null)
  // nor can an activity the board draws nowhere: Day 2 hides the Grizzlis,
  // so an activity on that timeline has no box to grab
  let hidden = doc
  const [next, offscreen] = place(hidden, {
    dayId: days.day2, trackId: tracks.grizzlis, start: '09:00', end: '10:00', label: 'Atelier caché',
  })
  hidden = next
  const editing = createStore(hidden, 'edit')
  assert.equal(editing.beginGesture({ kind: 'move', ids: [offscreen] }, METRICS, { x: 0, y: 0 }), false)
})

test('a gesture of a kind nothing answers for yet is refused at the grab', () => {
  // The four kinds below are each their own ticket. Until one is written its
  // gesture must not START, and that is not a nicety: the adapter takes the
  // pointer capture and calls `preventDefault` the moment a grab succeeds,
  // so a gesture that begins and then describes nothing would leave the box
  // stuck to the hand and the grid inert until the button came back up.
  //
  // `holdOf` makes this worth pinning: it returns an empty hand — a SUCCESS
  // — for a create and a lasso, because neither takes hold of an activity.
  // The refusal is the only thing standing between that and a live gesture
  // with nothing to say.
  const { doc, id, days, tracks } = fixture()
  const column = columnOf(doc, days.day1, tracks.lynx)
  const spot = { column, dayId: days.day1, trackId: tracks.lynx, minutes: 9 * 60 }
  for (const subject of [
    { kind: 'resize-start', id: id.atelier },
    { kind: 'resize-end', id: id.atelier },
    { kind: 'span', id: id.atelier },
    { kind: 'create', spot },
    { kind: 'lasso' },
  ] as const) {
    const store = createStore(doc, 'edit')
    store.clickBoard({ activityId: id.atelier, column })
    assert.equal(
      store.beginGesture(subject, METRICS, { x: 0, y: 0 }),
      false,
      `a ${subject.kind} gesture started`,
    )
    assert.equal(store.preview, null)
    // and the board is untouched: no gesture means the keyboard still works
    assert.equal(store.moveSelection('down'), true, `a ${subject.kind} grab left the editor held`)
  }
})

test('a drop that changes nothing changes nothing at all', () => {
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.atelier, columnOf(doc, days.day1, tracks.lynx))
  // past the threshold, but less than half a step and less than half a
  // column: it lands exactly where it was
  store.pointerAt({ x: 9, y: 2 }, NO_MODS)
  assert.equal(store.preview?.crossedThreshold, true)
  assert.equal(carried(store).landing.start, '09:00')
  store.commitGesture()
  assert.equal(store.doc, doc, 'picking an activity up and putting it back is not an edit')
  assert.equal(store.canUndo, false)
  assert.equal(store.dirty, false)
})

test('the head ends up on what was dragged, never on what happened to be selected', () => {
  // A gesture may begin on an activity the selection does not contain: the
  // store's API allows it, and "a press outside the selection collapses to
  // what was pressed" is how a block will be dragged. A head left on the
  // old selection would be a ring on one activity and a walk from another —
  // the next arrow would step from somewhere the reader cannot see.
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.veillee, column: columnOf(doc, days.day1, tracks.pinsons) })
  assert.equal(store.selection.headId, id.veillee)

  // nothing clicks the workshop: the gesture simply takes hold of it
  assert.equal(store.beginGesture({ kind: 'move', ids: [id.atelier] }, METRICS, { x: 0, y: 0 }), true)
  store.pointerAt({ x: 0, y: 4 * STEP_PX }, NO_MODS)
  store.commitGesture()

  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.equal(store.selection.headId, id.atelier, 'the head stayed on an activity nobody dragged')
  assert.equal(store.selection.anchorId, id.atelier)
  // and the arrows walk from it: the Day's own next activity, not the
  // evening's neighbour
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.repas], 'the walk started from the old selection')
})

test('a band crossing Days of different widths does not drift', () => {
  // Days are not all the same width: Day 2 hides a timeline, so it is two
  // columns where Days 1 and 3 are three. Dividing the distance travelled by
  // "the width of a Day" measured every Day crossed with the GRABBED Day's
  // ruler, and the error compounded with each one passed.
  //
  // 448px is four columns. From Day 1 that is past Day 2 entirely — Day 1 is
  // three columns wide and Day 2 only two — so the hand is over Day 3. The
  // old arithmetic made it 448/336, rounded to one Day, and stopped short.
  const { doc, id, days, tracks } = fixture()
  const store = holding(doc, id.repas, columnOf(doc, days.day1, tracks.grizzlis))
  store.pointerAt({ x: 4 * METRICS.colWidth, y: 0 }, NO_MODS)
  assert.equal(carried(store).landing.dayId, days.day3, 'four columns from Day 1 is Day 3, not Day 2')
  assert.equal(carried(store).outline.span, 3, 'and it takes Day 3’s width')

  // the near side still works: half a Day is not yet a Day
  const back = holding(doc, id.repas, columnOf(doc, days.day1, tracks.grizzlis))
  back.pointerAt({ x: METRICS.colWidth, y: 0 }, NO_MODS)
  assert.equal(carried(back).landing.dayId, days.day1, 'one column is less than half a Day')
})
