// The board coming to meet a hand held at its edge
// (spec: .scratch/picasso-editing-foundation/, ticket 06).
//
// ── Why this file exists, for whoever refactors the gesture ──
//
// While the board autoscrolls, THE HAND IS NOT MOVING. Every frame the grid
// slides underneath a stationary pointer, so the landing place changes with
// nothing to signal it, and the adapter's answer is to re-state the pointer's
// position each frame rather than to report a movement. That only works
// because stating the same position twice says the same thing twice.
//
// The test below named "feeding the gesture the same position twice says the
// same thing twice" is therefore LOAD-BEARING, not a formality: an
// implementation that treated each call as a new pointer position — anything
// that accumulated a delta instead of recomputing one from the grab — would
// pass every other test in this suite and produce an activity that creeps
// across the board while a leader holds perfectly still. If you make
// `pointerAt` stateful, that test is the one that will tell you.
//
// The speed itself is tested directly, which nothing else in this tree does:
// it is a decision (how near an edge, how fast, capped where) rather than a
// seam, the criteria are about it in so many words, and the loop that applies
// it can only be driven by a real board — which is where it was verified.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { AUTOSCROLL_EDGE_PX, AUTOSCROLL_MAX_PX, autoscrollBy } from '../src/drag.ts'
import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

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

/** A board's window: a thousand pixels of a camp that is much wider. */
const WINDOW = { left: 100, top: 50, right: 1100, bottom: 650 }

/** A board with far more camp around it than the window shows, scrolled into
 *  the middle of it: room to spare in every direction, so the ramp is free to
 *  ask for whatever it likes and these tests are about the ramp alone. */
const OPEN = { left: 5_000, top: 5_000, maxLeft: 10_000, maxTop: 10_000 }

test('a pointer in the middle of the board scrolls nothing', () => {
  assert.deepEqual(autoscrollBy(WINDOW, { clientX: 600, clientY: 300 }, OPEN), { dx: 0, dy: 0 })
  // and the edge zone is exactly where it says it is: one pixel inside it
  // moves, the boundary itself does not
  assert.equal(autoscrollBy(WINDOW, { clientX: WINDOW.left + AUTOSCROLL_EDGE_PX, clientY: 300 }, OPEN).dx, 0)
  assert.ok(autoscrollBy(WINDOW, { clientX: WINDOW.left + AUTOSCROLL_EDGE_PX - 1, clientY: 300 }, OPEN).dx < 0)
})

test('the speed grows with how far into the edge the pointer is, and is capped', () => {
  const depths = [1, 5, 10, 20, 39]
  const speeds = depths.map((d) => autoscrollBy(WINDOW, { clientX: WINDOW.right - AUTOSCROLL_EDGE_PX + d, clientY: 300 }, OPEN).dx)
  for (let i = 1; i < speeds.length; i += 1) {
    assert.ok(speeds[i] > speeds[i - 1], 'pushing further in must scroll faster')
  }
  // past the board's own edge the hand can push arbitrarily far; the board
  // stays readable
  for (const beyond of [0, 200, 5000]) {
    const { dx } = autoscrollBy(WINDOW, { clientX: WINDOW.right + beyond, clientY: 300 }, OPEN)
    assert.ok(dx > 0 && dx <= AUTOSCROLL_MAX_PX, `${beyond}px past the edge scrolled ${dx}px`)
  }
})

test('both edges of both axes, and a corner travels diagonally', () => {
  assert.ok(autoscrollBy(WINDOW, { clientX: WINDOW.left + 2, clientY: 300 }, OPEN).dx < 0, 'left scrolls back')
  assert.ok(autoscrollBy(WINDOW, { clientX: WINDOW.right - 2, clientY: 300 }, OPEN).dx > 0, 'right scrolls on')
  // the grid is taller than most windows too: a drag from the morning to the
  // evening needs the same help as one from Tuesday to Saturday
  assert.ok(autoscrollBy(WINDOW, { clientX: 600, clientY: WINDOW.top + 2 }, OPEN).dy < 0, 'up scrolls back')
  assert.ok(autoscrollBy(WINDOW, { clientX: 600, clientY: WINDOW.bottom - 2 }, OPEN).dy > 0, 'down scrolls on')
  const corner = autoscrollBy(WINDOW, { clientX: WINDOW.right - 1, clientY: WINDOW.bottom - 1 }, OPEN)
  assert.ok(corner.dx > 0 && corner.dy > 0, 'a corner scrolls on both axes at once')
})

// ── and now the part that only matters while the board is moving ──

const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }

/** A camp of six Days — wider than any window — with one workshop on the
 *  first Day's first timeline. */
function fixture() {
  const doc = camp(6, ['Lynx', 'Grizzlis', 'Pinsons'])
  const [next, id] = place(doc, {
    dayId: doc.days[0].id, trackId: doc.tracks[0].id,
    start: '09:00', end: '10:30', label: 'Atelier matelotage',
  })
  return { doc: next, id, days: next.days.map((d) => d.id), tracks: next.tracks.map((t) => t.id) }
}

/**
 * A drag that holds still at the edge while the board scrolls under it.
 *
 * The hand stays where it is, in client coordinates; what changes is the
 * board's scroll, and so the point the adapter computes from that unchanged
 * hand — `clientX + scrollLeft - originX`. Each frame is therefore one
 * `pointerAt` with a point that moved although the hand did not.
 */
test('the preview keeps following while the board scrolls under a stationary pointer', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column: 0 })
  store.beginGesture({ kind: 'move', ids: [id] }, METRICS, { x: 0, y: 0 })

  const landings: string[] = []
  // ten frames at the fastest step the board allows
  for (let frame = 1; frame <= 10; frame += 1) {
    const scrolled = frame * AUTOSCROLL_MAX_PX
    store.pointerAt({ x: scrolled, y: 0 }, { copy: false })
    landings.push(carried(store).landing.trackId ?? 'common')
  }
  // the landing really did walk across the board, column by column, with the
  // hand perfectly still
  assert.equal(landings[0], tracks[0], 'one step of scroll is not yet half a column')
  assert.equal(landings[3], tracks[1], '72 pixels of scroll is most of a column')
  assert.equal(landings.at(-1), tracks[2], '180 pixels is a column and a half, which is nearer the second')
  assert.ok(new Set(landings).size > 1, 'the preview never moved, so the reader was told nothing')
  assert.equal(carried(store).landing.dayId, days[0])
})

test('feeding the gesture the same position twice says the same thing twice', () => {
  // THE test of this slice. When the board can scroll no further — the end
  // of the camp, or the hand lifted off the edge — the loop keeps re-stating
  // the same point. If that accumulated, the activity would creep away from
  // under the hand and land somewhere nobody pointed at.
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column: 0 })
  store.beginGesture({ kind: 'move', ids: [id] }, METRICS, { x: 0, y: 0 })

  store.pointerAt({ x: 170, y: 53 }, { copy: false })
  const once = JSON.stringify(store.preview)
  for (let frame = 0; frame < 60; frame += 1) store.pointerAt({ x: 170, y: 53 }, { copy: false })
  assert.equal(JSON.stringify(store.preview), once, 'a second of frames moved the activity on its own')

  // and what is written is what the outline last said, to the minute and to
  // the column: holding still at the edge leaves the activity where the
  // reader was shown it would go
  const promised = carried(store).landing
  assert.ok(promised)
  store.commitGesture()
  const landed = store.doc.activities.find((a) => a.id === id)
  assert.ok(landed)
  assert.deepEqual(
    { dayId: landed.dayId, trackId: landed.trackId ?? null, start: landed.start, end: landed.end },
    promised,
    'the activity did not land where the outline promised',
  )
})

test('the gesture is told where the pointer is, never how far it has come', () => {
  // The same drag, in one jump and in a hundred — which is what an
  // autoscrolling board produces: a stream of positions, not a stream of
  // movements. Both must land in the same place.
  const { doc, id } = fixture()
  const target = { x: 3 * METRICS.colWidth + 9, y: 7 * 15 * METRICS.pxPerMinute + 4 }

  const atOnce = createStore(doc, 'edit')
  atOnce.clickBoard({ activityId: id, column: 0 })
  atOnce.beginGesture({ kind: 'move', ids: [id] }, METRICS, { x: 0, y: 0 })
  atOnce.pointerAt(target, { copy: false })
  atOnce.commitGesture()

  const frameByFrame = createStore(doc, 'edit')
  frameByFrame.clickBoard({ activityId: id, column: 0 })
  frameByFrame.beginGesture({ kind: 'move', ids: [id] }, METRICS, { x: 0, y: 0 })
  for (let i = 1; i <= 100; i += 1) {
    frameByFrame.pointerAt({ x: (target.x * i) / 100, y: (target.y * i) / 100 }, { copy: false })
  }
  frameByFrame.commitGesture()

  assert.deepEqual(frameByFrame.doc.activities, atOnce.doc.activities)
})

test('the board’s measurements are not among the things a scroll changes', () => {
  // The metrics are handed to the gesture ONCE, at the grab: the API has
  // nowhere to pass them a second time, and nothing below re-measures
  // anything. A scrolled board is absorbed by the arithmetic that produced
  // the point — `clientX + scrollLeft - originX` — which is exactly why the
  // origins are stored scroll-independently (notes 70).
  const { doc, id } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column: 0 })
  // a metrics object that would be noticed if it were read again
  const metrics: BoardMetrics = { ...METRICS }
  store.beginGesture({ kind: 'move', ids: [id] }, metrics, { x: 0, y: 0 })
  Object.freeze(metrics)
  for (let frame = 1; frame <= 20; frame += 1) {
    store.pointerAt({ x: frame * AUTOSCROLL_MAX_PX, y: 0 }, { copy: false })
  }
  assert.deepEqual(metrics, METRICS, 'the gesture wrote into the measurements it was lent')
  store.commitGesture()
  const landed = store.doc.activities.find((a) => a.id === id)
  // 360 pixels is three columns and a bit: the camp's first Day is three
  // columns wide, so this is the second Day's first timeline
  assert.ok(landed)
  assert.equal(landed.dayId, layoutBoard(store.doc, SHOW).columns[3].dayId)
})

test('the board stops at the end of the camp instead of scrolling for ever', () => {
  // The clone that follows the hand is a transformed descendant of the
  // scroller, and a transformed box counts towards the scrollable overflow
  // area: dragged downwards it makes the board taller than the camp, so a
  // limit re-measured each frame keeps receding and the board scrolls for
  // ever past its last Day — which is what Julien saw. The limits are the
  // grab's, and a step is cut down to the room actually left.
  const hard = { clientX: WINDOW.right - 1, clientY: WINDOW.bottom - 1 }

  // 20px short of the end, and the ramp wants its full 18: it gets 18, then 2
  assert.equal(autoscrollBy(WINDOW, hard, { left: 0, top: 0, maxLeft: 20, maxTop: 20 }).dx, 18)
  assert.equal(autoscrollBy(WINDOW, hard, { left: 18, top: 18, maxLeft: 20, maxTop: 20 }).dx, 2)

  // at the end: nothing, on either axis, however hard the hand pushes
  const stuck = autoscrollBy(WINDOW, hard, { left: 20, top: 20, maxLeft: 20, maxTop: 20 })
  assert.deepEqual(stuck, { dx: 0, dy: 0 }, 'the last Day is the last Day')

  // and a board with nowhere to go never moves, even from a corner
  assert.deepEqual(
    autoscrollBy(WINDOW, hard, { left: 0, top: 0, maxLeft: 0, maxTop: 0 }),
    { dx: 0, dy: 0 }, 'a camp that fits the window does not scroll')

  // the same at the near edges, which clamp against zero rather than the max
  const back = { clientX: WINDOW.left + 1, clientY: WINDOW.top + 1 }
  assert.deepEqual(
    autoscrollBy(WINDOW, back, { left: 0, top: 0, maxLeft: 500, maxTop: 500 }),
    { dx: 0, dy: 0 }, 'Monday 07:00 is as far back as it goes')
  assert.equal(autoscrollBy(WINDOW, back, { left: 5, top: 5, maxLeft: 500, maxTop: 500 }).dx, -5)
})
