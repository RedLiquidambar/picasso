// Where the slice's four features meet (spec:
// .scratch/picasso-create-resize-select/, tickets 02, 03, 05 and 06).
//
// Delete, resize, create and multi-selection were built in parallel, each in
// its own worktree, so each one's suite could only drive the feature it was
// about. Three of them make claims that can only be CHECKED once another is
// there: `N` follows the last-ending of several selected activities, `E`
// refuses to resize while several are selected, and a delete takes a whole
// selection as one undo entry. Each was written against a selection its
// author could not build.
//
// This file builds those selections with the real thing — ctrl-click — and
// asserts the claims. Nothing here is a new rule: it is the seams, tested
// once the two sides of each exist.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import type { EditorStore } from '../src/store.ts'
import type { PlanningDoc } from '../src/model.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

/**
 * One Day, two Tracks, four activities down the first one and two down the
 * second — enough to select several, delete several, and have a neighbour
 * left over to land on.
 *
 * Columns: 0 Bouvreuils, 1 Écureuils.
 *
 * Bouvreuils, top to bottom: toilette, vaisselle, grimpe, veillee.
 */
function fixture() {
  let doc = camp(1, ['Bouvreuils', 'Écureuils'])
  const [day] = doc.days.map((d) => d.id)
  const [bouvreuils, ecureuils] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('toilette', { dayId: day, trackId: bouvreuils, start: '08:00', end: '08:30', label: 'Toilette au ruisseau' })
  put('vaisselle', { dayId: day, trackId: bouvreuils, start: '09:00', end: '09:30', label: 'Vaisselle' })
  put('grimpe', { dayId: day, trackId: bouvreuils, start: '10:00', end: '12:00', label: 'Grimpe au rocher' })
  put('veillee', { dayId: day, trackId: bouvreuils, start: '20:00', end: '22:00', label: 'Veillée du foulard' })
  put('potager', { dayId: day, trackId: ecureuils, start: '09:00', end: '10:30', label: 'Potager du camp' })
  return { doc, id, day, tracks: { bouvreuils, ecureuils } }
}

const columnOf = (doc: PlanningDoc, dayId: string, trackId: string): number =>
  layoutBoard(doc, SHOW).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

/** A store with `ids` selected the way a leader selects them: the first by a
 *  plain click, the rest by ctrl-click (notes 12). The real entry point, so
 *  that what is asserted below holds for the selection the interface can
 *  actually produce. */
function selecting(doc: PlanningDoc, ids: readonly string[], column: number): EditorStore {
  const store = createStore(doc, 'edit')
  ids.forEach((id, i) => { store.clickBoard({ activityId: id, column, ...(i === 0 ? {} : { add: true }) }) })
  assert.deepEqual([...store.selection.ids].sort(), [...ids].sort(), 'the selection was not assembled')
  return store
}

test('`N` after several selected activities follows the last-ending of them', () => {
  // ticket 05 could assert this of one activity only: nothing could put two
  // ids in a selection until ticket 06 landed
  const { doc, id, day, tracks } = fixture()
  const column = columnOf(doc, day, tracks.bouvreuils)
  // deliberately not in time order, and the last-ending one is in the middle
  const store = selecting(doc, [id.toilette, id.grimpe, id.vaisselle], column)

  assert.equal(store.createAfterSelection(), true)
  const made = store.doc.activities.find((a) => a.label === '')
  assert.ok(made, 'nothing was created')
  // grimpe ends at 12:00, later than either of the others
  assert.deepEqual([made.start, made.end], ['12:00', '13:00'])
  assert.equal(made.trackId, tracks.bouvreuils, 'on the followed activity’s own Track')
  // and it is alone in the selection now: a create lands selected (notes 90),
  // which means the set it was made from is let go of
  assert.deepEqual(store.selection.ids, [made.id])
  assert.equal(store.selection.headId, made.id)
})

test('`E` will not resize while several activities are selected', () => {
  // ticket 03 asserted this against a selection of one, because that is all
  // it could build. A group is never resized (notes 11, 104).
  const { doc, id, day, tracks } = fixture()
  const column = columnOf(doc, day, tracks.bouvreuils)
  const store = selecting(doc, [id.vaisselle, id.grimpe], column)
  const before = store.doc

  assert.equal(store.resizeSelection('end', 'down'), false, 'the key was taken')
  assert.equal(store.doc, before, 'a group was resized')
  assert.equal(store.canUndo, false)
  // and the selection a leader assembled is still there: refusing is not
  // licence to quietly collapse it (notes 57)
  assert.deepEqual([...store.selection.ids].sort(), [id.vaisselle, id.grimpe].sort())
})

test('deleting several selected activities is one undo entry, and one neighbour', () => {
  // ticket 02 had to assemble its multi-selection through a group move's
  // drop, there being no ctrl-click yet. This is the same claim through the
  // real entry point.
  const { doc, id, day, tracks } = fixture()
  const column = columnOf(doc, day, tracks.bouvreuils)
  const store = selecting(doc, [id.vaisselle, id.grimpe], column)

  assert.equal(store.deleteSelection(), true)
  assert.equal(store.doc.activities.length, 3, 'both should have gone, and only both')
  assert.equal(store.doc.activities.some((a) => a.id === id.toilette), true)
  // the previous activity in the column, above the topmost of the two
  // (notes 99)
  assert.deepEqual(store.selection.ids, [id.toilette])
  assert.deepEqual(store.selection.cursor, { dayId: day, trackId: tracks.bouvreuils })

  // ONE entry for the pair (notes 6), and undo brings both back
  assert.equal(store.canUndo, true)
  assert.equal(store.undo(), true)
  assert.equal(store.doc.activities.length, 5)
  assert.equal(store.canUndo, false, 'two activities cost two entries')
  assert.deepEqual([...store.selection.ids].sort(), [id.vaisselle, id.grimpe].sort(),
    'undo put the reader back looking at what came back')
})

test('a delete that empties the column keeps the cursor — which no arrow can yet use', () => {
  // Two settled rules meet here and disagree, and this test records the
  // state of that rather than deciding it.
  //
  // The delete rule (notes 99, and Julien's own words at the grilling): the
  // cursor survives a delete so the keyboard does not have to go back to the
  // mouse. The foundation's rule, pinned by two tests in
  // `selection.test.ts`: with nothing selected the arrows belong to the
  // board's scrollbar, "cursor or no cursor", because guessing a starting
  // point would select an activity nobody asked about.
  //
  // They only collide when a delete empties the cursor's own column: in
  // every other case the delete leaves a neighbour selected and the arrows
  // work. Here the cursor is kept and nothing can start from it, so the
  // keyboard does need the mouse again — which is the outcome the delete
  // rule exists to prevent.
  const { doc, id, day, tracks } = fixture()
  const column = columnOf(doc, day, tracks.bouvreuils)
  const store = selecting(doc, [id.toilette, id.vaisselle, id.grimpe, id.veillee], column)

  assert.equal(store.deleteSelection(), true)
  assert.deepEqual(store.selection.ids, [], 'nothing is left in that column to select')
  // kept, as the delete rule promises
  assert.deepEqual(store.selection.cursor, { dayId: day, trackId: tracks.bouvreuils })
  // and unusable, as the foundation's rule requires. Whichever way this is
  // settled, this assertion is the one that changes.
  assert.equal(store.walk('right'), false)
  assert.deepEqual(store.selection.ids, [])
})
