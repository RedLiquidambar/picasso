// Selecting more than one activity, by click and by key (spec:
// .scratch/picasso-create-resize-select/, ticket 06).
//
// Driven the way the shell drives it — clicks carrying their modifiers, then
// arrow presses — and asserted on the selection that comes out, never on
// markup: every selected activity shows the ring and the glow it shows when
// it is alone, which is the DOM adapter's business and is verified by eye
// (notes 15). What has to be right whatever the markup is here: that a range
// is one Track's own vertical block, that the head is what shrinks it, and
// that nothing any of this does is an edit.
//
// The lasso is ticket 07 and is nowhere in this file.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

/**
 * A two-Day camp whose first Lynx column holds four activities with a meal
 * in the middle of them — enough timeline for a range to grow, to shrink
 * past its own anchor, and to step over a band.
 *
 * Columns, left to right:
 *
 *   0 Mésanges   1 Chamois    (Day 1)
 *   2 Mésanges   3 Chamois    (Day 2)
 *
 * Day 1, Mésanges, top to bottom: réveil, balise, [repas], radeau, feu.
 */
function fixture() {
  let doc = camp(2, ['Mésanges', 'Chamois'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [mesanges, chamois] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('reveil', { dayId: day1, trackId: mesanges, start: '08:00', end: '08:30', label: 'Réveil en douceur' })
  put('balise', { dayId: day1, trackId: mesanges, start: '09:00', end: '10:30', label: 'Course au balisage' })
  // a common activity: it covers every Track of its Day and sits on none
  put('repas', { dayId: day1, start: '12:00', end: '13:00', label: 'Repas de midi' })
  put('radeau', { dayId: day1, trackId: mesanges, start: '14:00', end: '16:00', label: 'Construction du radeau' })
  put('feu', { dayId: day1, trackId: mesanges, start: '20:00', end: '21:30', label: 'Feu de camp' })
  // the neighbouring column, for everything that must NOT join a range
  put('cuisine', { dayId: day1, trackId: chamois, start: '09:30', end: '11:00', label: 'Corvée de cuisine' })
  put('atelier', { dayId: day1, trackId: chamois, start: '14:30', end: '15:30', label: 'Atelier matelotage' })
  // and the next Day, so that "another column" also means "another Day"
  put('rangement', { dayId: day2, trackId: mesanges, start: '10:00', end: '11:00', label: 'Rangement des tentes' })
  return { doc, id, days: { day1, day2 }, tracks: { mesanges, chamois } }
}

/** The column index of one Day's Track, as the board lays the camp out. */
const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** A store on `doc`, already in edit mode — where everything below happens. */
const editing = (doc: PlanningDoc) => createStore(doc, 'edit')

/** What is selected, as a set: a range is in the board's own order and a
 *  ctrl-clicked set in the order it was clicked, and no assertion here is
 *  about the order except the ones that say so. */
const selected = (store: { selection: { ids: readonly string[] } }): string[] =>
  [...store.selection.ids].sort()

// ── Ctrl-click ──

test('ctrl-click adds an activity to the selection, and ctrl-clicking it again takes it out', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const chamois = columnOf(doc, days.day1, tracks.chamois)

  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.atelier, column: chamois, add: true })
  assert.deepEqual(selected(store), [id.atelier, id.reveil].sort(), 'two activities, on two Tracks')
  assert.equal(store.selection.headId, id.atelier, 'the one just added is the head')

  // a third, then the first one back out
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  assert.equal(store.selection.ids.length, 3)
  store.clickBoard({ activityId: id.reveil, column: mesanges, add: true })
  assert.deepEqual(selected(store), [id.atelier, id.feu].sort(), 'the same click takes it back out')
})

test('⌘-click is the same instruction as ctrl-click', () => {
  // The shell reads either and says `add`; what is asserted here is that the
  // store has one answer for both, so that the Mac reflex and the Linux one
  // cannot drift apart.
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, add: true })
  assert.deepEqual(selected(store), [id.radeau, id.reveil].sort())
})

test('ctrl-click is how a band joins a selection, a range being the only thing it is kept out of', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.repas, column: mesanges, add: true })
  assert.deepEqual(selected(store), [id.repas, id.reveil].sort(), 'nothing excludes a band from a SET')
})

test('taking the head back out of the selection leaves the head on something selected', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  // the head is the feu; ctrl-clicking it again must not leave the head on
  // an activity carrying no ring, or the next arrow walks from nowhere
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  assert.deepEqual(store.selection.ids, [id.reveil])
  assert.equal(store.selection.headId, null, 'the head named what just left: it names nothing instead')
  assert.equal(store.selection.anchorId, null)
  // and an arrow then walks from what is still selected rather than from
  // nowhere: the ring is on the réveil, so that is where ↓ starts
  assert.equal(store.walk('down'), true)
  assert.deepEqual(store.selection.ids, [id.balise])
})

test('ctrl-clicking the last one out leaves nothing selected rather than nothing at all', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.reveil, column: mesanges, add: true })
  assert.deepEqual(store.selection.ids, [])
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.mesanges }, 'the keyboard stays where it is')
})

test('a modified click that finds no activity keeps the selection, where a plain one lets go', () => {
  // A hand assembling a set lands an inch beside a box. Ctrl says something
  // about one activity and there is none, so the honest reading is a miss.
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const chamois = columnOf(doc, days.day1, tracks.chamois)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })

  store.clickBoard({ activityId: null, column: chamois, add: true })
  assert.deepEqual(selected(store), [id.feu, id.reveil].sort(), 'a missed ctrl-click drops nothing')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.chamois }, 'the reader did click somewhere')
  store.clickBoard({ activityId: null, column: chamois, range: true })
  assert.equal(store.selection.ids.length, 2, 'and neither does a missed shift-click')

  // the plain one still does, as it always has
  store.clickBoard({ activityId: null, column: chamois })
  assert.deepEqual(store.selection.ids, [])
})

// ── Shift-click ──

test('shift-click takes the whole run between the anchor and the activity clicked', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)

  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  // the 12:00 meal lies between them and is NOT in it: a range is a coherent
  // block on one Track, and a band is on every Track at once (notes 13)
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise, id.radeau], 'the board’s own order, bands out')
  assert.equal(store.selection.anchorId, id.reveil, 'the anchor stays where the range started')
  assert.equal(store.selection.headId, id.radeau, 'the head is the end just named')

  // a second shift-click re-reads the range from the same anchor rather than
  // adding to what the first one took
  store.clickBoard({ activityId: id.balise, column: mesanges, range: true })
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise])
})

test('a range reads the same built upwards as built downwards', () => {
  const { doc, id, days, tracks } = fixture()
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const down = editing(doc)
  down.clickBoard({ activityId: id.balise, column: mesanges })
  down.clickBoard({ activityId: id.feu, column: mesanges, range: true })
  const up = editing(doc)
  up.clickBoard({ activityId: id.feu, column: mesanges })
  up.clickBoard({ activityId: id.balise, column: mesanges, range: true })
  assert.deepEqual(down.selection.ids, [id.balise, id.radeau, id.feu])
  assert.deepEqual(up.selection.ids, down.selection.ids, 'one selection, whichever end was clicked first')
})

test('a shift-click in another column is a plain click, and becomes the new anchor', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const chamois = columnOf(doc, days.day1, tracks.chamois)

  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.atelier, column: chamois, range: true })
  // silence would read as broken, and a range across two Tracks is not what
  // a range means (notes 13, 14)
  assert.deepEqual(store.selection.ids, [id.atelier])
  assert.equal(store.selection.anchorId, id.atelier, 'the plain click sets the anchor')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.chamois })
  // which the next shift-click then grows a range from, on THIS column
  store.clickBoard({ activityId: id.cuisine, column: chamois, range: true })
  assert.deepEqual(store.selection.ids, [id.cuisine, id.atelier])
})

test('the same Track on another Day is another column', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: columnOf(doc, days.day1, tracks.mesanges) })
  store.clickBoard({ activityId: id.rangement, column: columnOf(doc, days.day2, tracks.mesanges), range: true })
  assert.deepEqual(store.selection.ids, [id.rangement], 'a range never spans two Days')
  assert.equal(store.selection.anchorId, id.rangement)
})

test('a shift-click on a band is a plain click, and so is one from a band', () => {
  const { doc, id, days, tracks } = fixture()
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)

  const onto = editing(doc)
  onto.clickBoard({ activityId: id.reveil, column: mesanges })
  onto.clickBoard({ activityId: id.repas, column: mesanges, range: true })
  assert.deepEqual(onto.selection.ids, [id.repas], 'a range cannot END on a band')
  assert.equal(onto.selection.anchorId, id.repas)

  const from = editing(doc)
  from.clickBoard({ activityId: id.repas, column: mesanges })
  from.clickBoard({ activityId: id.feu, column: mesanges, range: true })
  assert.deepEqual(from.selection.ids, [id.feu], 'nor START from one')
  assert.equal(from.selection.anchorId, id.feu)
})

test('a shift-click with nothing anchored yet is a plain click', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.radeau, column: columnOf(doc, days.day1, tracks.mesanges), range: true })
  assert.deepEqual(store.selection.ids, [id.radeau])
  assert.equal(store.selection.anchorId, id.radeau, 'inventing an anchor nobody set is worse than this')
})

test('ctrl and shift together are read as the ctrl one', () => {
  // A key that says two things at once says neither, so one of them has to
  // win, and it is the one about a single activity.
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true, range: true })
  assert.deepEqual(store.selection.ids, [id.reveil, id.feu], 'added, not ranged: the radeau is not in it')
})

test('a range never names an activity the board draws nowhere', () => {
  const { doc, id, days, tracks } = fixture()
  // the Chamois' Day-1 timeline hidden: its own activities are kept in the
  // document and drawn nowhere, so no range may reach them
  const hidden = hideTrack(doc, days.day1, tracks.chamois)
  const store = editing(hidden)
  const mesanges = columnOf(hidden, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, range: true })
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise, id.radeau, id.feu], 'the Mésanges’ column, whole')
})

// ── Shift and an arrow ──

test('shift+↓ extends the range, and shift+↑ shrinks it back', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: columnOf(doc, days.day1, tracks.mesanges) })

  assert.equal(store.walk('down', true), true, 'the editor takes the key')
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise])
  assert.equal(store.selection.headId, id.balise)
  assert.equal(store.selection.anchorId, id.reveil, 'the anchor does not move')

  // ↓↓↑ leaves TWO: the third press brings the head back, and the activity
  // it left behind leaves the selection (notes 107)
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise, id.radeau], 'the band between is not in it')
  store.walk('up', true)
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise], 'two, not three')
  assert.equal(store.selection.headId, id.balise)
})

test('shift+↑ past the anchor turns the range round rather than emptying it', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.balise, column: columnOf(doc, days.day1, tracks.mesanges) })
  store.walk('up', true)
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise], 'the anchor is an end, not a floor')
  assert.equal(store.selection.headId, id.reveil)
  assert.equal(store.selection.anchorId, id.balise)
})

test('shift+↓ steps past a band, which is on the walk and out of every range', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.balise, column: columnOf(doc, days.day1, tracks.mesanges) })
  // a bare ↓ from the balise lands on the 12:00 meal; shift+↓ goes to the
  // 14:00 radeau instead (notes 44, 13, 109)
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.balise, id.radeau])
  assert.equal(store.selection.headId, id.radeau, 'the head never rests on a band')
})

test('shift+↓ from a band selects the next activity of the Track, a range of one', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.repas, column: mesanges })
  // the head is on a band, which no range can start from: it steps off onto
  // the Track's own next activity, and that is the whole range
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.radeau])
  assert.equal(store.selection.anchorId, id.radeau, 'a range of one, honestly anchored')
})

test('shift+↓ at the bottom of a column leaves the range alone, and still takes the key', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.radeau, column: columnOf(doc, days.day1, tracks.mesanges) })
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.radeau, id.feu])
  assert.equal(store.walk('down', true), true, 'nothing below: the key is still the editor’s')
  assert.deepEqual(store.selection.ids, [id.radeau, id.feu], 'and the range is untouched')
  assert.equal(store.selection.headId, id.feu)
})

test('shift+← and shift+→ behave as the bare arrows: a range is vertical', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: columnOf(doc, days.day1, tracks.mesanges) })
  store.walk('down', true)
  assert.equal(store.selection.ids.length, 2)

  // → collapses and walks, exactly as it does without Shift (notes 109)
  store.walk('right', true)
  assert.deepEqual(store.selection.ids, [id.cuisine], 'one activity, on the next column')
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.chamois })
  assert.equal(store.selection.anchorId, id.cuisine, 'and it is the new anchor')
})

test('shift+arrow replaces what ctrl-click assembled rather than keeping it', () => {
  // Keeping the strays would make "what does ↑ unselect" unanswerable
  // (notes 109).
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  // the head is the feu and the anchor with it, so the range grows from there
  store.walk('up', true)
  assert.deepEqual(store.selection.ids, [id.radeau, id.feu], 'the réveil is no longer in it')
})

test('a shift+arrow whose column no longer shows the head changes nothing', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: columnOf(doc, days.day1, tracks.mesanges) })
  // a click on the grid of another column moves the keyboard but keeps the
  // selection out of this one's path
  store.clickBoard({ activityId: null, column: columnOf(doc, days.day1, tracks.chamois), add: true })
  assert.equal(store.walk('down', true), true, 'the key is ours')
  assert.deepEqual(store.selection.ids, [id.reveil], 'and nothing moved')
})

test('the keyboard follows the head, and a band’s column is the one clicked in', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const chamois = columnOf(doc, days.day1, tracks.chamois)

  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.atelier, column: chamois, add: true })
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.chamois }, 'where the head now is')

  // the meal covers both Tracks, so only the pointer can say which column it
  // was added from (notes 44b, 108)
  store.clickBoard({ activityId: id.repas, column: mesanges, add: true })
  assert.deepEqual(store.selection.cursor, { dayId: days.day1, trackId: tracks.mesanges })
})

// ── A bare arrow ──

test('a bare arrow collapses the selection to the activity last chosen', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: columnOf(doc, days.day1, tracks.mesanges) })
  store.walk('down', true)
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.reveil, id.balise, id.radeau])

  // the head is the radeau, so ↓ walks from there and the rest is let go of:
  // moving the selection is what the key is for (notes 106)
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.feu])
  assert.equal(store.selection.anchorId, id.feu)
})

test('a bare arrow with nowhere to go still collapses the selection', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.radeau, column: mesanges })
  store.walk('down', true)
  assert.deepEqual(store.selection.ids, [id.radeau, id.feu])
  // the feu is the last thing of the column: there is nowhere below, and the
  // half of the key that can be honoured is
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.feu], 'the head, alone')
  assert.equal(store.selection.headId, id.feu)
})

test('a bare arrow collapses to the head even when the head was reached by ctrl-click', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  const chamois = columnOf(doc, days.day1, tracks.chamois)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.cuisine, column: chamois, add: true })
  // the cursor went to the Chamois column with that click, and the head with
  // it, so ↓ walks that column — onto the meal, because a bare arrow has
  // bands on its path where a range does not (notes 44)
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.repas])
  store.walk('down')
  assert.deepEqual(store.selection.ids, [id.atelier], 'and on along the Chamois’ own afternoon')
})

// ── What a selection is not ──

test('no selection change is an edit, however it was made', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  store.walk('up', true)
  store.walk('down')
  assert.equal(store.canUndo, false, 'a selection is reader-local and never document data (notes 10)')
  assert.equal(store.dirty, false, 'and nothing of it belongs in the file')
  assert.equal(store.doc, doc, 'the planning was never replaced')
})

test('undo restores a multi-selection as it restores a single one', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  const ranged = [...store.selection.ids]

  // an edit, which snapshots the selection as it then was. `D`+arrow moves
  // the head and lets go of the rest — a group move is ticket 08 — so this
  // is also where a multi-selection is at its most fragile.
  store.moveSelection('up')
  assert.deepEqual(store.selection.ids, [id.radeau])

  store.undo()
  assert.deepEqual(store.selection.ids, ranged, 'the whole range is back')
  assert.equal(store.selection.anchorId, id.reveil, 'with the anchor')
  assert.equal(store.selection.headId, id.radeau, 'and the head')
})

test('a move out of a range leaves the anchor on what is still selected', () => {
  // `D`+arrow collapses to the activity moved, and an anchor left behind on
  // another member of the range would grow the next shift-click's range from
  // an activity carrying no ring.
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  store.moveSelection('up')
  assert.deepEqual(store.selection.ids, [id.radeau])
  assert.equal(store.selection.anchorId, id.radeau, 'the anchor came with it')
  // so a shift-click now reads the range from the radeau, not from the réveil
  store.clickBoard({ activityId: id.feu, column: mesanges, range: true })
  assert.deepEqual(store.selection.ids, [id.radeau, id.feu])
})

test('a multi-selection ends at the door of show mode', () => {
  const { doc, id, days, tracks } = fixture()
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)

  const reading = createStore(doc, 'show')
  reading.clickBoard({ activityId: id.reveil, column: mesanges })
  reading.clickBoard({ activityId: id.feu, column: mesanges, add: true })
  reading.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  assert.deepEqual(reading.selection.ids, [], 'show mode has nothing selectable')
  assert.equal(reading.walk('down', true), false, 'and Shift does not give it the arrows')

  // and one assembled in edit mode is let go of on the way out
  const store = editing(doc)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  store.setMode('show')
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.selection.headId, null)
  assert.equal(store.selection.anchorId, null)
})

test('a selection the document no longer holds is forgotten, the rest of it kept', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  // a save hands back the planning as it is on disk; here with one of the
  // range's activities gone, as a collaborator's delete would leave it
  store.markSaved({ ...store.doc, activities: store.doc.activities.filter((a) => a.id !== id.balise) })
  assert.deepEqual(store.selection.ids, [id.reveil, id.radeau], 'the ones still there stay selected')
})

test('a repaint-free click: a selection that says the same thing says nothing', () => {
  const { doc, id, days, tracks } = fixture()
  const store = editing(doc)
  const mesanges = columnOf(doc, days.day1, tracks.mesanges)
  let heard = 0
  store.subscribe(() => { heard += 1 })

  store.clickBoard({ activityId: id.reveil, column: mesanges })
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  assert.equal(heard, 2)
  // the same shift-click again: the same range, from the same anchor
  store.clickBoard({ activityId: id.radeau, column: mesanges, range: true })
  assert.equal(heard, 2, 'a click that changes nothing must not repaint the board')
  // and a shift+↓ with nowhere to go
  store.clickBoard({ activityId: id.feu, column: mesanges })
  assert.equal(heard, 3)
  store.walk('down', true)
  assert.equal(heard, 3, 'the bottom of the column: nothing to say')
})
