// The first edit: moving an activity with the keyboard, undoing it, and
// knowing whether the file has the work yet
// (spec: .scratch/picasso-editing-foundation/, ticket 04).
//
// Driven at the store, the way the shell drives it — a selection, then `D`
// and an arrow — and asserted on the DOCUMENT that comes out, on what undo
// restores and on the dirty position. The shell's half (which key is held,
// the bar's wording, the unload guard) is a browser's to show; what is here
// is everything that has to be true whatever the markup, and in particular
// that nothing is ever written into a document.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import {
  addCategory, addResponsible, addTeam, hideTrack, touchModified, validatePlanning,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, last, place } from './board-fixtures.ts'

/**
 * A three-Day camp whose first Day carries a workshop with a Category, a
 * Responsible and a Team on it — the references a move must bring along —
 * plus a meal across the whole Day, and an evening that already touches the
 * grid's last hour.
 *
 * Columns: 0-2 Day 1 (Lynx, Grizzlis, Pinsons), 3-5 Day 2, 6-8 Day 3.
 * The grid is the default 07:00–23:00 in 15-minute steps.
 */
function fixture() {
  let doc = camp(3, ['Lynx', 'Grizzlis', 'Pinsons'])
  const [day1, day2, day3] = doc.days.map((d) => d.id)
  const [lynx, grizzlis, pinsons] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'technique', name: 'Technique scoute', color: '#9ec7a8' })
  doc = addResponsible(doc, { abbrev: 'MaB', name: 'Marthe Aubry' })
  const responsibleId = last(doc.responsibles).id
  doc = addTeam(doc, { name: 'Castors' })
  const teamId = last(doc.teams).id

  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('noeuds', {
    dayId: day1, trackId: lynx, start: '09:00', end: '10:30', label: 'Nœuds et brêlages',
    categoryId: 'technique', responsibleIds: [responsibleId], teamIds: [teamId],
  })
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('veillee', { dayId: day1, trackId: grizzlis, start: '21:45', end: '23:00', label: 'Veillée contes' })
  put('reveil', { dayId: day2, trackId: pinsons, start: '07:00', end: '07:30', label: 'Réveil' })
  return {
    doc, id, responsibleId, teamId,
    days: { day1, day2, day3 },
    tracks: { lynx, grizzlis, pinsons },
  }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** The activity `id` as the store's planning now has it. */
const activityOf = (doc: PlanningDoc, id: string) => {
  const activity = doc.activities.find((a) => a.id === id)
  assert.ok(activity, `no activity ${id}`)
  return activity
}

/** A store in edit mode with `id` selected, in the column it is drawn in. */
function selecting(doc: PlanningDoc, id: string, dayId: string, trackId: string) {
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id, column: columnOf(doc, dayId, trackId) })
  return store
}

test('D and an arrow move the selected activity by one step of the planning’s own grid', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)

  assert.equal(store.moveSelection('down'), true, 'the editor takes the key')
  assert.deepEqual(
    { start: activityOf(store.doc, id.noeuds).start, end: activityOf(store.doc, id.noeuds).end },
    { start: '09:15', end: '10:45' },
    'one 15-minute step later, duration intact',
  )
  store.moveSelection('up')
  store.moveSelection('up')
  assert.equal(activityOf(store.doc, id.noeuds).start, '08:45', 'and back up, step by step')
})

test('a move keeps the activity’s duration, its identifier and everything it references', () => {
  const { doc, id, responsibleId, teamId, days, tracks } = fixture()
  const before = activityOf(doc, id.noeuds)
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  store.moveSelection('right')

  const after = activityOf(store.doc, id.noeuds)
  assert.equal(after.id, before.id, 'the same activity, not a lookalike')
  assert.equal(after.categoryId, 'technique')
  assert.deepEqual(after.responsibleIds, [responsibleId])
  assert.deepEqual(after.teamIds, [teamId])
  assert.equal(after.label, before.label)
  // 90 minutes before, 90 minutes after
  assert.equal(after.trackId, tracks.grizzlis, 'one column right, same Day')
  assert.equal(after.dayId, days.day1)
  assert.deepEqual([after.start, after.end], ['09:15', '10:45'])
})

test('left and right move one column, and on past the edge of a Day into the next', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('right')
  store.moveSelection('right')
  assert.equal(activityOf(store.doc, id.noeuds).trackId, tracks.pinsons, 'the Day’s last timeline')
  assert.equal(activityOf(store.doc, id.noeuds).dayId, days.day1)

  // the next column is the next Day's first: a rained-off hike reaches
  // Thursday without being recreated
  store.moveSelection('right')
  assert.equal(activityOf(store.doc, id.noeuds).dayId, days.day2)
  assert.equal(activityOf(store.doc, id.noeuds).trackId, tracks.lynx)
  // and back the way it came
  store.moveSelection('left')
  assert.equal(activityOf(store.doc, id.noeuds).dayId, days.day1)
  assert.equal(activityOf(store.doc, id.noeuds).trackId, tracks.pinsons)
})

test('the keyboard follows the activity, so the arrows still walk from where it now is', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('right')
  assert.deepEqual(store.selection.ids, [id.noeuds], 'what moved is still what is selected')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.grizzlis })
  // which is what makes the next bare arrow mean something: the meal is on
  // this column's path too
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.repas])
})

test('a move that would pass the grid’s last hour stops there, duration intact', () => {
  const { doc, id, days, tracks } = fixture()
  // 21:45–23:00 already ends on the grid's last line
  const store = selecting(doc, id.veillee, days.day1, tracks.grizzlis)
  assert.equal(store.moveSelection('down'), true, 'the key is taken at the wall')
  const after = activityOf(store.doc, id.veillee)
  assert.deepEqual([after.start, after.end], ['21:45', '23:00'], 'the edge is a wall, not a trap')
  assert.equal(store.dirty, false, 'a move that moves nothing is not an edit')
})

test('a move that would pass the grid’s first hour stops there, duration intact', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.reveil, days.day2, tracks.pinsons)
  store.moveSelection('up')
  const after = activityOf(store.doc, id.reveil)
  assert.deepEqual([after.start, after.end], ['07:00', '07:30'])
  assert.equal(store.dirty, false)
})

test('a start the grid never drew is straightened onto it rather than carried along', () => {
  // a planning written by hand, or by another program: 09:07 with a
  // 15-minute step steps DOWN to 09:15 and up to 09:00, not to 09:22
  let doc = camp(1, ['Lynx'])
  const dayId = doc.days[0].id
  const trackId = doc.tracks[0].id
  const [next, id] = place(doc, { dayId, trackId, start: '09:07', end: '10:07', label: 'Atelier' })
  doc = next
  const down = selecting(doc, id, dayId, trackId)
  down.moveSelection('down')
  assert.deepEqual([activityOf(down.doc, id).start, activityOf(down.doc, id).end], ['09:15', '10:15'])
  const up = selecting(doc, id, dayId, trackId)
  up.moveSelection('up')
  assert.equal(activityOf(up.doc, id).start, '09:00')
})

test('an activity never lands on a timeline its Day hides', () => {
  const { doc, id, days, tracks } = fixture()
  // Day 1 shows Lynx and Pinsons only: one step right from the Lynx column
  // is the Pinsons column, never the hidden Grizzlis
  const hidden = hideTrack(doc, days.day1, tracks.grizzlis)
  const store = selecting(hidden, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('right')
  assert.equal(activityOf(store.doc, id.noeuds).trackId, tracks.pinsons)
  // and the hidden timeline is not reachable from the other side either
  store.moveSelection('left')
  assert.equal(activityOf(store.doc, id.noeuds).trackId, tracks.lynx)
})

test('a common activity moves from Day to Day, because it has no column of its own', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.repas, days.day1, tracks.pinsons)
  store.moveSelection('right')
  const after = activityOf(store.doc, id.repas)
  assert.equal(after.dayId, days.day2, 'the next Day, not the next timeline')
  assert.equal(after.trackId, undefined, 'and still common')
  assert.deepEqual([after.start, after.end], ['12:00', '13:00'])
  // the keyboard came with it, on the Track the reader was reading
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.pinsons })
  store.moveSelection('left')
  assert.equal(activityOf(store.doc, id.repas).dayId, days.day1)
})

test('at the board’s edge the activity stays where it is and the key is still taken', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.reveil, days.day2, tracks.pinsons)
  for (let i = 0; i < 4; i += 1) store.moveSelection('right')
  const after = activityOf(store.doc, id.reveil)
  assert.equal(after.dayId, days.day3, 'the last Day')
  assert.equal(after.trackId, tracks.pinsons, 'its last timeline')
  assert.equal(store.moveSelection('right'), true, 'the key is taken at the wall')
  assert.equal(activityOf(store.doc, id.reveil).trackId, tracks.pinsons)
})

test('nothing moves in show mode, and nothing moves with nothing selected', () => {
  const { doc, id, days, tracks } = fixture()
  const reading = createStore(doc, 'show')
  reading.clickBoard({ activityId: id.noeuds, column: columnOf(doc, days.day1, tracks.lynx) })
  assert.equal(reading.moveSelection('down'), false)
  assert.equal(reading.doc, doc, 'show mode changed the planning')

  const editing = createStore(doc, 'edit')
  assert.equal(editing.moveSelection('down'), false, 'nothing selected: the key is not ours')
  assert.equal(editing.doc, doc)
})

test('the planning is changed only through the model, and stays valid', () => {
  const { doc, id, days, tracks } = fixture()
  const opened = JSON.stringify(doc)
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  store.moveSelection('right')
  store.moveSelection('right')
  store.moveSelection('right')

  assert.equal(JSON.stringify(doc), opened, 'the document the store was handed was written into')
  assert.notEqual(store.doc, doc, 'and the one on screen is a different value')
  assert.deepEqual(
    validatePlanning(store.doc),
    { ok: true, problems: [] },
    'an edit produced a planning the format does not allow',
  )
})

test('nothing about the editor’s state reaches the document', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  store.undo()
  store.moveSelection('right')
  const written = JSON.stringify(store.doc)
  for (const word of ['selection', 'cursor', 'undo', 'redo', '"mode"', 'dirty']) {
    assert.ok(!written.includes(word), `a saved planning would carry ${word}`)
  }
})

test('one keypress is one undo entry, and undo puts back what was selected at the time', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  const where = () => {
    const a = activityOf(store.doc, id.noeuds)
    return [a.dayId, a.trackId, a.start].join(' ')
  }
  const opened = where()
  store.moveSelection('down')
  store.moveSelection('down')
  const twoSteps = where()

  assert.equal(store.undo(), true)
  assert.notEqual(where(), twoSteps, 'one press, one entry — not both at once')
  assert.equal(store.undo(), true)
  assert.equal(where(), opened, 'back where it started')
  assert.equal(store.undo(), false, 'undo stops at the moment the file was opened')

  // and the selection comes back with it: a reader undoing is looking at
  // the thing that changed back
  assert.deepEqual(store.selection.ids, [id.noeuds])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.lynx })
})

test('undo restores the selection as it was, not as it is now', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.repas, days.day1, tracks.grizzlis)
  store.moveSelection('right')
  // the meal is on Day 2 now, and so is the keyboard
  assert.deepEqual(store.selection.cursor, { dayId: days.day2, trackId: tracks.grizzlis })
  store.undo()
  assert.deepEqual(store.selection.ids, [id.repas])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.grizzlis }, 'the column it was moved from')
})

test('redo retraces the step, and a new edit after an undo discards the branch', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  assert.equal(activityOf(store.doc, id.noeuds).start, '09:15')
  store.undo()
  assert.equal(activityOf(store.doc, id.noeuds).start, '09:00')
  assert.equal(store.redo(), true)
  assert.equal(activityOf(store.doc, id.noeuds).start, '09:15')

  store.undo()
  store.moveSelection('right')
  assert.equal(store.canRedo, false, 'the branch that was undone is gone')
  assert.equal(store.redo(), false)
  assert.equal(activityOf(store.doc, id.noeuds).start, '09:00', 'and redo did not jump back onto it')
})

test('the undo stack is capped, and says so honestly once it has forgotten', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  // 111 real changes: down and up alternately, each one its own entry — an
  // odd number, so the planning does not end up back where it started and
  // "the oldest states were forgotten" can be told from "nothing happened"
  for (let i = 0; i < 111; i += 1) store.moveSelection(i % 2 === 0 ? 'down' : 'up')
  let undone = 0
  while (store.undo()) undone += 1
  assert.equal(undone, 100, 'a hundred steps back, and no more')
  assert.notEqual(activityOf(store.doc, id.noeuds).start, '09:00', 'the oldest states really were forgotten')
  // the state the file holds is one of the forgotten ones, so the document
  // can no longer be called clean — which is the truth, not a lie in either
  // direction
  assert.equal(store.dirty, true)
})

test('unsaved work is a position in the stack, not a flag', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  assert.equal(store.dirty, false, 'a file just opened has nothing unsaved')

  store.moveSelection('down')
  assert.equal(store.dirty, true)

  // saving stamps `modified`, so the saved document is never the one on
  // screen — which is exactly why this cannot be an identity comparison
  store.markSaved(touchModified(store.doc, '2026-07-14T10:00:00.000Z'))
  assert.equal(store.dirty, false, 'the file has the work now')

  store.moveSelection('down')
  assert.equal(store.dirty, true)
  store.undo()
  assert.equal(store.dirty, false, 'undone back to what was saved: honestly clean')
  store.redo()
  assert.equal(store.dirty, true)
  // and back past the save point, which is work the file has that the screen
  // no longer shows
  store.undo()
  store.undo()
  assert.equal(store.dirty, true)
})

test('a saved state undone away and written over can never be called clean again', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  store.moveSelection('down')
  store.markSaved(touchModified(store.doc, '2026-07-14T11:00:00.000Z'))
  store.undo()
  assert.equal(store.dirty, true)
  // a new edit from here abandons the branch the saved state was on: the
  // stack is two deep again, but it is not the same two
  store.moveSelection('right')
  assert.equal(store.dirty, true, 'the same depth is not the same document')
})

test('a save that was cancelled leaves the work unsaved', () => {
  // `savePlanning` hands back the ORIGINAL document on a cancel and the shell
  // marks nothing; what this holds is the store's end of that contract —
  // nothing but markSaved ever makes a document clean
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  assert.equal(store.dirty, true)
  store.setMode('show')
  store.setMode('edit')
  store.clickBoard({ activityId: id.repas, column: columnOf(store.doc, days.day1, tracks.lynx) })
  assert.equal(store.dirty, true, 'only a save makes a document clean')
})

test('undo and redo are inert in show mode, like every other way of changing a planning', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  const edited = store.doc
  store.setMode('show')
  assert.equal(store.undo(), false)
  assert.equal(store.doc, edited, 'show mode undid an edit')
  store.setMode('edit')
  assert.equal(store.undo(), true, 'and it is still there to undo afterwards')
})

test('subscribers hear one notification per edit, and per undo', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  let heard = 0
  store.subscribe(() => { heard += 1 })
  store.moveSelection('down')
  assert.equal(heard, 1)
  // at the wall nothing changed, so nothing is repainted
  const atTheWall = selecting(doc, id.veillee, days.day1, tracks.grizzlis)
  let silent = 0
  atTheWall.subscribe(() => { silent += 1 })
  atTheWall.moveSelection('down')
  assert.equal(silent, 0, 'a move that moves nothing must not repaint the board')
  store.undo()
  assert.equal(heard, 2)
})

// A save is asynchronous and the hand does not stop: what the file holds is
// the planning the write STARTED from, so what is clean is that state's place
// on the stack — and the edit made meanwhile is kept, and still unsaved.
test('an edit made while the file is being written stays unsaved, and stays', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  const sent = store.doc
  const written = touchModified(sent, '2026-07-14T12:00:00.000Z')
  store.moveSelection('down')           // the leader goes on, the write is in flight
  const edited = store.doc
  store.markSaved(written, sent)        // the write is acknowledged
  assert.equal(store.doc, edited, 'the edit is not thrown out by a save that never saw it')
  assert.equal(store.dirty, true, 'and it is not on disk')
  store.undo()
  assert.equal(store.dirty, false, 'back to what the file holds: clean')
})

test('a save acknowledged after an undo is clean where the file is', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  const sent = store.doc
  store.undo()                          // away from the state being written
  store.markSaved(touchModified(sent, '2026-07-14T12:00:00.000Z'), sent)
  assert.equal(store.dirty, true, 'the file holds the work that was undone')
  store.redo()
  assert.equal(store.dirty, false)
})

test('a state written over before its save came back is never called clean', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting(doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  const sent = store.doc
  store.undo()
  store.moveSelection('right')          // a new branch: `sent` is gone for good
  store.markSaved(touchModified(sent, '2026-07-14T12:00:00.000Z'), sent)
  assert.equal(store.dirty, true)
  store.undo()
  assert.equal(store.dirty, true)
})

// Undo moves content, never identity: the room and its keys are the live
// planning's, whatever state is brought back.
test('undo and redo never bring back an earlier room or its keys', () => {
  const { doc, id, days, tracks } = fixture()
  const store = selecting({ ...doc, collab: { room: 'ancienne', key: 'k1' } } as typeof doc, id.noeuds, days.day1, tracks.lynx)
  store.moveSelection('down')
  // the room is rotated: the live planning now carries new keys (not an undoable edit)
  store.markSaved({ ...store.doc, collab: { room: 'nouvelle', key: 'k2' } } as typeof doc)
  store.moveSelection('down')
  store.undo()
  assert.deepEqual((store.doc as { collab?: unknown }).collab, { room: 'nouvelle', key: 'k2' })
  store.undo()
  assert.deepEqual((store.doc as { collab?: unknown }).collab, { room: 'nouvelle', key: 'k2' }, 'not the room the state was made under')
  store.redo()
  assert.deepEqual((store.doc as { collab?: unknown }).collab, { room: 'nouvelle', key: 'k2' })
})
