// Hiding a Track on a Day (spec: .scratch/picasso-header/, ticket 06): the
// store's verb, the band's menu as data, and the marker the board draws in
// edit mode only — in a field of its own, moving nothing.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf, MenuSub } from '../src/menu.ts'
import { hideTrack, visibleTracks } from '../src/model.ts'
import { createStore } from '../src/store.ts'
import { SHOW, camp, place } from './board-fixtures.ts'

const EDIT = { mode: 'edit' } as const

function fixture() {
  let doc = camp(3, ['A', 'B', 'C'], '2026-07-06')
  const [d1, d2, d3] = doc.days.map((d) => d.id)
  const [a, b, c] = doc.tracks.map((t) => t.id)
  let x: string
  ;[doc, x] = place(doc, { dayId: d2, trackId: b, start: '09:00', end: '10:00', label: 'On B' })
  return { doc, d1, d2, d3, a, b, c, x }
}
const undos = (store: ReturnType<typeof createStore>) => { let n = 0; while (store.undo()) n++; return n }
const trackMenu = (doc: ReturnType<typeof camp>, trackId: string, dayId: string) =>
  menuFor(doc, { selected: [], pointing: 'track', canPaste: false, trackId, dayId, measuredWidth: 15 })
const sub = (items: MenuItem[], label: string) => items.find((i): i is MenuSub => i.type === 'submenu' && i.label === label)!

test('hiding on one Day writes one undo entry, and what sat on the Track comes back unchanged', () => {
  const { doc, d2, b, x } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.setTrackHidden(b, d2, true), true)
  assert.deepEqual(store.doc.days[1].hiddenTrackIds, [b])
  assert.deepEqual(store.doc.activities, doc.activities, 'the activity is still in the document')
  assert.equal(store.setTrackHidden(b, d2, true), true)
  assert.equal(store.setTrackHidden(b, d2, false), true)
  assert.deepEqual(store.doc, doc)
  assert.equal(undos(store), 2)
  assert.equal(store.doc.activities[0].id, x)
})

test('the last Track a Day shows cannot be hidden', () => {
  const { doc, d1, d2, a, b, c } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.setTrackHidden(a, d2, true), true)
  assert.equal(store.setTrackHidden(b, d2, true), true)
  assert.equal(store.setTrackHidden(c, d2, true), false)
  assert.deepEqual(store.doc.days[1].hiddenTrackIds, [a, b])
  assert.equal(store.setTrackHidden(c, d1, true), true, 'another Day is its own question')
  assert.equal(undos(store), 3)
})

test('the verb is inert in show mode and for a Track or Day the planning lacks', () => {
  const { doc, d1, a } = fixture()
  assert.equal(createStore(doc, 'show').setTrackHidden(a, d1, true), false)
  const store = createStore(doc, 'edit')
  assert.equal(store.setTrackHidden('nope', d1, true), false)
  assert.equal(store.setTrackHidden(a, 'nope', true), false)
  assert.equal(store.canUndo, false)
})

test('the band’s menu lists the Day’s Tracks, ticked when shown, and the toggles keep it open', () => {
  const { doc, d1, d2, a, b, c } = fixture()
  const hidden = hideTrack(doc, d2, b)
  const shown = sub(trackMenu(hidden, a, d2), 'Show or hide tracks')
  assert.deepEqual(shown.items.map((i) => [(i as MenuLeaf).label, (i as MenuLeaf).mark]), [['A', 'all'], ['B', 'none'], ['C', 'all']])
  assert.deepEqual(shown.items.map((i) => (i as MenuLeaf).keepOpen), [true, true, true])
  assert.deepEqual((shown.items[1] as MenuLeaf).action, { kind: 'track-visibility', trackId: b, dayId: d2, hidden: false })
  assert.deepEqual((shown.items[0] as MenuLeaf).action, { kind: 'track-visibility', trackId: a, dayId: d2, hidden: true })
  const onD1 = sub(trackMenu(hidden, a, d1), 'Show or hide tracks')
  assert.deepEqual(onD1.items.map((i) => (i as MenuLeaf).mark), ['all', 'all', 'all'])
  assert.deepEqual(shown.items.map((i) => (i as MenuLeaf).disabled), [false, false, false])
  // the last Track a Day shows is ticked and cannot be unticked
  const last = sub(trackMenu(hideTrack(hidden, d1, b), a, d1), 'Show or hide tracks')
  const alone = sub(trackMenu(hideTrack(hideTrack(doc, d1, a), d1, b), a, d1), 'Show or hide tracks')
  assert.deepEqual(last.items.map((i) => (i as MenuLeaf).disabled), [false, false, false])
  assert.deepEqual(alone.items.map((i) => [(i as MenuLeaf).mark, (i as MenuLeaf).disabled]), [['none', false], ['none', false], ['all', true]])
  assert.deepEqual(alone.items.map((i) => (i as MenuLeaf).locked), [undefined, undefined, true])
  void c
})

test('a one-Track camp has nothing to hide', () => {
  const doc = camp(2, ['Seule'])
  const items = trackMenu(doc, doc.tracks[0].id, doc.days[0].id)
  assert.ok(!items.some((i) => i.type === 'submenu' && /hide/i.test(i.label)))
})

test('a hidden Track leaves a marker in edit mode, at the end of the Day’s columns, and not in show mode', () => {
  const { doc, d2, b } = fixture()
  const hidden = hideTrack(doc, d2, b)
  const shown = layoutBoard(hidden, SHOW)
  const edited = layoutBoard(hidden, EDIT)
  assert.equal(shown.hiddenMarkers, undefined)
  assert.deepEqual(edited.hiddenMarkers, [{ dayId: d2, column: 4, tracks: [{ trackId: b, label: 'B' }] }])
  assert.equal(layoutBoard(doc, EDIT).hiddenMarkers?.length, 0)
})

test('the marker moves no column, span, lane or offset', () => {
  const { doc, d2, a, b } = fixture()
  const hidden = hideTrack(hideTrack(doc, d2, b), doc.days[0].id, a)
  const shown = layoutBoard(hidden, SHOW)
  const edited = layoutBoard(hidden, EDIT)
  assert.deepEqual(edited.columns, shown.columns)
  assert.deepEqual(edited.headerRows, shown.headerRows)
  assert.deepEqual(edited.boxes, shown.boxes)
  assert.equal(edited.columns.length, 2 + 2 + 3)
})

test('a Day showing every Track has no marker, and one showing none has nowhere to put it', () => {
  const { doc, d2, a, b, c } = fixture()
  assert.deepEqual(layoutBoard(doc, EDIT).hiddenMarkers, [])
  let none = doc
  for (const t of [a, b, c]) none = hideTrack(none, d2, t)
  assert.deepEqual(layoutBoard(none, EDIT).hiddenMarkers, [])
  assert.equal(visibleTracks(none, d2).length, 0)
})
