// The editor's store: what is selected, and where the keyboard is
// (spec: .scratch/picasso-editing-foundation/, ticket 03).
//
// Driven the way the shell drives it — a click, then arrow presses — and
// asserted on the state that comes out, never on markup: the ring, the glow
// and the pointer arithmetic are the DOM adapter's, verified by eye in a
// browser (spec, Testing Decisions). What is here is the part that has to be
// right whatever the markup: that ↓ through a meal does not lose the Track it
// came from, and that show mode does nothing at all.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { hideTrack, removeDay, touchModified } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

/**
 * A three-Day camp with one of everything the arrows have an opinion about:
 * a meal covering a whole Day, something before and after it on two
 * different timelines, a Day whose first two timelines are empty, and a Day
 * at the far end of the board.
 *
 * Columns, left to right:
 *
 *   0 Lynx      1 Grizzlis   2 Pinsons    (Day 1)
 *   3 Lynx      4 Grizzlis   5 Pinsons    (Day 2)
 *   6 Lynx      7 Grizzlis   8 Pinsons    (Day 3)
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
  // Day 1: two timelines busy around a common meal, one evening on a third
  put('montage', { dayId: day1, trackId: lynx, start: '09:00', end: '10:30', label: 'Montage du camp' })
  put('bois', { dayId: day1, trackId: grizzlis, start: '10:00', end: '11:00', label: 'Corvée de bois' })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('jeu', { dayId: day1, trackId: lynx, start: '14:00', end: '15:30', label: 'Grand jeu' })
  put('cuisine', { dayId: day1, trackId: grizzlis, start: '16:00', end: '17:00', label: 'Préparation du feu' })
  put('veillee', { dayId: day1, trackId: pinsons, start: '20:00', end: '21:00', label: 'Veillée des étoiles' })
  // Day 2: nothing on the first two timelines — two columns to skip
  put('marche', { dayId: day2, trackId: pinsons, start: '09:30', end: '11:30', label: 'Marche au col' })
  // Day 3: one activity, at the far right of the board
  put('rangement', { dayId: day3, trackId: lynx, start: '10:00', end: '11:00', label: 'Rangement' })
  return { doc, id, days: { day1, day2, day3 }, tracks: { lynx, grizzlis, pinsons } }
}

/** The column index of one Day's Track, as the board lays the camp out. */
const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** A store on `doc`, already in edit mode — where everything below happens. */
const editing = (doc: PlanningDoc) => createStore(doc, 'edit')

test('clicking an activity selects it, and clicking empty grid lets go of it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  assert.deepEqual(store.selection.ids, [], 'a planning opens with nothing selected')

  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.deepEqual(store.selection.ids, [id.montage])

  store.clickBoard({ activityId: null, column: columnOf(doc, days.day1, tracks.grizzlis) })
  assert.deepEqual(store.selection.ids, [], 'a click on the grid itself deselects')
})

test('the selection is a list of identifiers, even while only one is ever in it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.jeu, column: columnOf(doc, days.day1, tracks.lynx) })
  // multi-selection is later a change to the interface, not to this store
  // (notes 10), which is only true if the shape is a list from the start
  assert.ok(Array.isArray(store.selection.ids))
  assert.equal(store.selection.ids.length, 1)
})

test('a click puts the keyboard in the column it landed in, a common activity included', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)

  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })

  // the meal covers all three timelines: which one the arrows are left on is
  // the column the pointer was in, and nothing else can say it (notes 44b)
  store.clickBoard({ activityId: id.repas, column: columnOf(doc, days.day1, tracks.pinsons) })
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.pinsons })

  // and clicking the grid moves the cursor too: the reader did click somewhere
  store.clickBoard({ activityId: null, column: columnOf(doc, days.day2, tracks.grizzlis) })
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.grizzlis })
})

test('up and down walk the activities of the cursor’s column in time order, the Day’s common ones included', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })

  // 09:00 montage → 12:00 repas (a band, on no timeline at all) → 14:00 jeu
  assert.equal(store.walk('down'), true, 'the editor takes the key')
  assert.deepEqual(store.selection.ids, [id.repas])
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.jeu])
  // nothing later on this timeline: the selection stays where it is
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.jeu])

  store.walk('up')
  assert.deepEqual(store.selection.ids, [id.repas])
  store.walk('up')
  assert.deepEqual(store.selection.ids, [id.montage])
  store.walk('up')
  assert.deepEqual(store.selection.ids, [id.montage], 'nothing earlier: it stays')
})

test('after a common activity, the next arrow continues on the timeline the cursor was on', () => {
  const { doc, id, days, tracks } = fixture()
  const { day1 } = days

  // the same meal, reached from two different timelines, continues onto two
  // different activities — which is the whole reason the cursor exists
  const fromLynx = editing(doc)
  fromLynx.clickBoard({ activityId: id.montage, column: columnOf(doc, day1, tracks.lynx) })
  fromLynx.walk('down')
  assert.deepEqual(fromLynx.selection.ids, [id.repas])
  assert.deepEqual(fromLynx.selection.cursor, { dayId: day1, trackId: tracks.lynx }, 'up and down never move the cursor')
  fromLynx.walk('down')
  assert.deepEqual(fromLynx.selection.ids, [id.jeu], 'the Lynx timeline, where the walk came from')

  const fromGrizzlis = editing(doc)
  fromGrizzlis.clickBoard({ activityId: id.bois, column: columnOf(doc, day1, tracks.grizzlis) })
  fromGrizzlis.walk('down')
  assert.deepEqual(fromGrizzlis.selection.ids, [id.repas])
  fromGrizzlis.walk('down')
  assert.deepEqual(fromGrizzlis.selection.ids, [id.cuisine], 'the Grizzlis timeline, where that walk came from')
})

test('the same common activity is reachable from each of the timelines it covers', () => {
  const { doc, id, days, tracks } = fixture()
  const { day1 } = days
  for (const [trackId, before] of [
    [tracks.lynx, id.montage],
    [tracks.grizzlis, id.bois],
  ] as const) {
    const store = editing(doc)
    store.clickBoard({ activityId: before, column: columnOf(doc, day1, trackId) })
    store.walk('down')
    assert.deepEqual(store.selection.ids, [id.repas], 'the meal is on every timeline’s path')
    // and walking back out of it returns to that timeline's own activity
    store.walk('up')
    assert.deepEqual(store.selection.ids, [before])
  }
  // including from a timeline where it is the first thing of the Day: the
  // Pinsons have nothing before the meal, so it is where a click lands and ↑
  // leads nowhere
  const pinsons = editing(doc)
  pinsons.clickBoard({ activityId: id.repas, column: columnOf(doc, day1, tracks.pinsons) })
  pinsons.walk('up')
  assert.deepEqual(pinsons.selection.ids, [id.repas])
  pinsons.walk('down')
  assert.deepEqual(pinsons.selection.ids, [id.veillee], 'the Pinsons’ own evening')
})

test('left and right take the next column at the nearest time, skip the empty ones and cross into the next Day', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })

  // 09:00 on the Lynx timeline → the Grizzlis' 10:00, nearer than the 12:00 meal
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.bois])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.grizzlis }, 'left and right move the cursor')

  // 10:00 on the Grizzlis timeline → the Pinsons' column, where the meal
  // (12:00) is nearer than the evening (20:00)
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.pinsons })

  // past Day 2's two empty columns, into the only thing it shows
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.marche])
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.pinsons }, 'a Day further along')

  // and on into Day 3 — Monday to Thursday, without the mouse
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.rangement])
  assert.deepEqual(store.selection.cursor, { dayId: days.day3, trackId: tracks.lynx })

  // the board ends here: Day 3's other two columns are empty
  assert.equal(store.walk('right'), true, 'the key is still the editor’s')
  assert.deepEqual(store.selection.ids, [id.rangement], 'the selection stays at the edge')
  assert.deepEqual(store.selection.cursor, { dayId: days.day3, trackId: tracks.lynx }, 'and so does the cursor')
})

test('at the board’s left edge the selection stays where it is', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.walk('left')
  assert.deepEqual(store.selection.ids, [id.montage])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
})

test('the arrows reach what is on the board, and never what is drawn nowhere', () => {
  const { doc, id, days, tracks } = fixture()
  // the Grizzlis' Day-1 timeline hidden: its wood detail is kept in the
  // document and drawn nowhere, so no walk may land on it
  const hidden = hideTrack(doc, days.day1, tracks.grizzlis)
  const store = editing(hidden)
  store.clickBoard({ activityId: id.montage, column: columnOf(hidden, days.day1, tracks.lynx) })
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.repas], 'the Pinsons’ column, the hidden one skipped')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.pinsons })
})

test('nothing is selectable and no arrow does anything in show mode', () => {
  const { doc, id, days, tracks } = fixture()
  const store = createStore(doc, 'show')
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.deepEqual(store.selection.ids, [], 'show mode has nothing selectable')
  assert.equal(store.selection.cursor, null, 'and nowhere for a keyboard to be')
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    assert.equal(store.walk(direction), false, `${direction} belongs to the board’s scrollbar in show mode`)
    assert.deepEqual(store.selection.ids, [])
  }
})

test('going back to show mode lets go of the selection, and the ring with it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.setMode('show')
  assert.deepEqual(store.selection.ids, [], 'show mode shows no ring because it holds no selection')
  assert.equal(store.walk('down'), false)
  // and edit mode starts from nothing again rather than from a stale ring
  store.setMode('edit')
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.walk('down'), false, 'nothing selected: the arrows are not ours')
})

test('with nothing selected the arrows are left to the board', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  assert.equal(store.walk('down'), false, 'a planning just opened')
  // and again after letting go of a selection, cursor or no cursor
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.clickBoard({ activityId: null, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.equal(store.walk('down'), false)
})

test('the selection outlives a repaint, because the board never holds it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.jeu, column: columnOf(doc, days.day1, tracks.lynx) })

  // a save hands back the same planning with a new modification stamp, which
  // is a new document object and therefore a repaint
  store.markSaved(touchModified(store.doc, '2026-07-14T09:30:00.000Z'))
  assert.deepEqual(store.selection.ids, [id.jeu], 'still selected after the document was replaced')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
  // and it is still a selection the arrows can walk from
  store.walk('up')
  assert.deepEqual(store.selection.ids, [id.repas])
})

test('a selected activity that the document no longer has stops being selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.rangement, column: columnOf(doc, days.day3, tracks.lynx) })
  store.markSaved(removeDay(store.doc, days.day3))
  assert.deepEqual(store.selection.ids, [], 'a selection never names an activity that is gone')
  assert.equal(store.walk('down'), false)
})

test('the document is a value the store replaces, never one it changes', () => {
  const { doc, id, days, tracks } = fixture()
  const before = JSON.stringify(doc)
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.walk('down')
  store.walk('right')
  store.setMode('show')
  assert.equal(JSON.stringify(store.doc), before, 'selecting changed the planning')
  assert.equal(store.doc, doc, 'and nothing replaced it either: nothing here edits yet')
})

test('an identifier the document does not know is not a selection', () => {
  const { doc, days, tracks } = fixture()
  const store = editing(doc)
  // a box left over from a stale paint, a hand-edited file: the cursor still
  // moves, because the reader did click somewhere
  store.clickBoard({ activityId: 'no-such-activity', column: columnOf(doc, days.day1, tracks.lynx) })
  assert.deepEqual(store.selection.ids, [])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
})

test('subscribers hear about a change, and only about a change', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  let heard = 0
  const stop = store.subscribe(() => { heard += 1 })

  const column = columnOf(doc, days.day1, tracks.lynx)
  store.clickBoard({ activityId: id.montage, column })
  assert.equal(heard, 1)
  // the same click again: nothing moved, so nothing is repainted
  store.clickBoard({ activityId: id.montage, column })
  assert.equal(heard, 1, 'a click that changes nothing must not repaint the board')
  store.walk('down')
  assert.equal(heard, 2)
  // the far edge: a key we take, but nothing to say
  store.walk('left')
  store.walk('left')
  assert.equal(heard, 2, 'an arrow with nowhere to go changes nothing')
  store.setMode('show')
  assert.equal(heard, 3)
  stop()
  store.setMode('edit')
  assert.equal(heard, 3, 'a listener that unsubscribed hears nothing more')
})

test('a planning with no column at all leaves the keyboard nowhere, and says so', () => {
  // every Track hidden on the only Day: there is no column to click in and
  // nothing drawn, which must be a quiet nothing rather than a crash
  let doc = camp(1, ['Lynx'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  const store = editing(doc)
  store.clickBoard({ activityId: null, column: null })
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.selection.cursor, null)
  assert.equal(store.walk('right'), false)
})

test('right does not creep backwards in time: an activity that ENDS where the walk starts is not covering it', () => {
  // Found at the keyboard, not by reasoning. Decision 43 says ←/→ take the
  // activity nearest in time "ties to the earlier", and read literally that
  // walked diagonally backwards across the afternoon: from a 15:30 goûter →
  // landed on a rodéo that had run 13:30–15:30, then on something earlier
  // still. Two things were wrong. An activity ending at 15:30 was read as
  // COVERING 15:30 — intervals are half-open everywhere else in the model —
  // and once several boxes are all nominally zero minutes away, "the earlier
  // one" picks the one furthest back rather than the one at the same time.
  let doc = camp(2, ['Lynx', 'Grizzlis', 'Pinsons'])
  const [day1] = doc.days.map((d) => d.id)
  const [lynx, grizzlis, pinsons] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('gouter', { dayId: day1, trackId: lynx, start: '15:30', end: '16:00', label: 'Goûter' })
  // the trap: it ends exactly when the goûter begins, and it is long
  put('rodeo', { dayId: day1, trackId: grizzlis, start: '13:30', end: '15:30', label: 'Grand jeu de l’Ouest' })
  put('atelier', { dayId: day1, trackId: grizzlis, start: '15:30', end: '16:30', label: 'Atelier cuir' })
  put('sieste', { dayId: day1, trackId: pinsons, start: '14:00', end: '15:00', label: 'Temps calme' })
  put('veillee', { dayId: day1, trackId: pinsons, start: '20:00', end: '21:00', label: 'Veillée' })

  const store = editing(doc)
  store.clickBoard({ activityId: id.gouter, column: columnOf(doc, day1, lynx) })

  // the one at the same time, not the long one that stopped there
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.atelier], 'the arrows must hold their time position')

  // and the earlier activity still wins when it is genuinely the nearest:
  // from 15:30 the Pinsons' 14:00–15:00 is half an hour away, the 20:00
  // veillée four and a half
  store.walk('right')
  assert.deepEqual(store.selection.ids, [id.sieste], 'nearest still means nearest')
})

// ── The head and the anchor ──
//
// Added with the gesture's subject (spec:
// .scratch/picasso-create-resize-select/, ticket 01). Nothing in the
// interface puts more than one activity in the selection yet, so what is
// asserted here is only that the two are MAINTAINED — a range to grow from
// and a head to collapse to. Ticket 06 is where they start to matter.

test('the selection remembers the activity last chosen, and where a range would start', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  assert.equal(store.selection.headId, null, 'a planning opens with no head')
  assert.equal(store.selection.anchorId, null)

  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.equal(store.selection.headId, id.montage, 'a click is both the head and the anchor')
  assert.equal(store.selection.anchorId, id.montage)

  // a click on the grid lets go of everything, the head included: there is
  // nothing left to collapse to and nothing left to grow a range from
  store.clickBoard({ activityId: null, column: columnOf(doc, days.day1, tracks.grizzlis) })
  assert.equal(store.selection.headId, null)
  assert.equal(store.selection.anchorId, null)
})

test('an arrow moves the head, which with one activity selected is that activity', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.equal(store.selection.headId, id.repas, 'the walk carries the head with it')
  // and the anchor with it: a bare arrow is where a range would start from
  // next, so leaving the anchor behind would grow a range nobody asked for
  assert.equal(store.selection.anchorId, id.repas)
})

test('a move carries the head rather than leaving it on the activity’s old place', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.moveSelection('down')
  assert.deepEqual(store.selection.ids, [id.montage])
  assert.equal(store.selection.headId, id.montage, 'the activity moved; it is still the head')
})

test('going back to show mode lets go of the head and the anchor too', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.setMode('show')
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.selection.headId, null, 'show mode has nothing selected, so it has no head')
  assert.equal(store.selection.anchorId, null)
  // the cursor stays: it is where this reader's keyboard was, and nothing
  // about it is visible
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
})

test('an activity the document no longer has stops being the head', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.rangement, column: columnOf(doc, days.day3, tracks.lynx) })
  store.markSaved(removeDay(store.doc, days.day3))
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.selection.headId, null, 'a head never names an activity that is gone')
  assert.equal(store.selection.anchorId, null)
})

test('undo restores the head and the anchor with the rest of the selection', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.montage, column: columnOf(doc, days.day1, tracks.lynx) })
  store.moveSelection('down')
  store.clickBoard({ activityId: id.veillee, column: columnOf(doc, days.day1, tracks.pinsons) })
  assert.equal(store.selection.headId, id.veillee)

  store.undo()
  assert.equal(store.selection.headId, id.montage, 'undo puts the reader back looking at what changed back')
  assert.equal(store.selection.anchorId, id.montage)
})
