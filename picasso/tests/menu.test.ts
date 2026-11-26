// The context menu as data (spec: .scratch/picasso-activity-editor/, ticket
// 09): which items a right-click offers, computed from the document, the
// selection and what was pointed at — tested without clicking anything.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { blocksMenu, menuFor } from '../src/menu.ts'
import type { MenuItem, MenuLeaf } from '../src/menu.ts'
import { addCategory, addResponsible, addTeam, setBlockView } from '../src/model.ts'
import { camp, place } from './board-fixtures.ts'

function fixture() {
  let doc = camp(1, ['Hiboux', 'Loutres'])
  const [d1] = doc.days.map((d) => d.id)
  const [hiboux, loutres] = doc.tracks.map((t) => t.id)
  doc = addCategory(doc, { id: 'jeu', name: 'Jeu', color: '#cc3333' })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#33cc33' })
  doc = addResponsible(doc, { abbrev: 'LM', name: 'Lou Marin' })
  doc = addTeam(doc, { name: 'Castors' })
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('un', { dayId: d1, trackId: hiboux, start: '09:00', end: '10:00', label: 'Un', categoryId: 'jeu' })
  put('deux', { dayId: d1, trackId: loutres, start: '09:00', end: '10:00', label: 'Deux', categoryId: 'jeu' })
  put('trois', { dayId: d1, trackId: loutres, start: '11:00', end: '12:00', label: 'Trois' })
  put('repas', { dayId: d1, start: '12:00', end: '13:00', label: 'Repas' })
  return { doc, id }
}

const labels = (items: readonly MenuItem[]): string[] =>
  items.map((i) => (i.type === 'separator' ? '—' : i.label))

const find = (items: readonly MenuItem[], label: string) => {
  const found = items.find((i) => i.type !== 'separator' && i.label === label)
  assert.ok(found && found.type !== 'separator', `no item ${label}`)
  return found
}

const submenu = (items: readonly MenuItem[], label: string): readonly MenuItem[] => {
  const found = find(items, label)
  assert.equal(found.type, 'submenu')
  return found.type === 'submenu' ? found.items : []
}

test('one activity: the whole list, in the order the notes gave', () => {
  const { doc, id } = fixture()
  const items = menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: true })
  assert.deepEqual(labels(items), [
    'Edit…', 'Category', 'Responsible', 'Team', '—',
    'Cut', 'Copy selection', 'Paste', '—',
    'Extend to whole day', 'Delete', '—',
    'New activity here', 'New annotation here', 'Help',
  ])
})

test('the whole-day item is two-way and names what it will do', () => {
  const { doc, id } = fixture()
  const onTrack = menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false })
  const extend = find(onTrack, 'Extend to whole day')
  assert.deepEqual(extend.type === 'item' && extend.action, { kind: 'extend' })
  const band = menuFor(doc, { selected: [id.repas], pointing: 'activity', canPaste: false })
  const contract = find(band, 'Contract in track')
  assert.deepEqual(contract.type === 'item' && contract.action, { kind: 'contract' })
  assert.ok(!labels(band).includes('Extend to whole day'))
})

test('several activities: what cannot apply to many is left out, Edit stays', () => {
  const { doc, id } = fixture()
  const items = menuFor(doc, { selected: [id.un, id.deux], pointing: 'activity', canPaste: false })
  assert.deepEqual(labels(items), [
    'Edit…', 'Category', 'Responsible', 'Team', '—',
    'Cut', 'Copy selection', 'Paste', '—',
    'Delete', '—',
    'New activity here', 'New annotation here', 'Help',
  ])
})

test('an empty slot gets the short menu', () => {
  const { doc } = fixture()
  const items = menuFor(doc, { selected: [], pointing: 'slot', canPaste: true })
  assert.deepEqual(labels(items), ['Paste', '—', 'New activity here', 'New annotation here', 'Help'])
})

test('Paste is greyed with an empty clipboard, and Help is inert', () => {
  const { doc, id } = fixture()
  const items = menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false })
  assert.equal(find(items, 'Paste').disabled, true)
  assert.equal(find(items, 'Copy selection').disabled, false)
  assert.equal(find(items, 'Help').disabled, true)
  const slot = menuFor(doc, { selected: [], pointing: 'slot', canPaste: true })
  assert.equal(find(slot, 'Paste').disabled, false)
})

test('the Category submenu carries a colour on every Category, and a way to clear', () => {
  const { doc, id } = fixture()
  const sub = submenu(menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false }), 'Category')
  assert.deepEqual(labels(sub), ['No category', 'Jeu', 'Repas', '—', 'Text → annotation'], 'the alias closes the list, after a rule')
  assert.deepEqual(sub.map((i) => (i.type === 'item' ? i.swatch : undefined)).slice(0, 3), [null, '#cc3333', '#33cc33'])
  const jeu = find(sub, 'Jeu')
  assert.deepEqual(jeu.type === 'item' && jeu.action, { kind: 'set', field: 'category', id: 'jeu' })
  assert.equal(jeu.type === 'item' && jeu.checked, true)
  const repas = find(sub, 'Repas')
  assert.equal(repas.type === 'item' && repas.checked, false)
})

test('a Category is ticked only when every selected activity has it', () => {
  const { doc, id } = fixture()
  const mixed = submenu(menuFor(doc, { selected: [id.un, id.trois], pointing: 'activity', canPaste: false }), 'Category')
  const jeu = find(mixed, 'Jeu')
  assert.equal(jeu.type === 'item' && jeu.checked, false)
  const none = find(mixed, 'No category')
  assert.equal(none.type === 'item' && none.checked, false)
  const bare = submenu(menuFor(doc, { selected: [id.trois], pointing: 'activity', canPaste: false }), 'Category')
  const cleared = find(bare, 'No category')
  assert.equal(cleared.type === 'item' && cleared.checked, true)
})

test('Responsible and Team submenus carry no swatch at all', () => {
  const { doc, id } = fixture()
  const items = menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false })
  const people = submenu(items, 'Responsible')
  const teams = submenu(items, 'Team')
  for (const entry of [...people, ...teams]) assert.ok(!('swatch' in entry), 'a swatch on a colourless field')
  assert.deepEqual(labels(people), ['No responsible', 'Lou Marin'])
  assert.deepEqual(labels(teams), ['No team', 'Castors'])
})

test('a Responsible reads name first, with the initials in their own column', () => {
  const { doc, id } = fixture()
  const people = submenu(menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false }), 'Responsible')
  const lou = people.find((x) => x.type === 'item' && x.label === 'Lou Marin') as MenuLeaf
  assert.equal(lou.hint, 'LM')
})

test('names that come from the document are literal, the rest is for translation', () => {
  const { doc, id } = fixture()
  const items = menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false })
  assert.equal((find(items, 'Cut') as MenuLeaf).literal, undefined)
  const sub = submenu(items, 'Category')
  assert.equal((find(sub, 'Jeu') as MenuLeaf).literal, true)
  assert.equal((find(sub, 'No category') as MenuLeaf).literal, undefined)
})

test('a planning without any Team keeps the submenu but greys it', () => {
  const { doc, id } = fixture()
  const items = menuFor({ ...doc, teams: [] }, { selected: [id.un], pointing: 'activity', canPaste: false })
  assert.equal(find(items, 'Team').disabled, true)
})

test('an id the document does not hold is no activity: the short menu', () => {
  const { doc } = fixture()
  const items = menuFor(doc, { selected: ['ghost'], pointing: 'activity', canPaste: false })
  assert.deepEqual(labels(items), ['Paste', '—', 'New activity here', 'New annotation here', 'Help'])
})

test('Responsible and Team entries carry a three-state mark and keep the menu open; Category does neither', () => {
  let { doc, id } = fixture()
  doc = addResponsible(doc, { abbrev: 'SM', name: 'Soline Marchal' })
  const [lou, soline] = doc.responsibles.map((r) => r.id)
  doc = { ...doc, activities: doc.activities.map((a) => (a.id === id.un ? { ...a, responsibleIds: [lou, soline] } : a.id === id.deux ? { ...a, responsibleIds: [lou] } : a)) }
  const items = menuFor(doc, { selected: [id.un, id.deux, id.trois], pointing: 'activity', canPaste: false })
  const people = submenu(items, 'Responsible')
  const mark = (label: string) => { const e = find(people, label); return e.type === 'item' ? [e.mark, e.keepOpen, e.action] : [] }
  // Lou is on two of three, Soline on one, nobody on all
  assert.deepEqual(mark('Lou Marin'), ['some', true, { kind: 'toggle', field: 'responsible', id: lou, on: true }])
  assert.deepEqual(mark('Soline Marchal'), ['some', true, { kind: 'toggle', field: 'responsible', id: soline, on: true }])
  // on every selected activity, a press takes it off
  const onBoth = menuFor(doc, { selected: [id.un, id.deux], pointing: 'activity', canPaste: false })
  const lou2 = find(submenu(onBoth, 'Responsible'), 'Lou Marin')
  assert.deepEqual(lou2.type === 'item' && [lou2.mark, lou2.action], ['all', { kind: 'toggle', field: 'responsible', id: lou, on: false }])
  const untouched = menuFor(doc, { selected: [id.trois], pointing: 'activity', canPaste: false })
  const none = find(submenu(untouched, 'Team'), 'Castors')
  assert.deepEqual(none.type === 'item' && [none.mark, none.keepOpen], ['none', true])
  for (const entry of submenu(items, 'Category')) {
    assert.ok(!('keepOpen' in entry) && !('mark' in entry), 'a Category pick is finished after one click')
  }
})

test('« No responsible » is an ordinary pick that closes the menu, ticked when nobody is named', () => {
  const { doc, id } = fixture()
  const clear = find(submenu(menuFor(doc, { selected: [id.un], pointing: 'activity', canPaste: false }), 'Responsible'), 'No responsible')
  assert.deepEqual(clear.type === 'item' && [clear.checked, clear.keepOpen, clear.action], [true, undefined, { kind: 'set', field: 'responsible', id: null }])
})

test('the blocs checklist ticks what is shown, stays open, and offers the opposite', () => {
  const { doc } = fixture()
  const items = blocksMenu(doc) as MenuLeaf[]
  assert.deepEqual(items.map((i) => [i.label, i.mark]), [
    ['Legend', 'all'], ['Responsibles', 'all'], ['About this camp', 'all'], ['Notes', 'none'], ['Teams', 'none'],
  ])
  assert.ok(items.every((i) => i.keepOpen === true && i.disabled === false))
  assert.deepEqual(items[0].action, { kind: 'bloc-visibility', block: 'legend', show: false })
  assert.deepEqual(items[3].action, { kind: 'bloc-visibility', block: 'notes', show: true })
  // the order is the document's, and a hidden bloc is unticked
  const arranged = setBlockView(setBlockView(doc, 'notes', { order: -1 }), 'legend', { show: false })
  assert.deepEqual((blocksMenu(arranged) as MenuLeaf[]).map((i) => [i.label, i.mark]), [
    ['Notes', 'none'], ['Legend', 'none'], ['Responsibles', 'all'], ['About this camp', 'all'], ['Teams', 'none'],
  ])
})
