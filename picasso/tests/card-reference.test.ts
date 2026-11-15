// The activity card's three reference rows: Responsible, Category, Team
// (spec: .scratch/picasso-activity-editor/, ticket 04). Driven at the store.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createStore } from '../src/store.ts'
import type { EditorStore } from '../src/store.ts'
import type { EditorPress, EditorSession } from '../src/editor.ts'
import { addCategory, addResponsible, addTeam, setResponsibleMembers } from '../src/model.ts'
import { camp, last, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(1, ['Hiboux'])
  const [d1] = doc.days.map((d) => d.id)
  const [hiboux] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'sport', name: 'Sport de Camp', color: '#2a9d8f', prefix: 'SC' })
  doc = addCategory(doc, { id: 'theme', name: 'Équipe Thème', color: '#8338ec' })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#e76f51' })
  doc = addResponsible(doc, { abbrev: 'ALX', name: 'Alix Brun' })
  doc = addResponsible(doc, { abbrev: 'BEN', name: 'Benoît Colas' })
  doc = addResponsible(doc, { abbrev: 'ET', name: 'Équipe Thème' })
  const [alix, benoit, equipe] = doc.responsibles.map((r) => r.id)
  doc = setResponsibleMembers(doc, equipe, [alix, benoit])
  doc = addTeam(doc, { name: 'Lynx' })
  doc = addTeam(doc, { name: 'Castors' })
  doc = place(doc, { dayId: d1, trackId: hiboux, start: '08:00', end: '09:00', label: 'Jeu' })[0]
  const a = last(doc.activities).id
  return { doc, a, alix, benoit, equipe, dayId: d1, trackId: hiboux }
}

const press = (store: EditorStore, ...keys: EditorPress[]) => keys.forEach((k) => store.editorPress(k))
const type = (store: EditorStore, value: string) => store.editorPress({ kind: 'text', value })
const tab = (store: EditorStore, step: 1 | -1 = 1) => store.editorPress({ kind: 'field', step })
const to = (store: EditorStore, field: EditorSession['field']) => store.editorPress({ kind: 'focus', field })
const enter = (store: EditorStore) => store.editorPress({ kind: 'enter' })
const session = (store: EditorStore) => store.editor as EditorSession
const labels = (store: EditorStore) => (session(store).suggestions ?? []).map((r) => r.label)
const open = (store: EditorStore, ...ids: string[]) => { assert.ok(store.openEditor(ids)) }
const act = (store: EditorStore, id: string) => store.doc.activities.find((x) => x.id === id)!
const isKind = (row: unknown, kind: string) => typeof row === 'object' && row !== null && 'kind' in row && row.kind === kind

test('Tab and Shift+Tab walk name, category, responsible, team and wrap', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  const seen = [session(store).field]
  for (let i = 0; i < 4; i++) { tab(store); seen.push(session(store).field) }
  assert.deepEqual(seen, ['label', 'category', 'responsible', 'team', 'label'])
  tab(store, -1)
  assert.equal(session(store).field, 'team')
  assert.ok(store.editor, 'the card never closes on a Tab')
})

test('matching: prefix, word, acronym, substring, no fuzzy, accents ignored', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  for (const q of ['SC', 'Sport', 'SdC', 'sdc', 'port']) {
    type(store, q)
    assert.deepEqual(labels(store), ['Sport de Camp'], q)
  }
  type(store, 'Sorti')
  assert.deepEqual(labels(store), [])
  type(store, 'equipe')
  assert.deepEqual(labels(store), ['Équipe Thème'])
})

test('a team of leaders matches on its own abbrev and name, never its members', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'ET')
  assert.ok(labels(store).some((l) => l.includes('Équipe Thème')))
  type(store, 'Benoit')
  assert.deepEqual(labels(store).filter((l) => l.includes('Équipe')), [])
  assert.ok(labels(store).some((l) => l.includes('Benoît')))
})

test('ranking: a prefix of the abbrev comes first', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'b')
  assert.ok(labels(store)[0].startsWith('Benoît'), 'the name is shown in full; the initials only ranked it')
})

test('a unique match is taken by Tab, without highlight, and the field moves on', () => {
  const { doc, a, alix } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'alx')
  tab(store)
  assert.equal(session(store).field, 'team')
  enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [alix])
})

test('a unique match is taken by Enter, which then needs a second Enter to validate', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 'repas')
  enter(store)
  assert.ok(store.editor)
  assert.equal(session(store).suggestions, null)
  assert.equal(session(store).draft.category, 'Repas')
  enter(store)
  assert.equal(store.editor, null)
  assert.equal(act(store, a).categoryId, 'repas')
})

test('several candidates: Tab and Enter take the first, without a highlight', () => {
  const { doc, a, alix } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'a')
  assert.ok(labels(store).length > 1)
  assert.equal(session(store).highlighted, -1)
  tab(store)
  assert.equal(session(store).field, 'team')
  enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [alix], 'Alix Brun is the first alphabetically')
})

test('Re then Enter on a Category takes the first proposition', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 're')
  enter(store)
  assert.equal(session(store).draft.category, 'Repas')
  enter(store)
  assert.equal(act(store, a).categoryId, 'repas')
})

test('the name field leaves a unique match alone', () => {
  const { doc, a } = fixture()
  let d = doc
  d = place(d, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '10:00', end: '11:00', label: 'Grande veillée', categoryId: 'repas' })[0]
  const store = createStore(d, 'edit')
  open(store, a)
  type(store, 'Grande veill')
  enter(store)
  assert.ok(store.editor, 'Enter only closed the list')
  assert.equal(session(store).draft.label, 'Grande veill')
  assert.equal(session(store).categoryId, undefined)
})

test('a name matching nothing is created by Enter, and by Tab, on a Responsible and a Team', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'Zoé')
  assert.ok(isKind(session(store).suggestions?.[0], 'create'))
  enter(store)
  assert.equal(session(store).refused, false)
  assert.deepEqual(session(store).lists.responsible, [{ create: 'Zoé' }], 'minted on commit only')
  assert.equal(store.doc.responsibles.length, 3)
  tab(store)
  type(store, 'Hérons')
  tab(store)
  assert.equal(session(store).field, 'label')
  enter(store)
  assert.equal(store.editor, null)
  assert.equal(store.doc.responsibles.length, 4)
  assert.equal(store.doc.teams.length, 3)
  assert.deepEqual(act(store, a).teamIds, [store.doc.teams[2].id])
})

test('a Category that matches nothing is still refused', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 'zzz')
  enter(store)
  assert.equal(session(store).refused, true)
})

test('a click on a row takes it, and leaves the field where it is', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 're')
  store.editorPress({ kind: 'pick', index: 0 })
  assert.equal(session(store).draft.category, 'Repas')
  assert.equal(session(store).field, 'category')
  assert.equal(session(store).suggestions, null)
})

test('an emptied field is cleared when left, but Escape puts it back', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 'repas'); enter(store); enter(store)
  assert.equal(act(store, a).categoryId, 'repas')

  open(store, a)
  to(store, 'category')
  type(store, '')
  press(store, { kind: 'escape' })
  assert.equal(session(store).draft.category, 'Repas', 'Escape restores the text')
  enter(store)
  assert.equal(act(store, a).categoryId, 'repas')

  open(store, a)
  to(store, 'category')
  type(store, '')
  press(store, { kind: 'complete' })
  assert.equal(session(store).draft.category, '', '→ does not take the none row on its own')
  assert.ok(session(store).suggestions)
  tab(store)
  enter(store)
  assert.equal(act(store, a).categoryId, undefined, 'emptied and left: cleared')
})

test('the none row exists on an empty query only, and clears a Category — a list has none', () => {
  const { doc, a, alix } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'alx'); tab(store); enter(store)
  assert.deepEqual(act(store, a).responsibleIds, [alix])

  open(store, a)
  to(store, 'responsible')
  type(store, '')
  assert.ok(!session(store).suggestions?.some((r) => isKind(r, 'clear')), 'no « aucun responsable »')

  to(store, 'category')
  type(store, 'x')
  type(store, '')
  assert.ok(isKind(session(store).suggestions?.[0], 'clear'))
  type(store, 'a')
  assert.ok(!session(store).suggestions?.some((r) => isKind(r, 'clear')))
  type(store, '')
  press(store, { kind: 'move', step: 1 })
  enter(store)
  enter(store)
  assert.equal(act(store, a).categoryId, undefined)
})

test('creating a Responsible and a Team on the fly, never a Category', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'Zoé')
  press(store, { kind: 'complete' })
  to(store, 'category')
  type(store, 'Nouvelle')
  assert.deepEqual(labels(store), [], 'a Category has no create row')
  type(store, '')
  press(store, { kind: 'escape' })
  to(store, 'team')
  type(store, 'Loups')
  press(store, { kind: 'complete' })
  enter(store)
  assert.equal(store.editor, null)
  const zoe = store.doc.responsibles.find((r) => r.abbrev === 'Zoé')
  assert.deepEqual(zoe && { abbrev: zoe.abbrev, name: zoe.name }, { abbrev: 'Zoé', name: '' })
  assert.deepEqual(act(store, a).responsibleIds, [zoe?.id])
  const loups = store.doc.teams.find((x) => x.name === 'Loups')
  assert.deepEqual(act(store, a).teamIds, [loups?.id])
  assert.equal(store.doc.categories.length, 3)
  store.undo()
  assert.equal(store.doc.responsibles.length, 3, 'one undo entry takes the minted ones too')
  assert.equal(store.doc.teams.length, 2)
})

test('abandoning the session leaves nothing minted behind', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'responsible')
  type(store, 'Zoé')
  press(store, { kind: 'complete' })
  press(store, { kind: 'escape' })
  assert.equal(store.editor, null)
  assert.equal(store.doc.responsibles.length, 3)
  assert.equal(store.dirty, false)
})

test('no result: the list stays open and says so; Enter and Tab refuse, then a key clears it', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 'zzz')
  assert.deepEqual(session(store).suggestions, [], 'open and empty, not closed')
  assert.equal(session(store).refused, false)
  enter(store)
  assert.equal(session(store).refused, true)
  assert.ok(store.editor)
  assert.equal(session(store).field, 'category')
  assert.equal(session(store).draft.category, 'zzz')
  assert.deepEqual(session(store).suggestions, [])
  tab(store)
  assert.equal(session(store).refused, true)
  assert.equal(session(store).field, 'category', 'Tab does not move on')
  assert.equal(store.dirty, false)
  type(store, 'zzzz')
  assert.equal(session(store).refused, false, 'the next keystroke clears it')
  press(store, { kind: 'escape' })
  assert.ok(store.editor, 'the first Escape closes the list')
  assert.equal(session(store).suggestions, null)
  press(store, { kind: 'escape' })
  assert.equal(store.editor, null)
})

test('the name field never refuses', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  type(store, 'Rien de connu')
  enter(store)
  enter(store)
  assert.equal(store.editor, null)
  assert.equal(act(store, a).label, 'Rien de connu')
})

test('a taken Category is the one written', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  to(store, 'category')
  type(store, 'sdc')
  tab(store)
  assert.equal(session(store).categoryId, 'sport')
  enter(store)
  assert.equal(act(store, a).categoryId, 'sport')
})

test('a name pick shows its Category in the Category row', () => {
  const { doc, a, dayId, trackId } = fixture()
  const d = place(doc, { dayId, trackId, start: '10:00', end: '11:00', label: 'Dîner', categoryId: 'repas' })[0]
  const store = createStore(d, 'edit')
  open(store, a)
  type(store, 'Din')
  press(store, { kind: 'move', step: 1 }, { kind: 'complete' })
  assert.equal(session(store).draft.category, 'Repas')
})

test('several activities that differ show mixed rows and write only what is touched', () => {
  const { doc, a, alix, dayId, trackId } = fixture()
  const [d2, b] = place(doc, { dayId, trackId, start: '10:00', end: '11:00', label: 'Autre', responsibleIds: [alix] })
  const store = createStore(d2, 'edit')
  open(store, a, b)
  assert.equal(session(store).mixed.responsible, true)
  enter(store)
  assert.equal(act(store, a).responsibleIds, undefined)
  assert.deepEqual(act(store, b).responsibleIds, [alix])
})

test('a new Responsible: up to three letters are initials, longer is a name', () => {
  for (const [typed, abbrev, name] of [['Zoé', 'Zoé', ''], ['QX', 'QX', ''], ['Marie Curie', '', 'Marie Curie'], ['Léon', '', 'Léon']]) {
    const { doc, a } = fixture()
    const store = createStore(doc, 'edit')
    open(store, a)
    to(store, 'responsible')
    type(store, typed)
    enter(store)
    enter(store)
    const made = store.doc.responsibles[store.doc.responsibles.length - 1]
    assert.deepEqual([made.abbrev, made.name], [abbrev, name], typed)
    assert.deepEqual(act(store, a).responsibleIds, [made.id])
  }
})

test('a click into a field opens its whole list, and Tab does not', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  open(store, a)
  tab(store)
  assert.equal(session(store).field, 'category')
  assert.equal(session(store).suggestions, null, 'Tab shows nothing')
  store.editorPress({ kind: 'focus', field: 'responsible', open: true })
  assert.equal(session(store).field, 'responsible')
  assert.ok((session(store).suggestions?.length ?? 0) > 1, 'a click shows what the field can hold')
  assert.equal(session(store).highlighted, -1)
  // the focus event that follows the click changes nothing
  store.editorPress({ kind: 'focus', field: 'responsible' })
  assert.ok(session(store).suggestions !== null)
})

import { addResponsible as addR, createPlanning as newPlanning } from '../src/model.ts'
import { suggestReferences as suggest } from '../src/editor.ts'

test('the card lists the people first and the teams of leaders after, whatever their rank', () => {
  let doc = newPlanning('Camp', { dayCount: 1 })
  doc = addR(doc, { abbrev: 'ET', name: 'Équipe Thème', isTeam: true })
  doc = addR(doc, { abbrev: 'ZZ', name: 'Zoé' })
  doc = addR(doc, { abbrev: 'AA', name: 'Alice' })
  const found = suggest(doc, 'responsible', '')
  assert.deepEqual(found.map((e) => e.label), ['Alice', 'Zoé', 'Équipe Thème'])
  assert.deepEqual(found.map((e) => e.team === true), [false, false, true])
  assert.ok(suggest(doc, 'team', '').every((e) => e.team === undefined))
})
