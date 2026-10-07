// Edit mode: the invariant that protects it, and the memory that chooses it
// (spec: .scratch/picasso-editing-foundation/, ticket 02).
//
// Two halves of one rule — a mode decides what a reader may DO, never what the
// document says nor where anything is drawn:
//
//  · the geometry is the same geometry in show and in edit. The invariant is
//    graded (notes 35) and `src/board/layout.ts` says why; what is asserted
//    here is the add-only half, and it is asserted BEFORE the first edit-only
//    affordance exists. Written after, it would be an assertion about code
//    that already violates it.
//  · the mode is remembered per document, OUTSIDE the document, and a file
//    opens in show mode unless this machine last left that very document in
//    edit mode.
//
// Black-box, like every test here: documents in, plain data out.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { modeKey, openingMode, rememberMode } from '../src/mode.ts'
import type { ModeMemory } from '../src/mode.ts'
import { hideTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { sampleCamp } from '../dev/sample-camp.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const EDIT = { mode: 'edit' } as const

/**
 * A camp holding one of everything the geometry has an opinion about: a Day
 * that hides a Track, two activities overlapping on one Track (so lanes are
 * assigned), a common activity across a whole Day (so a band is laid, and one
 * timeline box is inset under it), and an evening that runs past the grid's
 * last hour (so something is reported out of bounds).
 */
function mixedCamp(): PlanningDoc {
  let doc = camp(3, ['Louveteaux', 'Éclaireurs', 'Pionniers'])
  doc = hideTrack(doc, doc.days[1].id, doc.tracks[1].id)
  const [day1, , day3] = doc.days.map((d) => d.id)
  const [first, , third] = doc.tracks.map((t) => t.id)
  doc = place(doc, { dayId: day1, trackId: first, start: '09:00', end: '10:30', label: 'Montage des tentes' })[0]
  doc = place(doc, { dayId: day1, trackId: first, start: '10:00', end: '11:15', label: 'Corvée de bois' })[0]
  doc = place(doc, { dayId: day1, start: '12:00', end: '13:00', label: 'Repas' })[0]
  doc = place(doc, { dayId: day3, trackId: third, start: '22:00', end: '23:30', label: 'Veillée des étoiles' })[0]
  return doc
}

/** The documents worth laying out twice: a planning with nothing in it yet,
 *  the mixed camp above, and the development camp in full. */
const documents: Array<[string, PlanningDoc]> = [
  ['a planning with no activities', camp(2, [''])],
  ['a camp with bands, lanes, a hidden Track and a late evening', mixedCamp()],
  ['the development camp', sampleCamp()],
]

test('the same planning produces the same columns, gridlines, header rows and boxes in both modes', () => {
  for (const [what, doc] of documents) {
    const shown = layoutBoard(doc, SHOW)
    const edited = layoutBoard(doc, EDIT)
    assert.deepEqual(edited.columns, shown.columns, `${what}: the columns moved`)
    assert.deepEqual(edited.gridlines, shown.gridlines, `${what}: the gridlines moved`)
    assert.deepEqual(edited.headerRows, shown.headerRows, `${what}: the header band changed`)
    assert.deepEqual(edited.boxes, shown.boxes, `${what}: the activity boxes moved`)
  }
  // …and the fixtures really do exercise the four, or the identities above
  // would hold of nothing at all
  const busy = layoutBoard(mixedCamp(), SHOW)
  assert.ok(busy.columns.length > 0 && busy.gridlines.length > 0)
  assert.ok(busy.headerRows.length > 0 && busy.boxes.length > 0)
  assert.ok(busy.boxes.some((b) => b.common), 'the mixed camp must lay a band')
  assert.ok(busy.boxes.some((b) => b.lanes > 1), 'the mixed camp must assign lanes')
  assert.ok(busy.outOfBounds.length > 0, 'the mixed camp must report an activity past the last hour')
})

test('edit mode may only ADD: every field the show layout produces, it produces identically', () => {
  // The general form of the rule, so that a field invented later is covered
  // without anyone remembering to come back here: edit mode's own affordances
  // (the phantom Day, the hidden-Track marker) belong in fields of their own,
  // and every field show mode fills must survive untouched beside them.
  for (const [what, doc] of documents) {
    const shown = layoutBoard(doc, SHOW) as unknown as Record<string, unknown>
    const edited = layoutBoard(doc, EDIT) as unknown as Record<string, unknown>
    for (const field of Object.keys(shown)) {
      assert.deepEqual(edited[field], shown[field], `${what}: edit mode changed ${field}`)
    }
  }
})

/** A mode memory backed by a Map: what `localStorage` is to this module,
 *  minus the browser. `seen` is the test's window onto what was written. */
function memory(): ModeMemory & { seen: Map<string, string> } {
  const seen = new Map<string, string>()
  return {
    seen,
    get: (key) => seen.get(key) ?? null,
    set: (key, value) => { seen.set(key, value) },
  }
}

test('a document nobody has edited on this machine opens in show mode', () => {
  const store = memory()
  assert.equal(openingMode(store, 'camp-ete'), 'show')
  // including when there is no storage to answer at all — the kernel's
  // accessors degrade to "unset" rather than throwing, and "unset" is a
  // first-time reader, which is show
  const absent: ModeMemory = { get: () => null, set: () => {} }
  assert.equal(openingMode(absent, 'camp-ete'), 'show')
})

test('the mode a document was left in is the mode it opens in, and only for that document', () => {
  const store = memory()
  rememberMode(store, 'camp-ete', 'edit')
  assert.equal(openingMode(store, 'camp-ete'), 'edit')
  // the point of the per-document key: a planning I am building must not make
  // the picasso a co-leader just sent me editable
  assert.equal(openingMode(store, 'camp-paques'), 'show')
  // and it goes back, so the control is a real toggle and not a one-way door
  rememberMode(store, 'camp-ete', 'show')
  assert.equal(openingMode(store, 'camp-ete'), 'show')
})

test('a remembered value this build does not recognise reads as show mode', () => {
  const store = memory()
  // hand-edited storage, another app's key collision, or a mode a later
  // version writes that this one has never heard of: every one of them must
  // land on the mode where nothing can be damaged, never throw and never be
  // taken for edit
  for (const value of ['', 'EDIT', 'Edit', 'print', 'phone', '{"mode":"edit"}', 'true']) {
    store.seen.set(modeKey('camp-ete'), value)
    assert.equal(openingMode(store, 'camp-ete'), 'show', `${JSON.stringify(value)} must not open edit mode`)
  }
})

test('the mode is remembered under the project’s key convention, one entry per document', () => {
  const store = memory()
  rememberMode(store, 'camp-ete', 'edit')
  rememberMode(store, 'camp-paques', 'show')
  const keys = [...store.seen.keys()]
  assert.equal(keys.length, 2, 'two documents, two entries')
  for (const key of keys) assert.match(key, /^picasso-/, 'the kernel’s preference convention')
  assert.deepEqual(keys, [modeKey('camp-ete'), modeKey('camp-paques')])
  assert.ok(modeKey('camp-ete').includes('camp-ete'), 'the key names the document it is about')
})

test('a document saved while in edit mode is byte-identical to the same document saved in show mode', () => {
  // What a save writes into the file is the document block, which is
  // `JSON.stringify(doc)` and nothing else (kernel/src/save.ts). A real save
  // also stamps `modified` — a clock, not a mode — so the thing to compare is
  // the document each path hands the writer.
  const doc = mixedCamp()
  const opened = JSON.stringify(doc)
  const store = memory()

  // read it, as the shell does at boot, and paint
  assert.equal(openingMode(store, doc.docId), 'show')
  layoutBoard(doc, { mode: openingMode(store, doc.docId) })
  const inShow = JSON.stringify(doc)

  // then the toggle: remember the new mode, repaint
  rememberMode(store, doc.docId, 'edit')
  assert.equal(openingMode(store, doc.docId), 'edit')
  layoutBoard(doc, { mode: openingMode(store, doc.docId) })
  const inEdit = JSON.stringify(doc)

  assert.equal(inEdit, inShow, 'switching mode changed the document')
  assert.equal(inEdit, opened, 'laying the board out changed the document')
  // not as a field, under any value: the reader's habit stays off the disk
  assert.ok(!inEdit.includes('"mode"'), 'the document names a mode')
  // while the preference IS kept — somewhere the file never goes
  assert.equal(store.seen.get(modeKey(doc.docId)), 'edit')
})
