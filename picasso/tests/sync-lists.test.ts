// Every list travels, and only what is shared (sync spec, ticket 02). Driven
// through the room of replicas (`sync-rig.ts`), like ticket 01's tests.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { resolveView, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { toWire } from '../src/sync/wire.ts'
import { sample } from './sync-sample.ts'
import { content, createRoom, select } from './sync-rig.ts'

const act = (doc: PlanningDoc, id: string) => doc.activities.find((a) => a.id === id)

test('two replicas adding to the same list at the same moment keep both', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 41, { maxDelay: 3 })
  const [a, b] = room.replicas
  const category = [a.store.addCategory('Jeux')!, b.store.addCategory('Veillée')!]
  const responsible = [a.store.addResponsible('Aigle', false)!, b.store.addResponsible('Biche', false)!]
  const team = [a.store.addTeam('Lynx')!, b.store.addTeam('Renards')!]
  const track = [a.store.addTrack('Chamois', 3)!, b.store.addTrack('Marmottes', 3)!]
  a.store.addDay('end'); b.store.addDay('end')
  select(a.store, id.montage); a.store.createNoteAfterSelection(); a.store.notePress({ kind: 'text', value: 'Pause' }); a.store.commitNote()
  select(b.store, id.bois); b.store.createNoteAfterSelection(); b.store.notePress({ kind: 'text', value: 'Rappel' }); b.store.commitNote()
  await room.converge()
  const ids = (list: { id: string }[]) => list.map((x) => x.id)
  for (const r of room.replicas) {
    const d = r.store.doc
    for (const c of category) assert.ok(ids(d.categories).includes(c), 'category')
    for (const x of responsible) assert.ok(ids(d.responsibles).includes(x), 'responsible')
    for (const t of team) assert.ok(ids(d.teams).includes(t), 'team')
    for (const t of track) assert.ok(ids(d.tracks).includes(t), 'track')
    assert.equal(d.days.length, doc.days.length + 2, 'both Days')
    assert.equal(d.annotations.length, 2, 'both annotations')
    assert.equal(content(d), content(a.store.doc))
    assert.deepEqual(r.invalid, [])
    assert.equal(validatePlanning(d).ok, true)
  }
})

test('two replicas declaring a header field at the same moment keep both', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 42, { maxDelay: 3 })
  const [a, b] = room.replicas
  const fields = [a.store.addField('day', 'Chef de jour', 'text')!, b.store.addField('day', 'Météo', 'text')!]
  const tracks = [a.store.addField('track', 'Cuisine', 'text')!, b.store.addField('track', 'Lecture', 'text')!]
  const planning = [a.store.addField('planning', 'Lieu', 'text')!, b.store.addField('planning', 'Coach', 'text')!]
  await room.converge()
  for (const r of room.replicas) {
    const d = r.store.doc
    for (const f of fields) assert.ok(d.dayFields.some((x) => x.id === f), 'day field')
    for (const f of tracks) assert.ok(d.trackFields.some((x) => x.id === f), 'track field')
    for (const f of planning) assert.ok(d.planningFields.some((x) => x.id === f), 'planning field')
    assert.equal(content(d), content(a.store.doc))
    assert.deepEqual(r.invalid, [])
  }
})

type Store = ReturnType<typeof createRoom>['replicas'][number]['store']
const typeIn = (store: Store, target: Parameters<Store['openCell']>[0], value: string) => {
  assert.equal(store.openCell(target), true)
  store.cellPress({ kind: 'text', value })
  store.commitCell()
}

test('two people typing in different cells of one field both keep their value', async () => {
  const { doc, days, tracks } = sample()
  const room = createRoom(2, doc, 43, { maxDelay: 3 })
  const [a, b] = room.replicas
  const dayField = a.store.addField('day', 'Chef de jour', 'text')!
  const trackField = a.store.addField('track', 'Cuisine', 'text')!
  await room.converge()
  typeIn(a.store, { kind: 'day', fieldId: dayField, dayId: days.day1 }, 'Aigle')
  typeIn(b.store, { kind: 'day', fieldId: dayField, dayId: days.day2 }, 'Biche')
  typeIn(a.store, { kind: 'track-field', fieldId: trackField, dayId: days.day1, trackId: tracks.hiboux }, 'Soupe')
  typeIn(b.store, { kind: 'track-field', fieldId: trackField, dayId: days.day1, trackId: tracks.loutres }, 'Riz')
  await room.converge()
  for (const r of room.replicas) {
    assert.deepEqual(r.store.doc.dayFields[0].content, { [days.day1]: 'Aigle', [days.day2]: 'Biche' })
    assert.deepEqual(r.store.doc.trackFields[0].content, { [days.day1]: { [tracks.hiboux]: 'Soupe', [tracks.loutres]: 'Riz' } })
    assert.equal(content(r.store.doc), content(a.store.doc))
  }
  // a value taken away is taken away everywhere
  typeIn(a.store, { kind: 'day', fieldId: dayField, dayId: days.day1 }, '')
  await room.converge()
  assert.deepEqual(b.store.doc.dayFields[0].content, { [days.day2]: 'Biche' })
})

test('ticking different Responsibles or Teams on one activity at once costs at most one tick', async () => {
  const { doc, id } = sample()
  for (const seed of [44, 45, 46, 47]) {
    const room = createRoom(2, doc, seed, { maxDelay: 3 })
    const [a, b] = room.replicas
    const people = [a.store.addResponsible('Aigle', false)!, a.store.addResponsible('Biche', false)!]
    const teams = [a.store.addTeam('Lynx')!, a.store.addTeam('Renards')!]
    await room.converge()
    select(a.store, id.atelier)
    select(b.store, id.atelier)
    a.store.toggleReference('responsible', people[0], true)
    b.store.toggleReference('responsible', people[1], true)
    a.store.toggleReference('team', teams[0], true)
    b.store.toggleReference('team', teams[1], true)
    await room.converge()
    const merged = act(a.store.doc, id.atelier)!
    for (const [held, wanted] of [[merged.responsibleIds ?? [], people], [merged.teamIds ?? [], teams]] as const) {
      assert.ok(held.length >= 1, `seed ${seed}: at most one tick lost`)
      assert.ok(held.every((x) => wanted.includes(x)))
    }
    assert.equal(content(a.store.doc), content(b.store.doc))
  }
})

test('deleting a Category that an activity holds follows the local rule, whoever else is using it', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 48, { maxDelay: 3 })
  const [a, b] = room.replicas
  const category = a.store.addCategory('Jeux')!
  await room.converge()
  select(a.store, id.montage)
  a.store.setReference('category', category)
  await room.converge()
  // a deletes it while b, who has not heard, gives it to another activity
  assert.equal(a.store.removeCategory(category), true)
  select(b.store, id.bois)
  assert.equal(b.store.setReference('category', category), true)
  await room.converge()
  for (const r of room.replicas) {
    assert.equal(r.store.doc.categories.some((c) => c.id === category), false)
    assert.equal(r.store.doc.activities.length, doc.activities.length, 'no activity went with it')
    assert.equal(r.store.doc.activities.some((x) => x.categoryId !== undefined), false)
    assert.equal(content(r.store.doc), content(a.store.doc))
    assert.deepEqual(r.invalid, [])
  }
})

test('a Responsible or Team deleted on one replica is let go of by what another ticked', async () => {
  const { doc, id } = sample()
  const room = createRoom(2, doc, 49, { maxDelay: 3 })
  const [a, b] = room.replicas
  const person = a.store.addResponsible('Aigle', false)!
  const team = a.store.addTeam('Lynx')!
  await room.converge()
  assert.equal(a.store.removeResponsible(person), true)
  assert.equal(a.store.removeTeam(team), true)
  select(b.store, id.montage)
  b.store.toggleReference('responsible', person, true)
  b.store.toggleReference('team', team, true)
  await room.converge()
  for (const r of room.replicas) {
    const held = act(r.store.doc, id.montage)!
    assert.equal(held.responsibleIds, undefined)
    assert.equal(held.teamIds, undefined)
    assert.deepEqual(r.invalid, [])
  }
})

test('the layout of the blocs stays each person\'s own; the paper and the print settings are the camp\'s', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 50, { maxDelay: 3 })
  const [a, b] = room.replicas
  const mine = JSON.stringify(b.store.doc.view ?? null)
  // a arranges its screen: the legend moves, the notes show, a panel is pulled
  assert.equal(a.store.moveBloc('legend', 'left', 0), true)
  assert.equal(a.store.setBlockShown('notes', true), true)
  assert.equal(a.store.setPanelSize('left', 30), true)
  await room.converge()
  assert.equal(JSON.stringify(b.store.doc.view ?? null), mine, 'b\'s layout is untouched')
  // b sets the paper and the print: both reach a, next to a's own layout
  assert.equal(b.store.setPaper({ size: 'A3', orientation: 'portrait' }), true)
  assert.equal(b.store.setPrint({ band: 'first-row' }), true)
  assert.equal(b.store.setDateFormat('dd/mm/yyyy'), true)
  assert.equal(b.store.setBlockPrint('legend', 'first-page'), true)
  assert.equal(b.store.placeBlocOnPaper('responsibles', 'top'), true)
  await room.converge()
  const view = a.store.doc.view!
  assert.deepEqual(view.paper, { size: 'A3', orientation: 'portrait' })
  assert.equal(view.print?.band, 'first-row')
  assert.equal(view.dateFormat, 'dd/mm/yyyy')
  assert.equal(view.blocks?.legend?.printOn, 'first-page')
  assert.equal(view.blocks?.responsibles?.paperPlace, 'top')
  // …and a's screen is still a's: its legend sits left, b's does not
  assert.equal(view.blocks?.legend?.place, 'left')
  assert.equal(view.panels?.left, 30)
  assert.equal(b.store.doc.view?.blocks?.legend?.place, undefined)
  assert.equal(b.store.doc.view?.panels, undefined)
  assert.deepEqual(a.invalid, [])
  assert.deepEqual(b.invalid, [])
  // taking a setting back to its default reaches the other too
  assert.equal(b.store.setPaper(null), true)
  await room.converge()
  assert.equal(a.store.doc.view?.paper, undefined)
})

test('two people changing two different paper or print settings at once keep both', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 54, { maxDelay: 3 })
  const [a, b] = room.replicas
  assert.equal(a.store.setPaper({ size: 'A3' }), true)
  assert.equal(b.store.setPaper({ orientation: 'portrait' }), true)
  assert.equal(a.store.setPrint({ band: 'first-row' }), true)
  assert.equal(b.store.setPrint({ axis: 'first-sheet' }), true)
  assert.equal(a.store.setBlockPrint('legend', 'first-page'), true)
  assert.equal(b.store.placeBlocOnPaper('legend', 'top'), true)
  await room.converge()
  for (const r of room.replicas) {
    assert.deepEqual(r.store.doc.view?.paper, { size: 'A3', orientation: 'portrait' })
    assert.equal(r.store.doc.view?.print?.band, 'first-row')
    assert.equal(r.store.doc.view?.print?.axis, 'first-sheet')
    assert.equal(r.store.doc.view?.blocks?.legend?.paperPlace, 'top')
  }
  assert.equal(content(a.store.doc), content(b.store.doc))
})

test('the mode a person is in does not travel', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 51)
  const [a, b] = room.replicas
  assert.equal(a.store.setTitle('Camp de Pâques'), true)
  a.store.setMode('show')
  await room.converge()
  assert.equal(a.store.mode, 'show')
  assert.equal(b.store.mode, 'edit')
  assert.equal(b.store.doc.title, 'Camp de Pâques', 'the planning arrived, the mode did not')
  // nor does a reader's zoom or colour scheme: none is a key of the wire
  for (const key of ['mode', 'zoom', 'scheme', 'colorScheme', 'uiTheme']) assert.equal(key in toWire(a.store.doc), false, key)
})

test('adding a Day at the front keeps every Day\'s date for the others, and nothing is blocked', async () => {
  const { doc, days } = sample()
  const dated = { ...doc, startDate: '2027-07-10' }
  const room = createRoom(2, dated, 52, { maxDelay: 3 })
  const [a, b] = room.replicas
  assert.equal(a.store.addDay('start'), true)
  await room.converge()
  for (const r of room.replicas) {
    assert.equal(r.store.doc.startDate, '2027-07-09', 'the camp starts a day earlier')
    assert.equal(r.store.doc.days.length, 3)
    // the Days that were there still fall on the dates they had
    assert.equal(r.store.doc.days.findIndex((d) => d.id === days.day1), 1)
  }
  // with others present: a new start date, another Day at the front, a Day at the end — all allowed
  assert.equal(b.store.setStartDate('2027-07-12'), true)
  assert.equal(a.store.addDay('end'), true)
  await room.converge()
  assert.equal(content(a.store.doc), content(b.store.doc))
  assert.equal(a.store.doc.startDate, '2027-07-12')
  assert.deepEqual(a.invalid, [])
})

test('two Days added at the front at once both stay; the original Days\' dates move, and the replicas agree', async () => {
  const { doc, days } = sample()
  const room = createRoom(2, { ...doc, startDate: '2027-07-10' }, 53, { maxDelay: 3 })
  const [a, b] = room.replicas
  assert.equal(a.store.addDay('start'), true)
  assert.equal(b.store.addDay('start'), true)
  await room.converge()
  assert.equal(a.store.doc.days.length, 4)
  assert.equal(content(a.store.doc), content(b.store.doc))
  // the known cost (collab-design point 7): startDate is one register, so the
  // original Days are one day off from where either person saw them
  assert.equal(a.store.doc.days.findIndex((d) => d.id === days.day1), 2)
  assert.equal(validatePlanning(a.store.doc).ok, true)
})

void act
void select

test('a bloc nobody placed on the paper prints in the same panel for everyone, whatever their screens look like', async () => {
  const { doc } = sample()
  const room = createRoom(2, doc, 51, { maxDelay: 3 })
  const [a, b] = room.replicas
  assert.equal(a.store.moveBloc('legend', 'left', 0), true)
  assert.equal(b.store.moveBloc('legend', 'top', 0), true)
  await room.converge()
  assert.notEqual(resolveView(a.store.doc).blocks.legend.place, resolveView(b.store.doc).blocks.legend.place)
  assert.equal(resolveView(a.store.doc).blocks.legend.paperPlace, resolveView(b.store.doc).blocks.legend.paperPlace)
})
