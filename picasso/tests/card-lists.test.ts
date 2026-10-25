// The card's Responsible and Team rows as LISTS: a row per entry, a blank one
// at the end (spec: .scratch/picasso-activity-says/, ticket 02).
// Driven at the store, as the shell drives it.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { EditorPress, EditorSession } from '../src/editor.ts'
import { addCategory, addResponsible, addTeam, validatePlanning } from '../src/model.ts'
import { camp, last, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(1, ['Hiboux'])
  const dayId = doc.days[0].id
  const trackId = doc.tracks[0].id
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#e76f51' })
  for (const [abbrev, name] of [['MAR', 'Marion Faure'], ['THE', 'Théo Lambert'], ['SOL', 'Soline Marchal'], ['BAS', 'Bastien Thorel']]) {
    doc = addResponsible(doc, { abbrev, name })
  }
  const [marion, theo, soline, bastien] = doc.responsibles.map((r) => r.id)
  for (const name of ['Lynx', 'Castors', 'Écureuils']) doc = addTeam(doc, { name })
  const [lynx, castors] = doc.teams.map((t) => t.id)
  let a: string, b: string
  ;[doc, a] = place(doc, { dayId, trackId, start: '08:00', end: '09:00', label: 'Jeu', responsibleIds: [marion, theo], teamIds: [lynx] })
  ;[doc, b] = place(doc, { dayId, trackId, start: '09:00', end: '10:00', label: 'Autre', responsibleIds: [soline] })
  return { doc, a, b, marion, theo, soline, bastien, lynx, castors }
}

const type = (store: EditorStore, value: string) => store.editorPress({ kind: 'text', value })
const tab = (store: EditorStore, step: 1 | -1 = 1) => store.editorPress({ kind: 'field', step })
const down = (store: EditorStore) => store.editorPress({ kind: 'move', step: 1 })
const up = (store: EditorStore) => store.editorPress({ kind: 'move', step: -1 })
const enter = (store: EditorStore) => store.editorPress({ kind: 'enter' })
const remove = (store: EditorStore, press: Partial<Extract<EditorPress, { kind: 'remove' }>> = {}) => store.editorPress({ kind: 'remove', ...press })
const session = (store: EditorStore) => store.editor as EditorSession
const labels = (store: EditorStore) => (session(store).suggestions ?? []).map((r) => r.label)
const act = (store: EditorStore, id: string) => store.doc.activities.find((x) => x.id === id)!
const opened = (doc: ReturnType<typeof fixture>['doc'], ...ids: string[]) => {
  const store = createStore(doc, 'edit')
  assert.ok(store.openEditor(ids))
  return store
}
/** A card opened on `ids`, on the first row of the Responsible field. */
const onResponsible = (doc: ReturnType<typeof fixture>['doc'], ...ids: string[]) => {
  const store = opened(doc, ...ids)
  tab(store); tab(store)
  assert.equal(session(store).field, 'responsible')
  return store
}

test('Tab enters a list at its first row and the next Tab leaves it, however many rows', () => {
  const { doc, a, marion, theo } = fixture()
  const store = onResponsible(doc, a)
  assert.deepEqual(session(store).lists.responsible, [marion, theo])
  assert.equal(session(store).rows.responsible, 0)
  assert.equal(session(store).draft.responsible, 'Marion Faure')
  tab(store)
  assert.equal(session(store).field, 'team')
  tab(store, -1)
  assert.equal(session(store).field, 'responsible')
  assert.equal(session(store).rows.responsible, 0)
})

test('with the list closed the arrows walk the rows and wrap through the blank one', () => {
  const { doc, a } = fixture()
  const store = onResponsible(doc, a)
  const seen = [session(store).rows.responsible]
  for (let i = 0; i < 3; i++) { down(store); seen.push(session(store).rows.responsible) }
  assert.deepEqual(seen, [0, 1, 2, 0], 'two rows and the blank one')
  assert.equal(session(store).suggestions, null)
  up(store)
  assert.equal(session(store).rows.responsible, 2)
  assert.equal(session(store).draft.responsible, '', 'the blank row')
  up(store)
  assert.equal(session(store).draft.responsible, 'Théo Lambert')
})

test('with the list open the arrows walk the list, not the rows', () => {
  const { doc, a } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, '')
  assert.ok(labels(store).length > 0)
  down(store)
  assert.equal(session(store).highlighted, 0)
  assert.equal(session(store).rows.responsible, 2)
})

test('the blank row searches, offers only who is not already there, and Enter adds the first match', () => {
  const { doc, a, soline, marion, theo } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, '')
  assert.deepEqual(labels(store), ['Bastien Thorel', 'Soline Marchal'], 'Marion and Théo are in the rows above')
  type(store, 'sol')
  enter(store)
  assert.deepEqual(session(store).lists.responsible, [marion, theo, soline])
  assert.equal(session(store).rows.responsible, 3, 'on to a new blank row')
  assert.equal(session(store).draft.responsible, '')
  assert.equal(session(store).suggestions, null)
  assert.deepEqual(act(store, a).responsibleIds, [marion, theo], 'nothing written yet')
})

test('typing on a row replaces the entry on it', () => {
  const { doc, a, bastien, theo } = fixture()
  const store = onResponsible(doc, a)
  type(store, 'bas')
  assert.deepEqual(labels(store), ['Bastien Thorel'])
  enter(store)
  assert.deepEqual(session(store).lists.responsible, [bastien, theo])
  assert.equal(session(store).rows.responsible, 0)
  assert.equal(session(store).draft.responsible, 'Bastien Thorel')
})

test('Delete removes the row and the next takes its place; on the blank row it does nothing', () => {
  const { doc, a, theo } = fixture()
  const store = onResponsible(doc, a)
  remove(store)
  assert.deepEqual(session(store).lists.responsible, [theo])
  assert.equal(session(store).draft.responsible, 'Théo Lambert')
  remove(store)
  assert.deepEqual(session(store).lists.responsible, [])
  assert.equal(session(store).rows.responsible, 0)
  remove(store)
  assert.deepEqual(session(store).lists.responsible, [], 'the blank row has nothing to delete')
})

test('a ✕ removes its row from wherever the card is', () => {
  const { doc, a, marion } = fixture()
  const store = opened(doc, a)
  remove(store, { field: 'responsible', row: 1 })
  assert.deepEqual(session(store).lists.responsible, [marion])
  assert.equal(session(store).field, 'responsible')
  remove(store, { field: 'team', row: 0 })
  assert.deepEqual(session(store).lists.team, [])
  enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [marion])
  assert.equal(act(store, a).teamIds, undefined)
})

test('a click on a row opens that row and its list; a click on the blank row, the full list', () => {
  const { doc, a } = fixture()
  const store = opened(doc, a)
  store.editorPress({ kind: 'focus', field: 'responsible', open: true, row: 1 })
  assert.equal(session(store).field, 'responsible')
  assert.equal(session(store).rows.responsible, 1)
  assert.equal(session(store).draft.responsible, 'Théo Lambert')
  assert.deepEqual(labels(store), ['Bastien Thorel', 'Soline Marchal', 'Théo Lambert'], 'the row being replaced is on offer, Marion is not')
  store.editorPress({ kind: 'focus', field: 'responsible', open: true, row: 'end' })
  assert.equal(session(store).rows.responsible, 2)
  assert.deepEqual(labels(store), ['Bastien Thorel', 'Soline Marchal'])
})

test('a name matching nothing is minted on commit and only then', () => {
  const { doc, a, marion, theo } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, 'Zoé')
  enter(store)
  assert.equal(store.doc.responsibles.length, 4)
  enter(store)
  assert.equal(store.editor, null)
  assert.equal(store.doc.responsibles.length, 5)
  const zoe = last(store.doc.responsibles)
  assert.deepEqual(act(store, a).responsibleIds, [marion, theo, zoe.id])
  assert.deepEqual(validatePlanning(store.doc), { ok: true, problems: [] })
})

test('typing the exact name of an entry already there refuses and changes nothing', () => {
  const { doc, a, marion, theo } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  for (const typed of ['Marion Faure', 'marion faure', 'THE']) {
    type(store, typed)
    assert.deepEqual(session(store).suggestions, [], typed)
    enter(store)
    assert.equal(session(store).refused, true, typed)
  }
  assert.deepEqual(session(store).lists.responsible, [marion, theo])
  enter(store)
  assert.equal(store.doc.responsibles.length, 4, 'no second Marion')
})

test('the same goes for a name about to be minted', () => {
  const { doc, a } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, 'Zoé'); enter(store)
  type(store, 'zoé')
  enter(store)
  assert.equal(session(store).refused, true)
})

test('a list has no « aucune … » row; Category still has one', () => {
  const { doc, a } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, '')
  assert.ok(!(session(store).suggestions ?? []).some((r) => 'kind' in r && r.kind === 'clear'))
  tab(store, -1)
  store.editorPress({ kind: 'focus', field: 'category', open: true })
  assert.ok((session(store).suggestions ?? []).some((r) => 'kind' in r && r.kind === 'clear'))
})

test('over several Activities the sets that differ show — and nothing is written untouched', () => {
  const { doc, a, b, soline } = fixture()
  const store = onResponsible(doc, a, b)
  assert.equal(session(store).mixed.responsible, true)
  assert.equal(session(store).draft.responsible, '')
  assert.deepEqual(session(store).lists.responsible, [])
  // the same set in another order does not disagree
  tab(store); tab(store)
  assert.equal(session(store).mixed.label, true)
  enter(store)
  assert.equal(store.editor, null)
  assert.deepEqual(act(store, b).responsibleIds, [soline])
  assert.equal(store.canUndo, false)
})

test('over several Activities a touched list replaces the whole list on each', () => {
  const { doc, a, b, soline, bastien } = fixture()
  const store = onResponsible(doc, a, b)
  type(store, 'sol'); enter(store)
  type(store, 'bas'); enter(store)
  enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [soline, bastien])
  assert.deepEqual(act(store, b).responsibleIds, [soline, bastien])
})

test('two rows added and one removed is one undo entry; a session that changes nothing is none', () => {
  const { doc, a, theo, soline, bastien } = fixture()
  const store = onResponsible(doc, a)
  remove(store)
  down(store)
  type(store, 'sol'); enter(store)
  type(store, 'bas'); enter(store)
  enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [theo, soline, bastien])
  store.undo()
  assert.deepEqual(act(store, a).responsibleIds, doc.activities.find((x) => x.id === a)!.responsibleIds)
  assert.equal(store.canUndo, false)

  const quiet = onResponsible(doc, a)
  down(quiet); down(quiet)
  type(quiet, 'sol'); enter(quiet)
  remove(quiet, { field: 'responsible', row: 2 })
  enter(quiet)
  assert.equal(quiet.editor, null)
  assert.equal(quiet.canUndo, false, 'added and taken off again: nothing to undo')
})

test('Escape closes an open list, then abandons; a created Activity goes with it', () => {
  const { doc, a } = fixture()
  const store = onResponsible(doc, a)
  down(store); down(store)
  type(store, 'bas')
  store.editorPress({ kind: 'escape' })
  assert.equal(session(store).suggestions, null)
  assert.equal(session(store).draft.responsible, '')
  assert.ok(store.editor)
  remove(store, { field: 'responsible', row: 0 })
  store.editorPress({ kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(act(store, a).responsibleIds?.length, 2, 'nothing written')

  const made = createStore(doc, 'edit')
  made.createHere({ column: 0, dayId: doc.days[0].id, trackId: doc.tracks[0].id, minutes: 12 * 60 })
  assert.ok(made.editor?.created)
  tab(made); tab(made)
  down(made); type(made, 'bas'); enter(made)
  store.editorPress({ kind: 'escape' })
  made.editorPress({ kind: 'escape' })
  assert.equal(made.doc.activities.length, doc.activities.length)
})
