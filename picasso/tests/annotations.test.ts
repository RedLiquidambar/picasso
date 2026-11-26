// Annotations: free text on the board, never a box (spec:
// .scratch/picasso-annotations/, ticket 01). The upgrade that turns the old
// « Texte » Category into them, and what the document and the board then say.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { addAnnotation, addTrack, createPlanning, hideTrack, removeDay, removeTrack, upgradePlanning, validatePlanning } from '../src/model.ts'
import { SHOW, boxOf, camp, place } from './board-fixtures.ts'

/** A version-2 file as an older build wrote it: a « Texte » Category, a
 *  coloured one, and an activity in each. */
const legacy = () => ({
  version: 2,
  categories: [
    { id: 'texte', name: 'Texte', color: 'transparent' },
    { id: 'repas', name: 'Repas', color: '#ffcc00' },
  ],
  activities: [
    { id: 'a1', dayId: 'd1', trackId: 't1', start: '07:30', end: '07:45', label: 'Réveil chefs', categoryId: 'texte', responsibleIds: ['r1'] },
    { id: 'a2', dayId: 'd1', start: '12:00', end: '13:00', label: 'Repas', categoryId: 'repas' },
    { id: 'a3', dayId: 'd2', start: '08:00', end: '09:00', label: 'Mot du jour', categoryId: 'texte' },
  ],
})

test('opening a version-2 file turns its « Texte » activities into annotations and drops the Category', () => {
  const up = upgradePlanning(legacy()) as Record<string, unknown[]> & { version: number }
  assert.equal(up.version, 3)
  assert.deepEqual(up.categories, [{ id: 'repas', name: 'Repas', color: '#ffcc00' }])
  assert.deepEqual(up.activities.map((a) => (a as { id: string }).id), ['a2'], 'the other activities are untouched')
  assert.deepEqual(up.annotations, [
    { id: 'a1', dayId: 'd1', trackId: 't1', start: '07:30', end: '07:45', text: 'Réveil chefs' },
    { id: 'a3', dayId: 'd2', start: '08:00', end: '09:00', text: 'Mot du jour' },
  ])
})

test('a planning holding annotations validates, and one with a dangling or backwards annotation does not', () => {
  const base = createPlanning('Camp', { dayCount: 1 })
  const [day] = base.days
  const [track] = base.tracks
  const doc = addAnnotation(base, { dayId: day.id, trackId: track.id, start: '09:00', end: '09:30', text: 'Mot du chef', align: 'center' })
  assert.equal(doc.version, 3)
  assert.deepEqual(doc.annotations.map(({ id: _id, ...rest }) => rest), [
    { dayId: day.id, trackId: track.id, start: '09:00', end: '09:30', text: 'Mot du chef', align: 'center' },
  ])
  assert.equal(validatePlanning(doc).ok, true)

  const broken = { ...doc, annotations: [{ ...doc.annotations[0], dayId: 'nope', end: '08:00', align: 'justify' }] }
  const result = validatePlanning(broken)
  assert.equal(result.ok, false)
  const paths = result.ok ? [] : result.problems.map((p) => p.path)
  assert.deepEqual(paths.sort(), ['annotations[0].align', 'annotations[0].dayId', 'annotations[0].end'])
})

test('an annotation may sit across the whole Day, and refuses a Track that does not exist', () => {
  const base = createPlanning('Camp', { dayCount: 1 })
  const doc = addAnnotation(base, { dayId: base.days[0].id, start: '09:00', end: '10:00', text: 'Titre' })
  assert.equal('trackId' in doc.annotations[0], false)
  assert.throws(() => addAnnotation(base, { dayId: base.days[0].id, trackId: 'nope', start: '09:00', end: '10:00', text: '' }), /no Track/)
})

test('removing a Day or a Track takes its annotations with it, as it does its activities', () => {
  let doc = createPlanning('Camp', { dayCount: 2 })
  doc = addTrack(doc, { label: 'Lynx' })
  const [d1, d2] = doc.days.map((d) => d.id)
  const [t1, t2] = doc.tracks.map((t) => t.id)
  doc = addAnnotation(doc, { dayId: d1, trackId: t1, start: '09:00', end: '10:00', text: 'a' })
  doc = addAnnotation(doc, { dayId: d1, trackId: t2, start: '09:00', end: '10:00', text: 'b' })
  doc = addAnnotation(doc, { dayId: d2, start: '09:00', end: '10:00', text: 'c' })
  assert.deepEqual(removeTrack(doc, t1).annotations.map((a) => a.text), ['b', 'c'])
  assert.deepEqual(removeDay(doc, d1).annotations.map((a) => a.text), ['c'])
})

/** Two Tracks, one activity on the first, as the layout tests like them. */
function twoTracks() {
  let doc = camp(1, ['Lynx', 'Grizzlis'])
  const [day] = doc.days
  const [lynx, grizzlis] = doc.tracks
  let id: string
  ;[doc, id] = place(doc, { dayId: day.id, trackId: lynx.id, start: '10:00', end: '11:00', label: 'Grand jeu' })
  return { doc, id, day, lynx, grizzlis }
}

test('the layout draws an annotation on its column, in minutes, without taking room from the activity under it', () => {
  const { doc, id, day, lynx } = twoTracks()
  const before = boxOf(doc, id)
  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '10:15', end: '10:45', text: 'Penser aux gourdes', align: 'right' })

  assert.deepEqual(boxOf(withNote, id), before, 'the activity under an annotation keeps its exact box')
  const layout = layoutBoard(withNote, SHOW)
  assert.equal(layout.boxes.length, 1, 'an annotation is not an activity box')
  assert.deepEqual(layout.annotations.map(({ annotationId: _, ...rest }) => rest), [
    { column: 0, span: 1, common: false, offset: 195, height: 30, text: 'Penser aux gourdes', align: 'right' },
  ])
})

test('a whole-Day annotation spans the Day, a hidden Track hides its annotations, and the grid clips them', () => {
  const { doc, day, lynx, grizzlis } = twoTracks()
  let next = addAnnotation(doc, { dayId: day.id, start: '06:00', end: '07:30', text: 'Titre' })
  next = addAnnotation(next, { dayId: day.id, trackId: grizzlis.id, start: '09:00', end: '09:30', text: 'Caché' })
  const shown = layoutBoard(next, SHOW).annotations
  assert.deepEqual(shown.map(({ annotationId: _, ...rest }) => rest), [
    { column: 0, span: 2, common: true, offset: 0, height: 30, text: 'Titre', align: 'left' },
    { column: 1, span: 1, common: false, offset: 120, height: 30, text: 'Caché', align: 'left' },
  ])
  const hidden = layoutBoard(hideTrack(next, day.id, grizzlis.id), SHOW).annotations
  assert.deepEqual(hidden.map((a) => a.text), ['Titre'], 'kept in the document, drawn nowhere')
  assert.equal(lynx.id !== grizzlis.id, true)
})

test('a click on an annotation selects it, and it stays selected through a save', () => {
  const { doc, day, lynx } = twoTracks()
  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '10:15', end: '10:45', text: 'Note' })
  const noteId = withNote.annotations[0].id
  const store = createStore(withNote, 'edit')

  store.clickBoard({ activityId: noteId, column: 0 })
  assert.deepEqual(store.selection.ids, [noteId])
  assert.equal(store.selection.headId, noteId)

  store.markSaved(withNote)
  assert.deepEqual(store.selection.ids, [noteId], 'a save does not drop it: it is alive in the document')

  store.clickBoard({ activityId: null, column: 0 })
  assert.deepEqual(store.selection.ids, [])
})

test('an arrow with an annotation selected does not fail, whatever it then does (arrows reach annotations in a later ticket)', () => {
  const { doc, day, lynx } = twoTracks()
  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '10:15', end: '10:45', text: 'Note' })
  const store = createStore(withNote, 'edit')
  store.clickBoard({ activityId: withNote.annotations[0].id, column: 0 })
  assert.doesNotThrow(() => { store.walk('down'); store.walk('right'); store.walk('up') })
})

test('a library entry that pointed at the old « Texte » Category goes with it, so the upgraded file still validates', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const old = {
    ...doc, version: 2, annotations: undefined,
    categories: [{ id: 'texte', name: 'Texte', color: 'transparent' }, { id: 'repas', name: 'Repas', color: '#ffcc00' }],
    library: [
      { id: 'l1', label: 'Mot', categoryId: 'texte', defaultDurationMinutes: 15 },
      { id: 'l2', label: 'Repas', categoryId: 'repas', defaultDurationMinutes: 60 },
    ],
  }
  const up = upgradePlanning(old) as typeof doc
  assert.deepEqual(up.library.map((l) => l.id), ['l2'])
  assert.deepEqual(validatePlanning(up), { ok: true, problems: [] })
})
