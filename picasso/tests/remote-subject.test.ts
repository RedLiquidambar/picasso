// What a person's hands are in the middle of when another person's change
// lands (sync spec, ticket 02; collab-design point 9). Black-box on the store:
// `applyRemote` is how the adapter hands it a batch, and the tests speak to the
// store as the shell does. The DOM half of each (the clone, the card's warning)
// is for the browser pass.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addTrack, removeActivity, removeDay, removeTrack, removeHeaderField, renameTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { camp, evenMetrics, place } from './board-fixtures.ts'

function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres', 'Castors'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres, castors] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, a: Parameters<typeof place>[1]) => { const [next, added] = place(doc, a); doc = next; id[what] = added }
  put('montage', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  put('bois', { dayId: day1, trackId: loutres, start: '10:00', end: '11:00', label: 'Bois' })
  put('marche', { dayId: day2, trackId: castors, start: '09:30', end: '11:30', label: 'Marche' })
  return { doc, id, day1, day2, hiboux, loutres, castors }
}

const column = (doc: PlanningDoc, dayId: string, trackId: string) =>
  layoutBoard(doc, { mode: 'edit' }).columns.findIndex((c) => c.dayId === dayId && c.trackId === trackId)

function grab(store: ReturnType<typeof createStore>, doc: PlanningDoc, ids: string[]) {
  const metrics = evenMetrics(100, 1)
  assert.equal(store.beginGesture({ kind: 'move', ids }, metrics, { x: 50, y: 60 }), true)
  store.pointerAt({ x: 250, y: 120 }, { ctrl: false, shift: false, alt: false } as never)
  assert.equal(store.gesturing, true)
  void doc
}

test('a move is cancelled when another person deletes what is being moved', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  grab(store, doc, [id.montage, id.bois])
  const revision = store.revision
  store.applyRemote(removeActivity(doc, [id.bois]))
  assert.equal(store.gesturing, false)
  assert.equal(store.preview, null)
  store.commitGesture() // the hand lets go over nothing
  assert.equal(store.doc.activities.some((a) => a.id === id.bois), false)
  assert.equal(store.doc.activities.find((a) => a.id === id.montage)?.start, '09:00', 'nothing was written')
  assert.equal(store.canUndo, false, 'and no undo entry')
  assert.ok(store.revision > revision)
})

test('a gesture goes on when the remote change is about something else', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  grab(store, doc, [id.montage])
  store.applyRemote(removeActivity(doc, [id.marche]))
  assert.equal(store.gesturing, true)
  store.commitGesture()
  assert.equal(store.canUndo, true)
})

test('a gesture is cancelled when the board\'s columns change under the hand', () => {
  const { doc, id, loutres } = sample()
  const store = createStore(doc, 'edit')
  grab(store, doc, [id.montage])
  store.applyRemote(removeTrack(doc, loutres)) // the column indices the metrics were measured for are gone
  assert.equal(store.gesturing, false)
  const other = createStore(doc, 'edit')
  grab(other, doc, [id.montage])
  other.applyRemote(addTrack(doc, { label: 'Marmottes' }))
  assert.equal(other.gesturing, false)
})

test('an edge, a create and a width are cancelled with their subject too', () => {
  const { doc, id, day1, hiboux, loutres } = sample()
  const edge = createStore(doc, 'edit')
  assert.equal(edge.beginGesture({ kind: 'resize-end', id: id.montage }, evenMetrics(100, 1), { x: 50, y: 90 }), true)
  edge.applyRemote(removeActivity(doc, [id.montage]))
  assert.equal(edge.gesturing, false)
  const create = createStore(doc, 'edit')
  const spot = { column: column(doc, day1, loutres), dayId: day1, trackId: loutres, minutes: 600 }
  assert.equal(create.beginGesture({ kind: 'create', spot }, evenMetrics(100, 1), { x: 150, y: 100 }), true)
  create.applyRemote({ ...removeTrack(doc, loutres) })
  assert.equal(create.gesturing, false)
  const width = createStore(doc, 'edit')
  assert.equal(width.beginGesture({ kind: 'width', trackId: hiboux, edgeX: 100, widthPx: 100, chPx: 8 }, evenMetrics(100, 1), { x: 100, y: 10 }), true)
  width.applyRemote(removeTrack(doc, hiboux))
  assert.equal(width.gesturing, false)
})

test('a card stays open when its activity is deleted by someone else, and says so', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  assert.equal(store.openEditor([id.montage, id.bois]), true)
  store.editorPress({ kind: 'text', value: 'Nouveau nom' } as never)
  store.applyRemote(removeActivity(doc, [id.bois]))
  assert.ok(store.editor !== null, 'still open')
  assert.deepEqual(store.editor?.removed, [id.bois])
  // writing it touches what is left and nothing that is gone
  store.commitEditor()
  assert.equal(store.doc.activities.find((a) => a.id === id.montage)?.label, 'Nouveau nom')
  assert.equal(store.doc.activities.some((a) => a.id === id.bois), false)
})

test('a card whose every activity is gone stays open, and closing it writes nothing and throws nothing', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  store.openEditor([id.montage])
  store.editorPress({ kind: 'text', value: 'Perdu' } as never)
  store.applyRemote(removeActivity(doc, [id.montage]))
  assert.deepEqual(store.editor?.removed, [id.montage])
  const before = store.doc
  store.commitEditor()
  assert.equal(store.doc, before)
  assert.equal(store.editor, null)
})

test('Escape on a created card, after a remote change, does not wipe the other people\'s work', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.montage, column: column(doc, doc.days[0].id, doc.tracks[0].id) })
  assert.equal(store.createAfterSelection(), true)
  const made = store.doc.activities.find((a) => !doc.activities.some((o) => o.id === a.id))!
  // another person deletes an unrelated activity while the new card is open
  store.applyRemote(removeActivity(store.doc, [id.marche]))
  store.cancelEditor()
  assert.equal(store.doc.activities.some((a) => a.id === id.marche), false, 'their deletion stands')
  assert.equal(store.doc.activities.some((a) => a.id === made.id), true, 'the card closed; the create was not rolled back over their work')
})

test('a note card behaves the same', () => {
  const { doc, id } = sample()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.montage, column: column(doc, doc.days[0].id, doc.tracks[0].id) })
  assert.equal(store.createNoteAfterSelection(), true)
  store.notePress({ kind: 'text', value: 'Pause' })
  const noteId = store.note!.id
  const withNote = store.doc
  store.applyRemote({ ...withNote, annotations: [] })
  assert.deepEqual(store.note?.removed, [noteId])
  const before = store.doc
  store.commitNote()
  assert.equal(store.doc, before)
  assert.equal(store.note, null)
})

test('a cell is cancelled when its Day or Track or field goes, and kept when something else does', () => {
  const { doc, id, day1, day2, hiboux, loutres } = sample()
  const store = createStore(doc, 'edit')
  const fieldId = store.addField('track', 'Cuisine', 'text')!
  const withField = store.doc
  assert.equal(store.openCell({ kind: 'track-field', fieldId, dayId: day2, trackId: loutres }), true)
  store.cellPress({ kind: 'text', value: 'Soupe' })
  store.applyRemote(removeActivity(withField, [id.montage]))
  assert.ok(store.cell !== null, 'unrelated: kept')
  store.applyRemote(removeTrack(store.doc, loutres))
  assert.equal(store.cell, null, 'its Track is gone')
  assert.equal(store.doc.trackFields[0].content[day2]?.[loutres], undefined)
  assert.equal(store.openCell({ kind: 'track', trackId: hiboux, column: 0 }), true)
  store.applyRemote(removeHeaderField(store.doc, fieldId))
  assert.ok(store.cell !== null)
  store.applyRemote(removeDay(store.doc, day1))
  assert.ok(store.cell !== null, 'a Track\'s name does not depend on a Day')
  store.applyRemote(removeTrack(store.doc, hiboux))
  assert.equal(store.cell, null)
  void renameTrack
})

test('the selection and the cursor re-attach by identifier', () => {
  const { doc, id, day1, hiboux, loutres } = sample()
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: id.bois, column: column(doc, day1, loutres) })
  store.clickBoard({ activityId: id.montage, column: column(doc, day1, hiboux), add: true })
  assert.deepEqual([...store.selection.ids].sort(), [id.bois, id.montage].sort())
  assert.equal(store.selection.headId, id.montage)
  // the head's activity and the cursor's Track are deleted by someone else
  store.applyRemote(removeTrack(doc, hiboux))
  assert.deepEqual(store.selection.ids, [id.bois])
  assert.equal(store.selection.headId, id.bois, 'the head moves to what is left selected')
  assert.equal(store.selection.anchorId, id.bois, 'and so does the anchor')
  assert.ok(store.doc.tracks.some((t) => t.id === store.selection.cursor?.trackId), 'the cursor is on a column that exists')
  assert.equal(store.selection.cursor?.trackId, loutres, 'the one standing where it stood')
  // and with nothing left, nothing is selected and the walk still has a place
  store.applyRemote(removeActivity(store.doc, [id.bois]))
  assert.deepEqual(store.selection.ids, [])
  assert.equal(store.selection.headId, null)
  assert.ok(store.selection.cursor !== null)
})

test('a planning field is declared and its identifier read back from the right list', () => {
  const { doc } = sample()
  const store = createStore(doc, 'edit')
  const id = store.addField('planning', 'Lieu', 'text')
  assert.equal(id, store.doc.planningFields.at(-1)?.id)
  assert.equal(store.doc.dayFields.length + store.doc.trackFields.length, 0)
})
