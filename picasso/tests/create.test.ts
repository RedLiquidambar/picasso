// Creating an activity: pulling one out of empty grid with the pointer, and
// putting one after another with `N`
// (spec: .scratch/picasso-create-resize-select/, ticket 05).
//
// Driven at the store, the way the DOM adapter drives it — a subject, a few
// points, a commit — and asserted on the DOCUMENT that comes out, on what is
// selected afterwards, on the dirty position and on what undo restores.
// Nothing here reaches into the geometry or the gesture machine: a create's
// span, its column and its band-or-not are reachable through the gesture
// that uses them, and testing them apart would freeze an API nothing else
// needs (spec, Testing Decisions).
//
// The new activity is never named by its id: the model mints that itself
// (notes 86), so every assertion here finds "the activity that was not there
// before".

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { BoardMetrics, EditorStore } from '../src/store.ts'
import { minutesOf } from '../src/board/clock.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { hideTrack } from '../src/model.ts'
import type { Activity, PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

/** A screen's measurements: 7rem columns at a 16px root, and the board's
 *  1.2 pixels per minute. */
const METRICS: BoardMetrics = { originX: 0, originY: 0, colWidth: 112, pxPerMinute: 1.2 }
/** One 15-minute step of the default grid, in pixels. */
const STEP_PX = 15 * METRICS.pxPerMinute
const NO_MODS = { copy: false }

/**
 * Three Days of three timelines, 07:00–23:00 in 15-minute steps. Day 1
 * carries a wide game on the Hiboux timeline and a meal across the whole
 * Day; Day 3 hides two of its three Tracks, so it is ONE column wide — which
 * is the Day a full-width drag must not turn into a band.
 *
 * Columns: 0-2 Day 1, 3-5 Day 2, 6 Day 3 (Marmottes alone).
 */
function fixture() {
  let doc = camp(3, ['Hiboux', 'Marmottes', 'Bouquetins'])
  const [day1, day2, day3] = doc.days.map((d) => d.id)
  const [hiboux, marmottes, bouquetins] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('jeu', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Grand jeu des bois' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  doc = hideTrack(doc, day3, hiboux)
  doc = hideTrack(doc, day3, bouquetins)
  return { doc, id, days: { day1, day2, day3 }, tracks: { hiboux, marmottes, bouquetins } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** A press in column `index` at `time`, as the adapter reads one off the
 *  board: the spot it finds there, and the point in the board's own content
 *  space that produced it. The press is at the column's middle, which is
 *  where a hand that means one timeline puts it. */
function press(doc: PlanningDoc, index: number, time: string) {
  const layout = layoutBoard(doc, SHOW)
  const column = layout.columns[index]
  assert.ok(column, `the board has no column ${index}`)
  const minutes = minutesOf(time)
  return {
    spot: { column: index, dayId: column.dayId, trackId: column.trackId, minutes },
    at: {
      x: (index + 0.5) * METRICS.colWidth,
      y: (minutes - minutesOf(layout.startTime)) * METRICS.pxPerMinute,
    },
  }
}

/** A store in edit mode holding a create that started on empty grid — the
 *  press having deselected and moved the cursor first, exactly as the
 *  adapter does it. */
function pressing(doc: PlanningDoc, index: number, time: string): { store: EditorStore; at: { x: number; y: number } } {
  const { spot, at } = press(doc, index, time)
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: null, column: index })
  assert.equal(store.beginGesture({ kind: 'create', spot }, METRICS, at), true, 'the create did not start')
  return { store, at }
}

/** Pull by `dx, dy` pixels from the press and let go — in three points, the
 *  way a hand would. */
function pullBy(store: EditorStore, at: { x: number; y: number }, dx: number, dy: number): void {
  for (const part of [1 / 3, 2 / 3, 1]) {
    store.pointerAt({ x: at.x + dx * part, y: at.y + dy * part }, NO_MODS)
  }
  store.commitGesture()
}

/** The whole gesture: press in a column, pull, drop. */
function createBy(doc: PlanningDoc, index: number, time: string, dx: number, dy: number): EditorStore {
  const { store, at } = pressing(doc, index, time)
  pullBy(store, at, dx, dy)
  return store
}

/** The activity the store has that the document it started from did not —
 *  which is how anything here names what was just created. */
function created(before: PlanningDoc, store: EditorStore): Activity {
  const had = new Set(before.activities.map((a) => a.id))
  const fresh = store.doc.activities.filter((a) => !had.has(a.id))
  assert.equal(fresh.length, 1, 'exactly one activity should have been created')
  return fresh[0]
}

/** Nothing was created at all. */
function createdNothing(before: PlanningDoc, store: EditorStore): void {
  assert.deepEqual(store.doc.activities, before.activities, 'the planning gained or lost an activity')
}

test('a drag on empty grid creates an activity where it was pulled', () => {
  const { doc, days, tracks } = fixture()
  const store = createBy(doc, columnOf(doc, days.day2, tracks.marmottes), '14:00', 0, 6 * STEP_PX)
  const made = created(doc, store)
  assert.deepEqual([made.start, made.end], ['14:00', '15:30'])
  assert.equal(made.dayId, days.day2)
  assert.equal(made.trackId, tracks.marmottes)
})

test('a drag upward creates the same activity as a drag downward', () => {
  const { doc, days, tracks } = fixture()
  const column = columnOf(doc, days.day2, tracks.marmottes)
  const down = created(doc, createBy(doc, column, '14:00', 0, 6 * STEP_PX))
  const up = created(doc, createBy(doc, column, '15:30', 0, -6 * STEP_PX))
  assert.deepEqual([up.start, up.end], [down.start, down.end], 'whichever end the hand started at')
  assert.equal(up.trackId, down.trackId)
})

test('the column is the one pressed on, not the one released over', () => {
  const { doc, days, tracks } = fixture()
  // a hand pulling down three hundred pixels drifts a column and a half
  // sideways: the activity stays on the timeline it was pressed on (notes
  // 100). Short of the far column's centre, so this is not the band case.
  const store = createBy(doc, columnOf(doc, days.day1, tracks.hiboux), '15:00', 1.5 * METRICS.colWidth, 300)
  const made = created(doc, store)
  assert.equal(made.trackId, tracks.hiboux, 'not the patrol next door')
  assert.equal(made.dayId, days.day1, 'nor the Day next door')
})

test('a drag across the centres of a Day’s first and last columns creates a common activity', () => {
  const { doc, days, tracks } = fixture()
  const first = columnOf(doc, days.day1, tracks.hiboux)
  const { store, at } = pressing(doc, first, '12:00')
  // two columns to the right is the centre of the Day's last column
  pullBy(store, at, 2 * METRICS.colWidth, 4 * STEP_PX)
  const made = created(doc, store)
  assert.equal(made.trackId, undefined, 'a band has no Track at all')
  assert.equal(made.dayId, days.day1)
  assert.deepEqual([made.start, made.end], ['12:00', '13:00'])
})

test('a drag that stops short of the far column’s centre stays on its own timeline', () => {
  const { doc, days, tracks } = fixture()
  const first = columnOf(doc, days.day1, tracks.hiboux)
  const { store, at } = pressing(doc, first, '12:00')
  // one pixel short of the last column's centre: edges are not the rule,
  // centres are
  pullBy(store, at, 2 * METRICS.colWidth - 1, 4 * STEP_PX)
  assert.equal(created(doc, store).trackId, tracks.hiboux)
})

test('a Day showing one Track creates an ordinary activity however wide the drag', () => {
  const { doc, days, tracks } = fixture()
  // Day 3 shows Marmottes alone, so its whole width IS that column: a band
  // there would be indistinguishable from a Track activity (notes 103)
  const only = columnOf(doc, days.day3, tracks.marmottes)
  const store = createBy(doc, only, '09:00', 3 * METRICS.colWidth, 4 * STEP_PX)
  const made = created(doc, store)
  assert.equal(made.trackId, tracks.marmottes, 'it lands on the Track, and is promoted visibly later')
  assert.equal(made.dayId, days.day3)
})

test('the span is snapped to the planning’s step, and a tiny drag gives one slot', () => {
  const { doc, days, tracks } = fixture()
  const column = columnOf(doc, days.day2, tracks.marmottes)
  // a hand that stops between two lines: both ends go to the nearest
  const loose = created(doc, createBy(doc, column, '14:04', 0, 70 * METRICS.pxPerMinute))
  assert.deepEqual([loose.start, loose.end], ['14:00', '15:15'])
  // just past the threshold, nowhere near a whole slot: one slot, not a
  // three-minute activity (notes 19)
  const tiny = created(doc, createBy(doc, column, '14:00', 0, 9))
  assert.deepEqual([tiny.start, tiny.end], ['14:00', '14:15'])
})

test('a create at the grid’s end is shortened to fit', () => {
  const { doc, days, tracks } = fixture()
  const column = columnOf(doc, days.day2, tracks.marmottes)
  // pulled far past the last hour: the end of the day is a wall, and the
  // activity stops at it rather than being refused (notes 23)
  const long = created(doc, createBy(doc, column, '22:00', 0, 600))
  assert.deepEqual([long.start, long.end], ['22:00', '23:00'])
  // pressed ON the last line with nowhere left to pull: one slot against
  // the wall, which is the minimum duration winning over it (notes 19)
  const squeezed = created(doc, createBy(doc, column, '23:00', 0, 100))
  assert.deepEqual([squeezed.start, squeezed.end], ['22:45', '23:00'])
})

test('a create overlapping an activity already there succeeds', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createBy(doc, columnOf(doc, days.day1, tracks.hiboux), '09:30', 0, 4 * STEP_PX)
  const made = created(doc, store)
  assert.deepEqual([made.start, made.end], ['09:30', '10:30'])
  const game = store.doc.activities.find((a) => a.id === id.jeu)
  assert.deepEqual([game?.start, game?.end], ['09:00', '10:30'], 'the game it overlaps is untouched')
})

test('a press on empty grid that does not travel deselects and creates nothing', () => {
  const { doc, id, days, tracks } = fixture()
  // something selected first, so that the deselection is visible
  const store = createStore(doc, 'edit')
  const column = columnOf(doc, days.day1, tracks.hiboux)
  store.clickBoard({ activityId: id.jeu, column })
  assert.deepEqual(store.selection.ids, [id.jeu])

  const { spot, at } = press(doc, column, '15:00')
  store.clickBoard({ activityId: null, column })
  store.beginGesture({ kind: 'create', spot }, METRICS, at)
  // four pixels: under the eight that tell a drag from a click (notes 29)
  store.pointerAt({ x: at.x, y: at.y + 4 }, NO_MODS)
  store.commitGesture()
  createdNothing(doc, store)
  assert.deepEqual(store.selection.ids, [], 'a click to let go is still a deselection')
  assert.equal(store.dirty, false, 'and no edit at all')
})

test('a create lands selected, with the cursor on its column, as one undo entry', () => {
  const { doc, days, tracks } = fixture()
  const store = createBy(doc, columnOf(doc, days.day2, tracks.bouquetins), '16:00', 0, 4 * STEP_PX)
  const made = created(doc, store)
  store.commitEditor() // the card the create opened (ticket 07)
  assert.deepEqual(store.selection.ids, [made.id])
  assert.deepEqual(store.selection.headId, made.id)
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.bouquetins })
  assert.equal(store.dirty, true)
  assert.equal(store.canUndo, true)

  assert.equal(store.undo(), true)
  createdNothing(doc, store)
  assert.equal(store.canUndo, false, 'one gesture, one undo entry')
  assert.deepEqual(store.selection.ids, [], 'and the selection the press left behind')
  assert.equal(store.dirty, false)
  // and forward again, with the same activity
  assert.equal(store.redo(), true)
  assert.deepEqual(store.doc.activities.map((a) => a.id), [...doc.activities.map((a) => a.id), made.id])
})

test('a band created by drag puts the cursor on the column pressed on', () => {
  const { doc, days, tracks } = fixture()
  // a band sits in no column of its own, so the cursor stays where the hand
  // was — which is what the next arrow walks from
  const { store, at } = pressing(doc, columnOf(doc, days.day2, tracks.hiboux), '12:00')
  pullBy(store, at, 2 * METRICS.colWidth, 4 * STEP_PX)
  assert.equal(created(doc, store).trackId, undefined)
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.hiboux })
})

test('a created activity arrives bare, from both paths', () => {
  const { doc, id, days, tracks } = fixture()
  const pulled = created(doc, createBy(doc, columnOf(doc, days.day1, tracks.hiboux), '15:00', 0, 4 * STEP_PX))
  const typed = createStore(doc, 'edit')
  typed.clickBoard({ activityId: id.jeu, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(typed.createAfterSelection(), true)
  for (const made of [pulled, created(doc, typed)]) {
    assert.equal(made.label, '', 'no name — and no translated placeholder in the file either')
    assert.equal(made.categoryId, undefined, 'no Category: a colour must not say something false')
    assert.equal(made.responsibleIds, undefined)
    assert.equal(made.teamIds, undefined)
  }
})

test('`N` puts a one-hour activity after the selected one, on its Track', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.jeu, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(store.createAfterSelection(), true)
  const made = created(doc, store)
  // the game ends at 10:30, so the new one runs from there
  assert.deepEqual([made.start, made.end], ['10:30', '11:30'])
  assert.equal(made.trackId, tracks.hiboux)
  assert.equal(made.dayId, days.day1)
  assert.equal(store.dirty, true)
})

test('`N` twice in a row chains down the Track', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.jeu, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(store.createAfterSelection(), true)
  store.commitEditor() // Enter on the card the first `N` opened (ticket 07)
  assert.equal(store.createAfterSelection(), true)
  store.commitEditor()
  const had = new Set(doc.activities.map((a) => a.id))
  const made = store.doc.activities.filter((a) => !had.has(a.id))
  assert.equal(made.length, 2)
  assert.deepEqual(made.map((a) => [a.start, a.end]), [['10:30', '11:30'], ['11:30', '12:30']])
  assert.deepEqual(made.map((a) => a.trackId), [tracks.hiboux, tracks.hiboux])
  // two presses, two undo entries
  assert.equal(store.undo(), true)
  assert.equal(store.doc.activities.length, doc.activities.length + 1)
})

test('`N` after a common activity makes another common activity', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.repas, column: columnOf(doc, days.day1, tracks.hiboux) })
  assert.equal(store.createAfterSelection(), true)
  const made = created(doc, store)
  assert.equal(made.trackId, undefined, 'a band’s "after" is still the whole Day')
  assert.deepEqual([made.start, made.end], ['13:00', '14:00'])
})

test('`N` with nothing selected does nothing at all', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.createAfterSelection(), false)
  createdNothing(doc, store)
  assert.equal(store.dirty, false, 'guessing a Day, a Track and an hour is not an edit')
})

test('`N` is inert in show mode, and at the grid’s last line', () => {
  const { doc, days, tracks } = fixture()
  const reading = createStore(doc, 'show')
  assert.equal(reading.createAfterSelection(), false)
  createdNothing(doc, reading)

  // an activity ending on the grid's last line has no "after" to be put in
  const [withEvening, evening] = place(doc, {
    dayId: days.day1, trackId: tracks.bouquetins, start: '21:00', end: '23:00', label: 'Veillée aux flambeaux',
  })
  const store = createStore(withEvening, 'edit')
  store.clickBoard({ activityId: evening, column: columnOf(withEvening, days.day1, tracks.bouquetins) })
  assert.equal(store.createAfterSelection(), false)
  createdNothing(withEvening, store)
  assert.equal(store.dirty, false)
  // whereas one ending a slot earlier gets the slot that is left
  const [withTea, tea] = place(doc, {
    dayId: days.day1, trackId: tracks.bouquetins, start: '21:00', end: '22:45', label: 'Thé de minuit',
  })
  const shortened = createStore(withTea, 'edit')
  shortened.clickBoard({ activityId: tea, column: columnOf(withTea, days.day1, tracks.bouquetins) })
  assert.equal(shortened.createAfterSelection(), true)
  const made = created(withTea, shortened)
  assert.deepEqual([made.start, made.end], ['22:45', '23:00'], 'shortened to fit, not refused')
})

test('a create in flight is described before it is dropped, and abandoning it writes nothing', () => {
  const { doc, days, tracks } = fixture()
  const { store, at } = pressing(doc, columnOf(doc, days.day1, tracks.marmottes), '09:00')
  store.pointerAt({ x: at.x, y: at.y + 8 * STEP_PX }, NO_MODS)
  const shown = store.preview
  assert.ok(shown?.kind === 'create', 'a create should be in flight')
  assert.equal(shown.crossedThreshold, true)
  assert.deepEqual([shown.landing.start, shown.landing.end], ['09:00', '11:00'])
  assert.equal(shown.landing.trackId, tracks.marmottes)
  // the outline says the same thing in the board's own units
  assert.deepEqual(
    [shown.outline.column, shown.outline.span, shown.outline.heightMinutes],
    [columnOf(doc, days.day1, tracks.marmottes), 1, 120],
  )
  store.cancelGesture()
  createdNothing(doc, store)
  assert.equal(store.dirty, false)
  assert.equal(store.preview, null)
})
