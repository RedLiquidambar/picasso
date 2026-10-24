// The activity card: open, type, commit, cancel
// (spec: .scratch/picasso-activity-editor/, ticket 02).
//
// Driven at the store, the way the shell drives it, asserting on the
// document, the selection, dirty and undo — never on markup.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { EditorSession, Suggestion } from '../src/editor.ts'
import { addCategory } from '../src/model.ts'
import { boxOf, camp, last, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['Hiboux', 'Loutres'])
  const [d1] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  const ids: string[] = []
  for (const [trackId, start, end, label] of [
    [hiboux, '09:00', '10:00', 'Jeu de piste'],
    [hiboux, '10:00', '11:00', 'Veillée'],
    [loutres, '09:00', '10:00', 'Veillée'],
  ] as const) {
    const [next, added] = place(doc, { dayId: d1, trackId, start, end, label })
    doc = next
    ids.push(added)
  }
  return { doc, a: ids[0], b: ids[1], c: ids[2] }
}

function select(store: EditorStore, ...ids: string[]) {
  ids.forEach((activityId, i) => store.clickBoard({ activityId, column: boxOf(store.doc, activityId).column, add: i > 0 }))
}

const draftOf = (store: EditorStore) => store.editor as EditorSession | null
const labelOf = (store: EditorStore, id: string) => store.doc.activities.find((x) => x.id === id)?.label

test('opening needs edit mode, a known activity and no card already open', () => {
  const { doc, a } = fixture()
  assert.equal(createStore(doc, 'show').openEditor([a]), false)
  const store = createStore(doc, 'edit')
  assert.equal(store.openEditor(['nope']), false)
  assert.equal(store.editor, null)
  assert.equal(store.openEditor([a]), true)
  assert.equal(draftOf(store)?.draft.label, 'Jeu de piste')
  assert.equal(store.openEditor([a]), false)
})

test('typing then Enter writes the label as one undo entry', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor(store.selection.ids)
  store.editorPress({ kind: 'text', value: 'Nettoyage' })
  assert.equal(labelOf(store, a), 'Jeu de piste', 'nothing is written while typing')
  assert.equal(store.dirty, false)
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Nettoyage')
  assert.equal(store.dirty, true)
  assert.deepEqual(store.selection.ids, [a])
  store.undo()
  assert.equal(labelOf(store, a), 'Jeu de piste')
  assert.equal(store.canUndo, false, 'the whole visit was one entry')
  assert.equal(store.dirty, false)
})

test('Escape puts everything back and writes nothing', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Autre chose' })
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Jeu de piste')
  assert.equal(store.dirty, false)
  assert.equal(store.canUndo, false)
})

test('committing with nothing changed pushes no undo entry', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.commitEditor()
  assert.equal(store.canUndo, false)
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Autre' })
  store.editorPress({ kind: 'text', value: 'Jeu de piste' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.canUndo, false, 'typed back to what it was')
})

test('an empty name is legal', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: '' })
  store.editorPress({ kind: 'enter' })
  assert.equal(labelOf(store, a), '')
})

test('the board is inert while the card is open', () => {
  const { doc, a, b } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor([a])
  assert.equal(store.walk('down'), false)
  assert.equal(store.moveSelection('down'), false)
  assert.equal(store.deleteSelection(), false)
  assert.equal(store.createAfterSelection(), false)
  assert.equal(store.copySelection(), false)
  assert.equal(store.undo(), false)
  store.clickBoard({ activityId: b, column: boxOf(store.doc, b).column })
  assert.deepEqual(store.selection.ids, [a])
  assert.equal(store.doc.activities.length, 3)
})

test('a click on another box commits, then selects it without opening its card', () => {
  const { doc, a, b } = fixture()
  const store = createStore(doc, 'edit')
  select(store, a)
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Raid' })
  store.commitEditor()
  store.clickBoard({ activityId: b, column: boxOf(store.doc, b).column })
  assert.equal(labelOf(store, a), 'Raid')
  assert.deepEqual(store.selection.ids, [b])
  assert.equal(store.editor, null)
})

test('leaving edit mode writes what was typed, as a click away would', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'Perdu' })
  store.setMode('show')
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, a), 'Perdu')
})

test('several activities: a differing name shows mixed and writes only if touched', () => {
  const { doc, a, b, c } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a, b])
  assert.equal(draftOf(store)?.mixed.label, true)
  store.commitEditor()
  assert.equal(store.canUndo, false)
  store.openEditor([b, c])
  assert.equal(draftOf(store)?.mixed.label, false)
  store.editorPress({ kind: 'text', value: 'Feu de camp' })
  store.editorPress({ kind: 'enter' })
  assert.equal(labelOf(store, b), 'Feu de camp')
  assert.equal(labelOf(store, c), 'Feu de camp')
  assert.equal(labelOf(store, a), 'Jeu de piste')
  store.undo()
  assert.equal(labelOf(store, b), 'Veillée')
  assert.equal(labelOf(store, c), 'Veillée')
})

test('Tab with no list open moves between fields and leaves the name as it is', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.openEditor([a])
  store.editorPress({ kind: 'text', value: 'X' })
  for (const key of [{ kind: 'field', step: 1 }, { kind: 'field', step: -1 }, { kind: 'move', step: 1 }, { kind: 'complete' }] as const) {
    assert.equal(store.editorPress(key), true)
  }
  assert.equal(draftOf(store)?.draft.label, 'X')
  assert.equal(last(store.doc.activities).id !== '', true)
})

// ── The name field's search list (ticket 03) ──

/** Two Days of one Track: a target to rename, and a morning's worth of
 *  names already in the planning, two of them the same word in two
 *  Categories. */
function named() {
  let doc = camp(1, ['Hiboux'])
  const [d1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'sport', name: 'Sport de Camp', color: '#2a9d8f', prefix: 'SC' })
  doc = addCategory(doc, { id: 'veillee', name: 'Veillée', color: '#8338ec' })
  const ids: Record<string, string> = {}
  const put = (what: string, start: string, end: string, label: string, categoryId?: string) => {
    const [next, added] = place(doc, { dayId: d1, trackId: hiboux, start, end, label, ...(categoryId === undefined ? {} : { categoryId }) })
    doc = next
    ids[what] = added
  }
  put('target', '08:00', '09:00', '')
  put('grande', '09:00', '10:00', 'Grande veillée', 'veillee')
  put('grandeBis', '10:00', '11:00', 'Grande veillée', 'sport')
  put('grandeAgain', '11:00', '12:00', 'Grande veillée', 'sport')
  put('sport', '12:00', '13:30', 'Sport de camp', 'sport')
  put('bare', '14:00', '15:00', 'Équipe thème')
  return { doc, ids }
}

const listOf = (store: EditorStore) => draftOf(store)?.suggestions as readonly Suggestion[] | null | undefined

test('the list is closed on open, opens with the first keystroke and closes when the text empties', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  assert.equal(listOf(store), null)
  store.editorPress({ kind: 'move', step: 1 })
  assert.equal(draftOf(store)?.highlighted, -1, 'arrows do nothing without a list')
  store.editorPress({ kind: 'text', value: 'g' })
  assert.ok((listOf(store)?.length ?? 0) > 0)
  assert.equal(draftOf(store)?.highlighted, -1, 'nothing is highlighted on open')
  store.editorPress({ kind: 'text', value: '' })
  assert.equal(listOf(store), null)
})

test('one row per (label, Category) pair, alphabetical, matching like the prototype settled', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  const find = (value: string) => {
    store.editorPress({ kind: 'text', value })
    return listOf(store)?.map((s) => `${s.label}|${s.categoryId}`)
  }
  assert.deepEqual(find('grande'), ['Grande veillée|sport', 'Grande veillée|veillee'])
  assert.equal(listOf(store)?.[0].color, '#2a9d8f')
  assert.deepEqual(find('veill'), ['Grande veillée|sport', 'Grande veillée|veillee'], 'any word')
  assert.deepEqual(find('sdc'), ['Sport de camp|sport'], 'the acronym')
  assert.deepEqual(find('port'), ['Sport de camp|sport'], 'a fragment')
  assert.deepEqual(find('sorti'), [], 'no fuzzy matching; open and empty, not closed')
  assert.deepEqual(find('equipe'), ['Équipe thème|null'], 'accents do not matter')
})

test('arrows wrap, and → takes the highlighted row or the first', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  store.editorPress({ kind: 'text', value: 'grande' })
  store.editorPress({ kind: 'move', step: -1 })
  assert.equal(draftOf(store)?.highlighted, 1)
  store.editorPress({ kind: 'move', step: 1 })
  assert.equal(draftOf(store)?.highlighted, 0)
  store.editorPress({ kind: 'move', step: 1 })
  store.editorPress({ kind: 'complete' })
  assert.equal(draftOf(store)?.draft.label, 'Grande veillée')
  assert.equal(draftOf(store)?.categoryId, 'veillee')
  assert.equal(listOf(store), null)

  store.editorPress({ kind: 'text', value: 'grande' })
  store.editorPress({ kind: 'complete' })
  assert.equal(draftOf(store)?.categoryId, 'sport', 'the first when none is highlighted')
})

test('Enter chooses first, validates second; with nothing highlighted it only closes the list', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  store.editorPress({ kind: 'text', value: 'grande' })
  store.editorPress({ kind: 'enter' })
  assert.notEqual(store.editor, null, 'closed the list, not the card')
  assert.equal(listOf(store), null)
  assert.equal(draftOf(store)?.draft.label, 'grande', 'nothing was chosen')
  store.editorPress({ kind: 'text', value: 'grande' })
  store.editorPress({ kind: 'move', step: 1 })
  store.editorPress({ kind: 'enter' })
  assert.notEqual(store.editor, null)
  assert.equal(draftOf(store)?.draft.label, 'Grande veillée')
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
})

test('Escape closes an open list first and abandons the card on the second press', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  store.editorPress({ kind: 'text', value: 'grande' })
  store.editorPress({ kind: 'escape' })
  assert.notEqual(store.editor, null)
  assert.equal(listOf(store), null)
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(labelOf(store, ids.target), '')
})

test('accepting a name sets its Category and leaves the hours alone, in one undo entry', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.target])
  store.editorPress({ kind: 'text', value: 'sdc' })
  store.editorPress({ kind: 'complete' })
  store.editorPress({ kind: 'enter' })
  const after = store.doc.activities.find((a) => a.id === ids.target)
  assert.equal(after?.label, 'Sport de camp')
  assert.equal(after?.categoryId, 'sport')
  assert.deepEqual([after?.start, after?.end], ['08:00', '09:00'])
  store.undo()
  const back = store.doc.activities.find((a) => a.id === ids.target)
  assert.equal(back?.label, '')
  assert.equal(back?.categoryId, undefined)
})

test('a pair without a Category clears the Category on accept', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.grande])
  store.editorPress({ kind: 'text', value: 'equipe' })
  store.editorPress({ kind: 'complete' })
  store.editorPress({ kind: 'enter' })
  assert.equal(store.doc.activities.find((a) => a.id === ids.grande)?.categoryId, undefined)
})

test('a free name writes the name and changes no Category; typing again un-chooses', () => {
  const { doc, ids } = named()
  const store = createStore(doc, 'edit')
  store.openEditor([ids.grande])
  store.editorPress({ kind: 'text', value: 'Équipe' })
  store.editorPress({ kind: 'complete' })
  store.editorPress({ kind: 'text', value: 'Raid nocturne' })
  assert.equal(draftOf(store)?.categoryId, undefined)
  store.editorPress({ kind: 'enter' })
  assert.equal(store.editor, null)
  const after = store.doc.activities.find((a) => a.id === ids.grande)
  assert.equal(after?.label, 'Raid nocturne')
  assert.equal(after?.categoryId, 'veillee')
})
