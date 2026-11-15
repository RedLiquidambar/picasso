// The Tracks dialog's seam (spec: .scratch/picasso-header/, ticket 05): the
// store's Track verbs, which write at once, and the menu session that makes a
// whole visit ONE undo entry; and the band's menu as data.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf, MenuSub } from '../src/menu.ts'
import { createStore } from '../src/store.ts'
import { camp, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(2, ['A', 'B', 'C'], '2026-07-06')
  const [a, b, c] = doc.tracks.map((t) => t.id)
  let x: string, y: string
  ;[doc, x] = place(doc, { dayId: doc.days[0].id, trackId: b, start: '09:00', end: '10:00', label: 'On B' })
  ;[doc, y] = place(doc, { dayId: doc.days[1].id, trackId: b, start: '09:00', end: '10:00', label: 'On B again' })
  return { doc, a, b, c, x, y }
}
const names = (store: ReturnType<typeof createStore>) => store.doc.tracks.map((t) => t.label).join('')
const undos = (store: ReturnType<typeof createStore>) => { let n = 0; while (store.undo()) n++; return n }

test('addTrack inserts at a position and says which Track it made', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  const id = store.addTrack('X', 1)
  assert.equal(names(store), 'AXBC')
  assert.equal(store.doc.tracks[1].id, id)
  assert.equal(store.addTrack('Y', 99), null)
  assert.equal(names(store), 'AXBC')
  assert.equal(store.addTrack('', 4), store.doc.tracks[4].id, 'an unnamed Track is allowed, and goes at the end')
})

test('rename, move and remove write at once; the last Track cannot go', () => {
  const { doc, a, b, c } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.renameTrack(a, 'Loutres'), true)
  assert.equal(store.moveTrack(a, 2), true)
  assert.equal(names(store), 'BCLoutres')
  assert.equal(store.moveTrack(a, 2), false, 'already there: no entry')
  assert.equal(store.removeTrack(b), true)
  assert.equal(store.removeTrack(c), true)
  assert.equal(store.removeTrack(a), false)
  assert.deepEqual(store.doc.tracks.map((t) => t.id), [a])
  assert.equal(store.removeTrack('nope'), false)
})

test('the verbs are inert in show mode, and while a card or a cell is open', () => {
  const { doc, a } = fixture()
  const show = createStore(doc, 'show')
  assert.deepEqual([show.addTrack('X', 0), show.renameTrack(a, 'X'), show.removeTrack(a), show.moveTrack(a, 1)], [null, false, false, false])
  const store = createStore(doc, 'edit')
  store.openCell({ kind: 'track', trackId: a, column: 0 })
  assert.equal(store.addTrack('X', 0), null)
})

test('a whole visit is one undo entry, and undo gives back every activity a removal destroyed', () => {
  const { doc, b, x, y } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  store.addTrack('Z', 0)
  store.renameTrack(b, 'Castors')
  store.removeTrack(b)
  store.moveTrack(store.doc.tracks[0].id, 2)
  store.endMenu()
  assert.equal(store.doc.activities.length, 0)
  assert.equal(undos(store), 1)
  assert.deepEqual(store.doc, doc)
  assert.deepEqual(store.doc.activities.map((act) => act.id), [x, y])
})

test('a visit that changed nothing costs no entry, and the dirty flag turns on at the first change', () => {
  const { doc, a } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  store.endMenu()
  assert.equal(store.canUndo, false)
  store.beginMenu()
  assert.equal(store.dirty, false)
  store.renameTrack(a, 'Loutres')
  assert.equal(store.dirty, true, 'before the dialog closes')
  store.endMenu()
  assert.equal(undos(store), 1)
})

test('the band’s menu carries the width, the Day verbs, the date format and the columns dialog', () => {
  const { doc, a } = fixture()
  const items = menuFor(doc, { selected: [], pointing: 'track', canPaste: false, trackId: a, measuredWidth: 15 })
  const labels = (list: MenuItem[]) => list.flatMap((i) => (i.type === 'separator' ? [] : [i.label]))
  assert.deepEqual(labels(items), ['Column width', 'Add a day', 'Delete a day', 'Date format', 'Edit columns…'])
  const format = items.find((i): i is MenuSub => i.type === 'submenu' && i.label === 'Date format')!
  assert.deepEqual(format.items.map((i) => (i as MenuLeaf).action), [
    { kind: 'date-format', format: 'dd/mm/yyyy' }, { kind: 'date-format', format: 'Monday dd mmmm' },
    { kind: 'date-format', format: 'day N' }, { kind: 'date-format', format: 'Monday' },
  ])
  assert.deepEqual(format.items.map((i) => (i as MenuLeaf).checked), [false, true, false, false])
  assert.deepEqual((items.at(-1) as MenuLeaf).action, { kind: 'tracks-dialog' })
})

test('the date format is one undo entry, none when it is already so', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.setDateFormat('day N'), true)
  assert.equal(store.setDateFormat('day N'), true)
  assert.equal(store.doc.view?.dateFormat, 'day N')
  assert.equal(undos(store), 1)
})

test('cancelling a visit takes back everything it did, with no entry and nothing to redo', () => {
  const { doc, b } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  store.renameTrack(b, 'Castors')
  store.removeTrack(b)
  store.cancelMenu()
  assert.deepEqual(store.doc, doc)
  assert.equal(store.canUndo, false)
  assert.equal(store.canRedo, false)
  assert.equal(store.dirty, false)
  store.beginMenu()
  store.cancelMenu()
  assert.equal(store.doc, doc)
})

test('with a single Track there is no field per Track to add and nothing to extend to', () => {
  let doc = camp(1, ['Seule'])
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'Jeu' })
  const labels = (items: MenuItem[]) => items.flatMap((i) => (i.type === 'separator' ? [] : [i.label]))
  assert.ok(!labels(menuFor(doc, { selected: [id], pointing: 'activity', canPaste: false })).includes('Extend to whole day'))
  assert.deepEqual(labels(menuFor(doc, { selected: [], pointing: 'corner', canPaste: false })), ['Time column width', 'Add a Day row'])
  const { doc: many, x } = fixture()
  assert.ok(labels(menuFor(many, { selected: [x], pointing: 'activity', canPaste: false })).includes('Extend to whole day'))
})

test('cancelling a visit leaves the redo stack and the saved state as they were', () => {
  const { doc, a, b } = fixture()
  const store = createStore(doc, 'edit')
  store.renameTrack(a, 'Loutres')
  store.markSaved(store.doc)
  store.undo()
  assert.equal(store.canRedo, true)
  store.beginMenu()
  store.renameTrack(b, 'Castors')
  assert.equal(store.undo(), false, 'no undo while the session folds its steps')
  store.cancelMenu()
  assert.equal(store.canRedo, true, 'the redo is still there')
  assert.equal(store.redo(), true)
  assert.equal(store.doc.tracks[0].label, 'Loutres')
  assert.equal(store.dirty, false, 'and the saved state is reachable again')
})

test('the Teams verbs write at once, refuse an empty or taken name, and a visit is ONE undo entry', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  const lynx = store.addTeam('Lynx')!
  const loutres = store.addTeam('Loutres')!
  assert.equal(store.addTeam('Lynx'), null, 'an exact duplicate is refused')
  assert.equal(store.addTeam(''), null)
  assert.equal(store.renameTeam(loutres, 'Lynx'), false)
  assert.equal(store.renameTeam(loutres, 'Castors'), true)
  assert.equal(store.moveTeam(loutres, 0), true)
  assert.equal(store.mergeTeam(loutres, lynx), true)
  assert.deepEqual(store.doc.teams.map((t) => t.name), ['Lynx'])
  store.endMenu()
  assert.equal(undos(store), 1, 'one undo entry for the whole visit')
  assert.equal(store.doc.teams.length, 0)
})

test('Cancel takes a Teams visit back, and Lecture refuses every Teams verb', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  store.addTeam('Lynx')
  store.cancelMenu()
  assert.equal(store.doc.teams.length, 0)
  const reading = createStore(doc, 'show')
  assert.equal(reading.addTeam('Lynx'), null)
  assert.equal(reading.sortTeams(), false)
})

test('the Categories verbs: a new one is coloured, names are exact, delete cascades, a visit is ONE entry', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  const jeu = store.addCategory('Jeu')!
  const repas = store.addCategory('Repas')!
  assert.notEqual(store.doc.categories[0].color, store.doc.categories[1].color)
  assert.equal(store.addCategory('Jeu'), null)
  assert.equal(store.addCategory(''), null)
  assert.equal(store.renameCategory(repas, 'Jeu'), false)
  assert.equal(store.recolorCategory(repas, 'rouge'), false, 'only a #rrggbb colour is written')
  assert.equal(store.recolorCategory(repas, '#123456'), true)
  assert.equal(store.moveCategory(repas, 0), true)
  assert.equal(store.sortCategories(), true)
  assert.deepEqual(store.doc.categories.map((c) => c.id), [jeu, repas])
  store.endMenu()
  assert.equal(undos(store), 1)
  assert.equal(store.doc.categories.length, 0)
  // the cascade
  const s2 = createStore(doc, 'edit')
  const cat = s2.addCategory('Jeu')!
  assert.equal(s2.removeCategory(cat), true)
  assert.equal(s2.categoryUsage(cat), 0)
  assert.equal(createStore(doc, 'show').addCategory('Jeu'), null)
})

test('a Category’s prefix and numbering are set from the store, and an anchor Day the camp lacks is refused', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  const cat = store.addCategory('Jeu')!
  assert.equal(store.setCategoryPrefix(cat, 'AC'), true)
  assert.equal(store.doc.categories[0].prefix, 'AC')
  assert.equal(store.setCategoryNumbering(cat, { strategy: 'day-number', scope: 'track', anchorDayId: store.doc.days[1].id }), true)
  assert.equal(store.doc.categories[0].numbering?.anchorDayId, store.doc.days[1].id)
  assert.equal(store.setCategoryNumbering(cat, { strategy: 'day-number', scope: 'day', anchorDayId: 'nope' }), false)
  assert.equal(store.setCategoryNumbering(cat, null), true)
  assert.equal(store.doc.categories[0].numbering, undefined)
  assert.equal(store.setCategoryPrefix(cat, ''), true)
  assert.equal(store.doc.categories[0].prefix, undefined)
})

test('the Responsables verbs: a name is required, an existing nameless entry may stay so, a team is built and emptied, a visit is ONE entry', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  store.beginMenu()
  assert.equal(store.addResponsible('', false), null)
  const marion = store.addResponsible('Marion Gasser', false)!
  assert.equal(store.addResponsible('Marion Gasser', false), null, 'an exact duplicate is refused')
  const team = store.addResponsible('Équipe Thème', true)!
  assert.equal(store.doc.responsibles[1].isTeam, true)
  assert.equal(store.editResponsible(marion, { abbrev: 'MG', role: 'Intendance' }), true)
  assert.equal(store.editResponsible(marion, { name: '' }), false, 'a name is not emptied')
  assert.equal(store.addResponsibleMember(team, marion), true)
  assert.equal(store.addResponsibleMember(team, marion), false, 'already a member: nothing')
  assert.equal(store.removeResponsibleMember(team, marion), true)
  assert.equal(store.doc.responsibles[1].isTeam, true, 'an emptied team stays a team')
  const mg = store.addResponsible('Marie', false)!
  assert.equal(store.mergeResponsible(mg, marion), true)
  assert.equal(store.mergeResponsible(marion, team), false, 'person into team is refused')
  assert.equal(store.moveResponsible(marion, 0), false, 'already there')
  assert.equal(store.sortResponsibles(), false, 'already in order')
  assert.equal(store.responsibleUsage(marion), 0)
  store.endMenu()
  assert.equal(undos(store), 1)
  assert.equal(store.doc.responsibles.length, 0)
})

test('the counts switch is a store verb: one entry, and inert in Lecture', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  assert.equal(store.setResponsibleCounts(true), true)
  assert.equal(store.setResponsibleCounts(true), false, 'already on')
  assert.equal(store.doc.view?.responsibleCounts, true)
  assert.equal(store.undo(), true)
  assert.equal(store.doc.view, undefined)
  assert.equal(createStore(doc, 'show').setResponsibleCounts(true), false)
})

test('a Category’s prefix is at most five characters, and longer is refused', () => {
  const { doc } = fixture()
  const store = createStore(doc, 'edit')
  const cat = store.addCategory('Jeu')!
  assert.equal(store.setCategoryPrefix(cat, 'ABCDE'), true)
  assert.equal(store.setCategoryPrefix(cat, 'ABCDEF'), false)
  assert.equal(store.doc.categories[0].prefix, 'ABCDE')
})
