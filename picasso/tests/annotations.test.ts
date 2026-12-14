// Annotations: free text on the board, never a box (spec:
// .scratch/picasso-annotations/, ticket 01). The upgrade that turns the old
// « Texte » Category into them, and what the document and the board then say.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import { menuFor } from '../src/menu.ts'
import { minutesOf } from '../src/board/clock.ts'
import { layoutBoard } from '../src/board/layout.ts'
import { activitiesToAnnotations, copyActivity, moveActivity, resizeActivity, removeActivity, addResponsible, annotationsToActivities, removeAnnotations, setActivityResponsible, setAnnotation, addAnnotation, addTrack, createPlanning, hideTrack, removeDay, removeTrack, upgradePlanning, validatePlanning } from '../src/model.ts'
import { SHOW, boxOf, camp, evenMetrics, place } from './board-fixtures.ts'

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
  // read by column: the board's own order is by identifier (sync, ticket 02)
  const shown = [...layoutBoard(next, SHOW).annotations].sort((a, b) => a.column - b.column)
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

test('setAnnotation writes only what it is given, and refuses an end that is not after the start', () => {
  const { doc, day, lynx } = twoTracks()
  const made = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '10:00', end: '10:30', text: 'Avant' })
  const [id] = made.annotations.map((a) => a.id)
  const texted = setAnnotation(made, [id], { text: 'Après' })
  assert.deepEqual(texted.annotations[0], { ...made.annotations[0], text: 'Après' })
  const aligned = setAnnotation(texted, [id], { align: 'center', end: '11:00' })
  assert.deepEqual(aligned.annotations[0], { ...made.annotations[0], text: 'Après', align: 'center', end: '11:00' })
  assert.throws(() => setAnnotation(made, [id], { end: '09:00' }), /not after/)
  assert.throws(() => setAnnotation(made, ['nope'], { text: 'x' }), /no Annotation/)
  assert.equal(removeAnnotations(made, [id]).annotations.length, 0)
})

test('an activity becomes an annotation and back, losing what an annotation cannot hold', () => {
  const { doc, id, day, lynx } = twoTracks()
  const staffed = addResponsible(doc, { abbrev: 'JG', name: 'Jeanne' })
  const full = setActivityResponsible(staffed, [id], [staffed.responsibles[0].id])
  const noted = activitiesToAnnotations(full, [id])
  assert.equal(noted.activities.length, 0)
  assert.deepEqual(noted.annotations.map(({ id: _, ...rest }) => rest), [
    { dayId: day.id, trackId: lynx.id, start: '10:00', end: '11:00', text: 'Grand jeu' },
  ])
  const back = annotationsToActivities(noted, [noted.annotations[0].id])
  assert.equal(back.annotations.length, 0)
  assert.deepEqual(back.activities.map(({ id: _, ...rest }) => rest), [
    { dayId: day.id, trackId: lynx.id, start: '10:00', end: '11:00', label: 'Grand jeu' },
  ])
})

// ── creating, and the card ────────────────────────────────────────────────

/** An editing store on `twoTracks()`, the activity (10:00–11:00 on Lynx) selected. */
function selectedActivity() {
  const camped = twoTracks()
  const store = createStore(camped.doc, 'edit')
  store.clickBoard({ activityId: camped.id, column: 0 })
  return { ...camped, store }
}

test('T makes a one-row annotation on the row holding the middle of the selected activity, and opens its card', () => {
  const { store, id, lynx, day } = selectedActivity()
  assert.equal(store.createNoteAfterSelection(), true)
  assert.equal(store.doc.annotations.length, 1)
  const [note] = store.doc.annotations
  assert.deepEqual({ dayId: note.dayId, trackId: note.trackId, start: note.start, end: note.end, text: note.text },
    { dayId: day.id, trackId: lynx.id, start: '10:30', end: '10:45', text: '' })
  assert.deepEqual(store.selection.ids, [note.id], 'the new annotation is the selection')
  assert.equal(store.note?.id, note.id, 'its card is open')
  assert.equal(store.doc.activities[0].id, id, 'the activity is untouched')
})

test('T does nothing with no selection or several, and from an annotation it places the next one a row lower', () => {
  const { doc, id, day, lynx, grizzlis } = twoTracks()
  const store = createStore(doc, 'edit')
  assert.equal(store.createNoteAfterSelection(), false, 'nothing selected is not a place')
  let both = addAnnotation(doc, { dayId: day.id, trackId: grizzlis.id, start: '09:00', end: '09:30', text: 'b' })
  const many = createStore(both, 'edit')
  many.clickBoard({ activityId: id, column: 0 })
  many.clickBoard({ activityId: both.annotations[0].id, column: 1, add: true })
  assert.equal(many.createNoteAfterSelection(), false, 'several items: refused')
  assert.equal(many.doc.annotations.length, 1)

  both = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '12:00', end: '12:15', text: 'a' })
  const one = createStore(both, 'edit')
  one.clickBoard({ activityId: both.annotations[0].id, column: 0 })
  assert.equal(one.createNoteAfterSelection(), true)
  const made = one.doc.annotations[1]
  assert.deepEqual([made.trackId, made.start, made.end], [lynx.id, '12:15', '12:30'])
})

test('typing in the card and pressing Enter writes the annotation, and the create joins that one undo entry', () => {
  const { store } = selectedActivity()
  const untouched = store.doc
  store.createNoteAfterSelection()
  store.notePress({ kind: 'text', value: 'Penser aux gourdes' })
  store.notePress({ kind: 'align', value: 'right' })
  assert.equal(store.doc.annotations[0].text, '', 'nothing is written while the card is open')
  assert.equal(store.notePress({ kind: 'enter' }), true)
  assert.equal(store.note, null, 'Enter closes the card')
  assert.deepEqual([store.doc.annotations[0].text, store.doc.annotations[0].align], ['Penser aux gourdes', 'right'])
  assert.equal(store.undo(), true)
  assert.equal(store.doc, untouched, 'a single Ctrl+Z takes the whole note back, create included')
  assert.equal(store.undo(), false, 'and there was no second entry')
})

test('Escape on a card a create opened takes the create back; an empty text on Enter does too', () => {
  const { store } = selectedActivity()
  const untouched = store.doc
  store.createNoteAfterSelection()
  store.notePress({ kind: 'text', value: 'oublié' })
  store.notePress({ kind: 'escape' })
  assert.equal(store.doc, untouched)
  assert.equal(store.canUndo, false)

  store.createNoteAfterSelection()
  store.notePress({ kind: 'enter' })
  assert.equal(store.doc, untouched, 'an annotation left empty is not kept')
  assert.equal(store.canUndo, false, 'and leaves nothing to undo')
})

test('the card of an existing annotation: Enter writes one undo entry, an emptied text deletes it, nothing changed writes nothing', () => {
  const { doc, day, lynx } = twoTracks()
  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '12:00', end: '12:15', text: 'Avant', align: 'center' })
  const [note] = withNote.annotations
  const store = createStore(withNote, 'edit')
  store.clickBoard({ activityId: note.id, column: 0 })
  assert.equal(store.openEditor(store.selection.ids), true, 'Enter or a double-click opens the annotation card')
  assert.equal(store.note?.text, 'Avant')
  assert.equal(store.note?.align, 'center')
  store.notePress({ kind: 'enter' })
  assert.equal(store.canUndo, false, 'closing it untouched is no edit')

  store.openEditor([note.id])
  store.notePress({ kind: 'text', value: 'Après' })
  store.notePress({ kind: 'enter' })
  assert.equal(store.doc.annotations[0].text, 'Après')
  store.undo()
  assert.equal(store.doc.annotations[0].text, 'Avant')

  store.openEditor([note.id])
  store.notePress({ kind: 'text', value: '  ' })
  store.notePress({ kind: 'enter' })
  assert.equal(store.doc.annotations.length, 0, 'emptied: gone')
  store.undo()
  assert.equal(store.doc.annotations.length, 1, 'one Ctrl+Z brings it back')
})

test('on close the annotation grows to the height its text took, rounded up to a row, and never shrinks', () => {
  const { store } = selectedActivity()
  store.createNoteAfterSelection()          // 10:30–10:45, rows of 15 minutes
  store.notePress({ kind: 'text', value: 'un texte long\nsur plusieurs lignes' })
  store.commitNote(50)                        // 50 minutes of text: four rows
  assert.equal(store.doc.annotations[0].end, '11:30')

  store.openEditor(store.selection.ids)
  store.notePress({ kind: 'text', value: 'court' })
  store.commitNote(5)
  assert.equal(store.doc.annotations[0].end, '11:30', 'a shorter text does not shrink what was grown')
})

// ── the drag: right to left makes an annotation ──────────────────────────

const METRICS = evenMetrics(112, 1.2)
const NO_MODS = { copy: false }

/** A press on empty grid in column 0 at 14:00 on `twoTracks()`, the gesture begun. */
function pressingEmptyGrid() {
  const camped = twoTracks()
  const store = createStore(camped.doc, 'edit')
  const layout = layoutBoard(camped.doc, SHOW)
  const minutes = 14 * 60
  const at = { x: 0.5 * METRICS.colWidth, y: (minutes - 7 * 60) * METRICS.pxPerMinute }
  store.clickBoard({ activityId: null, column: 0 })
  assert.equal(store.beginGesture({ kind: 'create', spot: { column: 0, dayId: layout.columns[0].dayId, trackId: layout.columns[0].trackId, minutes }, }, METRICS, at), true)
  return { ...camped, store, at }
}

test('a drag that goes right to left makes an annotation, and one that goes left to right an activity', () => {
  const left = pressingEmptyGrid()
  left.store.pointerAt({ x: left.at.x - 40, y: left.at.y + 60 }, NO_MODS)
  const shown = left.store.preview
  assert.equal(shown?.kind === 'create' && shown.note, true, 'the outline says it is an annotation as soon as the pointer passes left')
  left.store.pointerAt({ x: left.at.x - 40, y: left.at.y + 4 * 15 * METRICS.pxPerMinute }, NO_MODS)
  left.store.commitGesture()
  assert.equal(left.store.doc.annotations.length, 1)
  assert.equal(left.store.doc.activities.length, 1, 'no activity was made')
  const [note] = left.store.doc.annotations
  assert.deepEqual([note.trackId, note.start, note.end], [left.lynx.id, '14:00', '15:00'])
  assert.equal(left.store.note?.id, note.id, 'its card opens on release')

  const right = pressingEmptyGrid()
  right.store.pointerAt({ x: right.at.x + 40, y: right.at.y + 4 * 15 * METRICS.pxPerMinute }, NO_MODS)
  assert.equal((right.store.preview as { note?: boolean }).note, false)
  right.store.commitGesture()
  assert.equal(right.store.doc.annotations.length, 0)
  assert.equal(right.store.doc.activities.length, 2)
})

test('crossing back to the right before letting go makes an activity after all', () => {
  const { store, at } = pressingEmptyGrid()
  store.pointerAt({ x: at.x - 40, y: at.y + 60 }, NO_MODS)
  store.pointerAt({ x: at.x + 10, y: at.y + 60 }, NO_MODS)
  const shown = store.preview
  assert.equal(shown?.kind === 'create' && shown.note, false)
  store.commitGesture()
  assert.equal(store.doc.annotations.length, 0)
})

// ── the alias, the conversions and the menus ────────────────────────────

test('the card of an activity offers « Text → annotation » in its Category list, and picking it turns the activity into an annotation', () => {
  const { store, id } = selectedActivity()
  const untouched = store.doc
  assert.equal(store.openEditor([id]), true)
  store.editorPress({ kind: 'focus', field: 'category', open: true })
  const rows = store.editor?.suggestions ?? []
  const alias = rows.findIndex((r) => 'kind' in r && r.kind === 'alias')
  assert.ok(alias >= 0, 'the list offers the alias')
  assert.equal(alias, rows.length - 1, 'last, after the real Categories')
  store.editorPress({ kind: 'pick', index: alias })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.doc.activities.length, 0)
  assert.deepEqual(store.doc.annotations.map((a) => [a.id, a.text]), [[id, 'Grand jeu']], 'same id, the name as the text')
  assert.deepEqual(store.selection.ids, [id], 'still selected')
  store.undo()
  assert.equal(store.doc, untouched, 'one Ctrl+Z puts the activity back')
})

test('the store turns the selected activities into annotations and back, as one undo entry each', () => {
  const { store, id, doc } = selectedActivity()
  assert.equal(store.turnIntoAnnotation(), true)
  assert.equal(store.doc.annotations.length, 1)
  assert.deepEqual(store.selection.ids, [id])
  assert.equal(store.turnIntoActivity(), true)
  assert.equal(store.doc.annotations.length, 0)
  assert.deepEqual(store.doc.activities.map((a) => [a.id, a.label]), [[id, 'Grand jeu']])
  assert.equal(store.undo(), true)
  assert.equal(store.undo(), true)
  assert.equal(store.doc, doc)
  assert.equal(store.turnIntoActivity(), false, 'no annotation selected: nothing to turn')
})

test('the context menu offers a new annotation on a slot, the alias under Category, and an annotation its own entries', () => {
  const { doc, id, day, lynx } = twoTracks()
  const labels = (items: ReturnType<typeof menuFor>) => items.flatMap((i) => (i.type === 'item' || i.type === 'submenu' ? [i.label] : []))
  assert.ok(labels(menuFor(doc, { selected: [], pointing: 'slot', canPaste: false })).includes('New annotation here'))

  const onActivity = menuFor(doc, { selected: [id], pointing: 'activity', canPaste: false })
  const category = onActivity.find((i) => i.type === 'submenu' && i.label === 'Category')
  assert.ok(category && category.type === 'submenu')
  const alias = category.items.find((i) => i.type === 'item' && i.action.kind === 'to-annotation')
  assert.ok(alias && alias.type === 'item' && alias.label === 'Text → annotation')

  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '12:00', end: '12:15', text: 'n', align: 'center' })
  const onNote = menuFor(withNote, { selected: [withNote.annotations[0].id], pointing: 'activity', canPaste: false })
  assert.deepEqual(onNote.flatMap((i) => (i.type === 'item' || i.type === 'submenu' ? [i.label] : [])),
    ['Edit…', 'Alignment', 'Turn into an activity', 'Cut', 'Copy selection', 'Paste', 'Extend to whole day', 'Delete', 'New activity here', 'New annotation here', 'Help'])
  const align = onNote.find((i) => i.type === 'submenu' && i.label === 'Alignment')
  assert.ok(align && align.type === 'submenu')
  assert.deepEqual(align.items.map((i) => i.type === 'item' ? [i.label, i.checked === true] : null),
    [['Left', false], ['Centre', true], ['Right', false]])
})

test('abandoning a created annotation leaves the document exactly as clean as it was', () => {
  const { store } = selectedActivity()
  assert.equal(store.dirty, false)
  store.createNoteAfterSelection()
  assert.equal(store.dirty, true)
  store.notePress({ kind: 'escape' })
  assert.equal(store.dirty, false, 'the create went with it')
  assert.equal(store.canRedo, false)
})

// ── ticket 03: an annotation moves like an activity ─────────────────────

test('the model moves, resizes, copies and removes an annotation by its id, as it does an activity', () => {
  const { doc, day, lynx, grizzlis } = twoTracks()
  const made = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '12:00', end: '12:30', text: 'Mot', align: 'right' })
  const id = made.annotations[0].id

  const moved = moveActivity(made, id, { trackId: grizzlis.id, start: '13:00', end: '13:30' })
  assert.deepEqual(moved.annotations[0], { ...made.annotations[0], trackId: grizzlis.id, start: '13:00', end: '13:30' })
  assert.equal(moved.activities.length, 1, 'an annotation stays an annotation')

  assert.equal(moveActivity(made, id, { trackId: null }).annotations[0].trackId, undefined, 'null = the whole Day')
  assert.deepEqual([resizeActivity(made, id, { end: '13:00' }).annotations[0].end], ['13:00'])
  assert.throws(() => resizeActivity(made, id, { end: '11:00' }), /not after/)

  const copied = copyActivity(made, id, { dayId: day.id, trackId: grizzlis.id, start: '14:00', end: '14:30' })
  assert.equal(copied.annotations.length, 2)
  assert.notEqual(copied.annotations[1].id, id, 'a fresh id')
  assert.deepEqual([copied.annotations[1].text, copied.annotations[1].align, copied.annotations[1].start], ['Mot', 'right', '14:00'])

  assert.equal(removeActivity(copied, [id]).annotations.length, 1)
  assert.equal(removeActivity(copied, [id, 'nope']).annotations.length, 1)
})

/** `twoTracks()` plus one annotation on Lynx at 12:00–12:30, an editing store with it selected. */
function selectedNote() {
  const camped = twoTracks()
  const doc = addAnnotation(camped.doc, { dayId: camped.day.id, trackId: camped.lynx.id, start: '12:00', end: '12:30', text: 'Mot', align: 'right' })
  const note = doc.annotations[0]
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: note.id, column: 0 })
  return { ...camped, doc, note, store }
}

/** The pixel point of column `column` (its middle) at `time`. */
const pointAt = (column: number, time: string) =>
  ({ x: (column + 0.5) * METRICS.colWidth, y: (minutesOf(time) - 7 * 60) * METRICS.pxPerMinute })

/** Drag whatever `subject` is from `from` to `to` in three points, and let go. */
function drag(store: ReturnType<typeof createStore>, subject: Parameters<ReturnType<typeof createStore>['beginGesture']>[0],
  from: { x: number; y: number }, to: { x: number; y: number }, mods = NO_MODS) {
  assert.equal(store.beginGesture(subject, METRICS, from), true, 'the gesture did not start')
  for (const part of [1 / 3, 2 / 3, 1]) store.pointerAt({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }, mods)
  store.commitGesture()
}

test('dragging an annotation moves it in time and across Tracks, and it stays an annotation with its id and text', () => {
  const { store, note, grizzlis } = selectedNote()
  drag(store, { kind: 'move', ids: [note.id] }, pointAt(0, '12:15'), pointAt(1, '14:15'))
  const [moved] = store.doc.annotations
  assert.deepEqual([moved.id, moved.text, moved.align], [note.id, 'Mot', 'right'])
  assert.deepEqual([moved.trackId, moved.start, moved.end], [grizzlis.id, '14:00', '14:30'])
  assert.deepEqual(store.selection.ids, [note.id])
  assert.equal(store.undo(), true, 'one gesture, one undo entry')
  assert.equal(store.doc.annotations[0].start, '12:00')
})

test('D + arrow steps a selected annotation, and a mixed block moves as one', () => {
  const { store, note, id, doc } = selectedNote()
  assert.equal(store.moveSelection('down'), true)
  assert.equal(store.doc.annotations[0].start, '12:15')
  store.clickBoard({ activityId: id, column: 0, add: true })
  assert.deepEqual([...store.selection.ids].sort(), [id, note.id].sort())
  store.moveSelection('down')
  assert.deepEqual([store.doc.annotations[0].start, store.doc.activities[0].start], ['12:30', '10:15'], 'both moved by one row')
  assert.equal(doc.activities[0].start, '10:00')
})

test('Ctrl-dragging or C + arrow copies an annotation, leaving the original', () => {
  const { store, note } = selectedNote()
  drag(store, { kind: 'move', ids: [note.id] }, pointAt(0, '12:15'), pointAt(1, '12:15'), { copy: true })
  assert.equal(store.doc.annotations.length, 2)
  assert.equal(store.doc.annotations[0].trackId, note.trackId, 'the original stays')
  const copy = store.doc.annotations[1]
  assert.notEqual(copy.id, note.id)
  assert.deepEqual([copy.text, copy.align], ['Mot', 'right'])
  assert.deepEqual(store.selection.ids, [copy.id], 'the copy is what is selected')

  const keyed = selectedNote()
  assert.equal(keyed.store.copyStep('down'), true)
  assert.equal(keyed.store.doc.annotations.length, 2)
  assert.equal(keyed.store.doc.annotations[1].start, '12:15')
})

test('the top and bottom edges resize an annotation, by the pointer and by E + arrow', () => {
  const { store, note } = selectedNote()
  drag(store, { kind: 'resize-end', id: note.id }, pointAt(0, '12:30'), pointAt(0, '13:00'))
  assert.deepEqual([store.doc.annotations[0].start, store.doc.annotations[0].end], ['12:00', '13:00'])
  drag(store, { kind: 'resize-start', id: note.id }, pointAt(0, '12:00'), pointAt(0, '11:30'))
  assert.equal(store.doc.annotations[0].start, '11:30')
  assert.equal(store.resizeSelection('end', 'up'), true)
  assert.equal(store.doc.annotations[0].end, '12:45')
})

test('a side edge flips an annotation between its Track and the whole Day, by the pointer and by E + arrow', () => {
  const { store, note, lynx } = selectedNote()
  drag(store, { kind: 'span', id: note.id, side: 'right' }, pointAt(0, '12:15'), { x: pointAt(0, '12:15').x + 60, y: pointAt(0, '12:15').y })
  assert.equal(store.doc.annotations[0].trackId, undefined, 'across the whole Day')
  assert.equal(store.spanSelection('left'), true)
  assert.equal(store.doc.annotations[0].trackId, lynx.id, 'back onto the cursor’s Track')
  assert.equal(store.spanSelection('right'), true)
  assert.equal(store.doc.annotations[0].trackId, undefined)
})


test('the lasso takes annotations as well as activities, and Ctrl-click builds a mixed selection', () => {
  const { store, note, id } = selectedNote()
  store.clickBoard({ activityId: null, column: 0 })
  const from = pointAt(0, '09:00')
  assert.equal(store.beginGesture({ kind: 'lasso' }, METRICS, { x: from.x, y: from.y }), true)
  store.pointerAt({ x: from.x + 20, y: pointAt(0, '12:45').y }, NO_MODS)
  store.commitGesture()
  assert.deepEqual([...store.selection.ids].sort(), [id, note.id].sort(), 'the activity at 10:00 and the note at 12:00')
})

test('copy, cut and paste carry both kinds, and delete takes both', () => {
  const { store, note, id } = selectedNote()
  store.clickBoard({ activityId: id, column: 0, add: true })
  assert.equal(store.copySelection(), true)
  assert.equal(store.pasteClipboard(), true)
  assert.equal(store.doc.activities.length, 2)
  assert.equal(store.doc.annotations.length, 2)
  assert.equal(store.doc.annotations.every((a) => a.text === 'Mot'), true)
  assert.equal(store.selection.ids.length, 2, 'the pasted pair is selected')
  assert.equal(store.undo(), true, 'one paste, one undo entry')
  assert.equal(store.doc.annotations.length, 1)

  store.clickBoard({ activityId: note.id, column: 0 })
  store.clickBoard({ activityId: id, column: 0, add: true })
  assert.equal(store.cutSelection(), true)
  assert.deepEqual([store.doc.activities.length, store.doc.annotations.length], [0, 0])
  assert.equal(store.canPaste, true)
})

test('the alias and the activity-only edits touch only the activities of a mixed selection', () => {
  const { store, note, id } = selectedNote()
  store.clickBoard({ activityId: id, column: 0, add: true })
  assert.equal(store.turnIntoAnnotation(), true)
  assert.deepEqual([store.doc.activities.length, store.doc.annotations.length], [0, 2], 'the activity became one; the note stayed')
  assert.equal(store.doc.annotations.some((a) => a.id === note.id && a.text === 'Mot'), true)
})

test('the whole-Day entry is offered for one item only: not for an activity selected with a note', () => {
  const { doc, id, day, lynx } = twoTracks()
  const withNote = addAnnotation(doc, { dayId: day.id, trackId: lynx.id, start: '12:00', end: '12:15', text: 'n' })
  const labelsOf = (selected: string[]) =>
    menuFor(withNote, { selected, pointing: 'activity', canPaste: false }).flatMap((i) => (i.type === 'item' ? [i.label] : []))
  assert.equal(labelsOf([id]).includes('Extend to whole day'), true)
  assert.equal(labelsOf([id, withNote.annotations[0].id]).includes('Extend to whole day'), false)
})

// ── ticket 04: the arrows reach annotations ──────────────────────────────

/** Two Tracks. Lynx: an activity 10:00–11:00, a note 10:00–10:15 (same start),
 *  a note 12:00–12:15. Grizzlis: a note 10:30–10:45. A whole-Day note at 14:00. */
function walking() {
  const camped = twoTracks()
  const { day, lynx, grizzlis } = camped
  let doc = camped.doc
  const note = (trackId: string | undefined, start: string, end: string, text: string) => {
    doc = addAnnotation(doc, { dayId: day.id, ...(trackId === undefined ? {} : { trackId }), start, end, text })
    return doc.annotations[doc.annotations.length - 1].id
  }
  const same = note(lynx.id, '10:00', '10:15', 'même début')
  const noon = note(lynx.id, '12:00', '12:15', 'midi')
  const beside = note(grizzlis.id, '10:30', '10:45', 'à côté')
  const band = note(undefined, '14:00', '14:15', 'toute la journée')
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: camped.id, column: 0 })
  return { ...camped, doc, store, same, noon, beside, band }
}

test('↓ walks a column through its activities and annotations by start, an activity before a note at the same start', () => {
  const { store, id, same, noon, band } = walking()
  const seen = [id]
  for (let i = 0; i < 3; i += 1) { store.walk('down'); seen.push(store.selection.ids[0]) }
  assert.deepEqual(seen, [id, same, noon, band], 'activity, the note starting with it, noon, then the whole-Day note')
  store.walk('down')
  assert.deepEqual(store.selection.ids, [band], 'the end of the column stays put')
  store.walk('up')
  assert.deepEqual(store.selection.ids, [noon])
})

test('→ lands on the annotation nearest in time, and a whole-Day annotation is on the path of every column', () => {
  const { store, beside, band, id } = walking()
  store.walk('right')
  assert.deepEqual(store.selection.ids, [beside], 'Grizzlis holds only the note at 10:30')
  store.walk('down')
  assert.deepEqual(store.selection.ids, [band], 'the whole-Day note is below it in this column too')
  store.walk('left')
  assert.deepEqual(store.selection.ids, [band], 'back in the first column, the same whole-Day note is the nearest in time')
  assert.notEqual(id, band)
})

test('an annotation on a Track its Day hides cannot be reached', () => {
  const { doc, day, grizzlis, store, beside, id } = walking()
  const hidden = createStore(hideTrack(doc, day.id, grizzlis.id), 'edit')
  hidden.clickBoard({ activityId: id, column: 0 })
  hidden.walk('right')
  assert.equal(hidden.selection.ids.includes(beside), false)
  assert.equal(store.doc.annotations.some((a) => a.id === beside), true, 'kept in the document, as everywhere')
})

test('Delete removes a selected annotation in one undoable step, and the ring goes to the item above it', () => {
  const { store, note, id, doc } = selectedNote()
  assert.equal(store.deleteSelection(), true)
  assert.equal(store.doc.annotations.length, 0)
  assert.deepEqual(store.selection.ids, [id], 'the activity above it on the same column, as for any item')
  store.undo()
  assert.equal(store.doc, doc)
  assert.deepEqual(store.selection.ids, [note.id])
})

test('Ctrl+Enter in an annotation card writes it and opens the next item of the board, whatever its kind; Ctrl+Shift+Enter the previous one', () => {
  const { store, id, same, noon, band } = walking()
  // reading order of the first column: the activity, the note starting with it, noon, the whole-Day note
  store.openEditor([same])
  store.notePress({ kind: 'text', value: 'réécrit' })
  store.notePress({ kind: 'enter', chain: 1 })
  assert.equal(store.doc.annotations.find((a) => a.id === same)?.text, 'réécrit', 'the card was written')
  assert.deepEqual(store.selection.ids, [noon])
  assert.equal(store.note?.id, noon, 'the next annotation’s card is open')

  store.notePress({ kind: 'enter', chain: -1 })
  assert.equal(store.note?.id, same, 'and back')
  store.notePress({ kind: 'enter', chain: -1 })
  assert.equal(store.editor?.activityIds[0], id, 'before the note comes the activity: its own card opens')
  const openNote = () => store.note?.id
  assert.equal(openNote(), undefined)
  store.editorPress({ kind: 'enter', chain: 1 })
  assert.equal(openNote(), same, 'and from the activity forwards, the note')
  assert.equal(band !== undefined, true)
})

test('chaining from the last item of the board closes the card and opens nothing', () => {
  const { store, beside } = walking()
  // Grizzlis comes after Lynx, and the whole-Day note was already read in Lynx
  store.openEditor([beside])
  store.notePress({ kind: 'enter', chain: 1 })
  assert.equal(store.note, null)
  assert.equal(store.editor, null)
})

// ── several annotations in one card ──────────────────────────────────────

/** Three notes on Lynx: 'a' left, 'b' right, 'c' left; all selected. */
function threeNotes() {
  const camped = twoTracks()
  let doc = camped.doc
  for (const [start, text, align] of [['08:00', 'a', 'left'], ['09:00', 'b', 'right'], ['12:00', 'c', 'left']] as const) {
    doc = addAnnotation(doc, { dayId: camped.day.id, trackId: camped.lynx.id, start, end: `${start.slice(0, 2)}:15`, text, align })
  }
  const ids = doc.annotations.map((a) => a.id)
  const store = createStore(doc, 'edit')
  store.clickBoard({ activityId: ids[0], column: 0 })
  store.clickBoard({ activityId: ids[1], column: 0, add: true })
  store.clickBoard({ activityId: ids[2], column: 0, add: true })
  return { ...camped, doc, ids, store }
}

test('Enter on several annotations opens one card on all of them, its alignment lit only when they agree', () => {
  const { store, ids } = threeNotes()
  assert.equal(store.openEditor(store.selection.ids), true)
  assert.deepEqual([...(store.note?.ids ?? [])].sort(), [...ids].sort())
  assert.equal(store.note?.align, null, 'left, right, left: none is lit')
  assert.equal(store.note?.textMixed, true, 'the texts differ: the field shows —')
  store.notePress({ kind: 'escape' })

  const agree = threeNotes()
  agree.store.alignSelection('center')
  agree.store.openEditor(agree.store.selection.ids)
  assert.equal(agree.store.note?.align, 'center', 'all centred: that one is lit')
})

test('the card of several writes only what was touched, as one undo entry', () => {
  const { store, ids, doc } = threeNotes()
  store.openEditor(store.selection.ids)
  store.notePress({ kind: 'align', value: 'right' })
  store.notePress({ kind: 'enter' })
  assert.deepEqual(store.doc.annotations.map((a) => a.align), ['right', 'right', 'right'])
  assert.deepEqual(store.doc.annotations.map((a) => a.text), ['a', 'b', 'c'], 'the texts were not touched')
  assert.deepEqual(store.selection.ids.length, 3, 'still selected')
  store.undo()
  assert.equal(store.doc, doc, 'one Ctrl+Z')
  assert.equal(ids.length, 3)

  store.openEditor(store.selection.ids)
  store.notePress({ kind: 'text', value: 'Réveil chefs' })
  store.notePress({ kind: 'enter' })
  assert.deepEqual(store.doc.annotations.map((a) => a.text), ['Réveil chefs', 'Réveil chefs', 'Réveil chefs'], 'the same note at several places')
  assert.deepEqual(store.doc.annotations.map((a) => a.align), ['left', 'right', 'left'], 'the alignments were not touched')
})

test('no chain from the card of several, and Enter on a mixed selection opens the activity card', () => {
  const { store } = threeNotes()
  store.openEditor(store.selection.ids)
  store.notePress({ kind: 'enter', chain: 1 })
  assert.equal(store.note, null)
  assert.equal(store.editor, null, 'it closed and opened nothing')

  const mixed = selectedActivity()
  const note = addAnnotation(mixed.store.doc, { dayId: mixed.day.id, trackId: mixed.lynx.id, start: '12:00', end: '12:15', text: 'n' })
  const both = createStore(note, 'edit')
  both.clickBoard({ activityId: mixed.id, column: 0 })
  both.clickBoard({ activityId: note.annotations[0].id, column: 0, add: true })
  assert.equal(both.openEditor(both.selection.ids), true)
  assert.deepEqual(both.editor?.activityIds, [mixed.id], 'the card of activities, for the activity')
  assert.equal(both.note, null)
})

// ── emptying a note keeps a selection ────────────────────────────────────

test('emptying an annotation selects the one before it in its column, else the one after, else nothing', () => {
  // before: the activity at 10:00 is above the note at 12:00
  const { store, note, id } = selectedNote()
  store.openEditor([note.id])
  store.notePress({ kind: 'text', value: '' })
  store.notePress({ kind: 'enter' })
  assert.equal(store.doc.annotations.length, 0)
  assert.deepEqual(store.selection.ids, [id], 'the previous one, as when an activity is deleted')

  // after: nothing above, something below
  const camped = twoTracks()
  let doc = addAnnotation(camped.doc, { dayId: camped.day.id, trackId: camped.grizzlis.id, start: '08:00', end: '08:15', text: 'premier' })
  doc = addAnnotation(doc, { dayId: camped.day.id, trackId: camped.grizzlis.id, start: '09:00', end: '09:15', text: 'second' })
  const [first, second] = doc.annotations.map((a) => a.id)
  const next = createStore(doc, 'edit')
  next.clickBoard({ activityId: first, column: 1 })
  next.openEditor([first])
  next.notePress({ kind: 'text', value: '   ' })
  next.notePress({ kind: 'enter' })
  assert.deepEqual(next.selection.ids, [second], 'the next one when there is no previous')

  // alone in its column: nothing is selected, and the keyboard keeps its column
  const alone = addAnnotation(camped.doc, { dayId: camped.day.id, trackId: camped.grizzlis.id, start: '08:00', end: '08:15', text: 'seul' })
  const only = createStore(alone, 'edit')
  only.clickBoard({ activityId: alone.annotations[0].id, column: 1 })
  const cursor = only.selection.cursor
  only.openEditor([alone.annotations[0].id])
  only.notePress({ kind: 'text', value: '' })
  only.notePress({ kind: 'enter' })
  assert.deepEqual(only.selection.ids, [])
  assert.deepEqual(only.selection.cursor, cursor)
})

test('Ctrl+Enter on an emptied annotation deletes it and still opens the next item', () => {
  const { store, same, noon } = walking()
  store.openEditor([same])
  store.notePress({ kind: 'text', value: '' })
  store.notePress({ kind: 'enter', chain: 1 })
  assert.equal(store.doc.annotations.some((a) => a.id === same), false, 'emptied: gone')
  assert.equal(store.note?.id, noon, 'and the next one is open')
  assert.deepEqual(store.selection.ids, [noon])
})
