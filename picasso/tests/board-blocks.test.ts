// Black-box tests for the Board's legend, responsibles and metadata blocks
// (spec: .scratch/picasso-board-render/, ticket 06): what each lists, and
// where the document places it.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { boardBlocks } from '../src/board/blocks.ts'
import { lookup } from '../src/board/lookup.ts'
import { layoutBoard } from '../src/board/layout.ts'
import {
  addActivity, addCategory, addHeaderField, addResponsible, addTeam, hideTrack, responsibleUsage, setBlockView,
  setNotes, setPlanningFieldValue, setResponsibleCounts, setResponsibleMembers,
} from '../src/model.ts'
import type { PlanningDoc, ViewBlock } from '../src/model.ts'
import { SHOW, camp, last } from './board-fixtures.ts'

const blockOf = (doc: PlanningDoc, kind: ViewBlock) => layoutBoard(doc, SHOW).blocks.find((b) => b.kind === kind)

/** A planning using two of its three Categories — one of them only on a
 *  Track its Day hides — with two leaders, a team of them, and two
 *  planning fields of which one is filled. */
function furnished(): PlanningDoc {
  let doc = camp(1, ['1B', '2B'])
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#f3c77b' })
  doc = addCategory(doc, { id: 'sc', name: 'Technique scoute', color: '#8fc1a9', prefix: 'SC', numbering: { strategy: 'day-number', scope: 'track' } })
  // a prefix but no numbering: its boxes carry the prefix alone, so the legend's chip does too (editors 347)
  doc = addCategory(doc, { id: 'vie', name: 'Vie de camp', color: '#d9d4c7', prefix: 'VC' })
  doc = addCategory(doc, { id: 'jamais', name: 'Jamais utilisée', color: '#000000' })
  const [day] = doc.days.map((d) => d.id)
  doc = hideTrack(doc, day, doc.tracks[1].id)
  doc = addActivity(doc, { dayId: day, start: '12:00', end: '13:00', label: 'Dîner', categoryId: 'repas' })
  doc = addActivity(doc, { dayId: day, trackId: doc.tracks[1].id, start: '09:00', end: '10:00', label: 'Nœuds', categoryId: 'sc' })
  doc = addActivity(doc, { dayId: day, trackId: doc.tracks[0].id, start: '07:00', end: '07:15', label: 'Réveil', categoryId: 'vie' })

  doc = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie Borel', role: 'Chef de camp' })
  const jos = last(doc.responsibles).id
  doc = addResponsible(doc, { abbrev: 'ThV', name: 'Théo Vuilleumier' })
  const anm = last(doc.responsibles).id
  doc = addResponsible(doc, { abbrev: 'EThème', name: 'Équipe Thème', role: 'Thème' })
  doc = setResponsibleMembers(doc, last(doc.responsibles).id, [jos, anm])

  doc = addHeaderField(doc, 'planning', { name: 'Lieu', type: 'text' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, 'Le Pré-aux-Bouleaux')
  doc = addHeaderField(doc, 'planning', { name: 'Coach', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'Chef camp', type: 'responsible' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, jos)
  doc = addTeam(doc, { name: 'Lynx' })
  doc = addHeaderField(doc, 'planning', { name: 'Patrouille de service', type: 'team' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, last(doc.teams).id)
  return doc
}

test('the legend lists the Categories activities use, in the planning’s order, with their colours', () => {
  const legend = blockOf(furnished(), 'legend')
  assert.deepEqual(legend?.kind === 'legend' && legend.entries, [
    { name: 'Repas', prefix: null, color: '#f3c77b', ink: 'dark' },
    // used only on a hidden Track: still used, since the activity still exists
    { name: 'Technique scoute', prefix: 'SC', color: '#8fc1a9', ink: 'dark' },
    { name: 'Vie de camp', prefix: 'VC', color: '#d9d4c7', ink: 'dark' },
  ])
})

test('the responsibles list gives abbreviation, name and role, a team of leaders as one entry', () => {
  const list = blockOf(furnished(), 'responsibles')
  assert.deepEqual(list?.kind === 'responsibles' && list.entries, [
    { abbrev: 'LuB', name: 'Lucie Borel', role: 'Chef de camp', count: null, members: [] },
    { abbrev: 'ThV', name: 'Théo Vuilleumier', role: null, count: null, members: [] },
    { abbrev: 'EThème', name: 'Équipe Thème', role: 'Thème', count: null, members: ['LuB', 'ThV'] },
  ])
})

test('the responsibles list puts the teams of leaders last, each group in the document order', () => {
  const doc = furnished()
  const [lu, th, team] = doc.responsibles
  const later = { ...th, id: 'late', abbrev: 'ZeZ', name: 'Zélie Zwahlen' }
  const list = blockOf({ ...doc, responsibles: [team, lu, later, th] }, 'responsibles')
  assert.deepEqual(list?.kind === 'responsibles' && list.entries.map((e) => e.abbrev), ['LuB', 'ZeZ', 'ThV', 'EThème'])
})

test('the metadata block lists every planning field on screen, references resolved, an unset one empty', () => {
  const doc = furnished()
  const meta = blockOf(doc, 'metadata')
  const [lieu, coach, chef, patrouille] = doc.planningFields.map((f) => f.id)
  assert.deepEqual(meta?.kind === 'metadata' && meta.entries, [
    { fieldId: lieu, name: 'Lieu', text: 'Le Pré-aux-Bouleaux' },
    // listed though unset: the value is typed where it is read
    { fieldId: coach, name: 'Coach', text: '' },
    // a person by their full name here: the block has the room the band hasn't
    { fieldId: chef, name: 'Chef camp', text: 'Lucie Borel' },
    { fieldId: patrouille, name: 'Patrouille de service', text: 'Lynx' },
  ])
})

test('on paper an unset planning field is left out: a printed « Coach : » with nothing after it reads as a mistake', () => {
  const doc = furnished()
  const meta = boardBlocks(doc, lookup(doc), 'paper').find((b) => b.kind === 'metadata')
  assert.deepEqual(meta?.kind === 'metadata' && meta.entries.map((e) => e.name), ['Lieu', 'Chef camp', 'Patrouille de service'])
})

test('with no view block, the blocs sit at their defaults and the notes stay hidden', () => {
  assert.deepEqual(layoutBoard(furnished(), SHOW).blocks.map((b) => [b.kind, b.place, b.printOn]), [
    ['legend', 'bottom', 'every-page'],
    ['responsibles', 'right', 'first-page'],
    ['metadata', 'top', 'first-page'],
  ])
})

test('each block carries the placement and printing the document declares', () => {
  let doc = setBlockView(furnished(), 'legend', { place: 'right' })
  doc = setBlockView(doc, 'metadata', { place: 'top', printOn: 'every-page' })
  assert.deepEqual(layoutBoard(doc, SHOW).blocks.map((b) => [b.kind, b.place, b.printOn]), [
    ['legend', 'right', 'every-page'],
    ['responsibles', 'right', 'first-page'],
    ['metadata', 'top', 'every-page'],
  ])
})

test('a hidden block is not laid out', () => {
  const doc = setBlockView(furnished(), 'responsibles', { show: false })
  assert.deepEqual(layoutBoard(doc, SHOW).blocks.map((b) => b.kind), ['legend', 'metadata'])
})

const fresh = () => camp(1, [''])
const kinds = (doc: PlanningDoc, surface?: 'screen' | 'paper') => boardBlocks(doc, lookup(doc), surface).map((b) => b.kind)

test('on screen a shown writing bloc is laid out empty; the derived two wait for entries', () => {
  // a fresh planning: no Category used, nobody listed, no field filled
  assert.deepEqual(kinds(fresh()), ['metadata'])
  // the notes show empty once shown: somewhere to type the first word
  assert.deepEqual(kinds(setBlockView(fresh(), 'notes', { show: true })), ['metadata', 'notes'])
  // …and a hidden writing bloc is still absent
  assert.deepEqual(kinds(setBlockView(fresh(), 'metadata', { show: false })), [])
})

test('on paper an empty bloc is dropped — except the note, which lands with its title and nothing under it', () => {
  // the three that fill themselves have nothing to say until they have entries
  const printed = setBlockView(fresh(), 'legend', { printOn: 'every-page' })
  assert.deepEqual(kinds(printed, 'paper'), [])
  // the note is what a leader writes after putting it on a sheet, so it is there to be seen
  const shown = setBlockView(fresh(), 'notes', { show: true, printOn: 'first-page' })
  assert.deepEqual(kinds(shown, 'paper'), ['notes'])
  assert.deepEqual(kinds(setNotes(shown, '   \n'), 'paper'), ['notes'])
  assert.deepEqual(kinds(setNotes(shown, 'confirmer les aînés'), 'paper'), ['notes'])
  assert.deepEqual(kinds(furnished(), 'paper'), ['legend', 'responsibles', 'metadata'])
})

test('the notes bloc carries the planning’s text, and blocs follow the document’s order', () => {
  let doc = setNotes(setBlockView(furnished(), 'notes', { show: true }), 'demander le matériel')
  const notes = boardBlocks(doc, lookup(doc)).find((b) => b.kind === 'notes')
  assert.equal(notes?.kind === 'notes' && notes.text, 'demander le matériel')
  assert.deepEqual(kinds(doc), ['legend', 'responsibles', 'metadata', 'notes'])
  doc = setBlockView(doc, 'notes', { order: -1 })
  assert.deepEqual(kinds(doc), ['notes', 'legend', 'responsibles', 'metadata'])
})

test('dangling references in a hand-edited file drop out of the blocks rather than crash', () => {
  let doc = furnished()
  doc = { ...doc, responsibles: doc.responsibles.map((r) => (r.members ? { ...r, members: [...r.members, 'gone'] } : r)) }
  doc = { ...doc, planningFields: doc.planningFields.map((f) => (f.type === 'responsible' ? { ...f, content: 'gone' } : f)) }
  const list = blockOf(doc, 'responsibles')
  assert.deepEqual(list?.kind === 'responsibles' && list.entries[2].members, ['LuB', 'ThV'])
  const meta = blockOf(doc, 'metadata')
  assert.deepEqual(meta?.kind === 'metadata' && meta.entries.map((e) => e.name), ['Lieu', 'Coach', 'Chef camp', 'Patrouille de service'])
})

test('on paper `printOn` decides, not `show`: a bloc masked on screen is still printed', () => {
  const doc = setBlockView(furnished(), 'legend', { show: false })
  assert.deepEqual(kinds(doc), ['responsibles', 'metadata'])
  assert.deepEqual(kinds(doc, 'paper'), ['legend', 'responsibles', 'metadata'])
  // …and the other way: printOn none keeps a bloc off the paper, not off the screen
  const unprinted = setBlockView(furnished(), 'metadata', { printOn: 'none' })
  assert.deepEqual(kinds(unprinted), ['legend', 'responsibles', 'metadata'])
  assert.deepEqual(kinds(unprinted, 'paper'), ['legend', 'responsibles'])
})

test('hiding a bloc keeps its place, so showing it again puts it back', () => {
  const placed = setBlockView(furnished(), 'legend', { place: 'left', order: 5 })
  const hidden = setBlockView(placed, 'legend', { show: false })
  const back = setBlockView(hidden, 'legend', { show: true })
  const at = (doc: PlanningDoc) => boardBlocks(doc, lookup(doc)).find((b) => b.kind === 'legend')?.place
  assert.equal(at(hidden), undefined)
  assert.equal(at(back), 'left')
  assert.deepEqual(back.view?.blocks?.legend, { place: 'left', order: 5, show: true })
})

test('the legend’s chip of a numbered Category with no prefix carries no text (editors 347, fourth cell)', () => {
  let doc = furnished()
  doc = addCategory(doc, { id: 'num', name: 'Numérotée', color: '#cccccc', numbering: { strategy: 'camp-number', scope: 'day' } })
  doc = addActivity(doc, { dayId: doc.days[0].id, start: '14:00', end: '15:00', label: 'Atelier', categoryId: 'num' })
  const legend = blockOf(doc, 'legend')
  assert.equal(legend?.kind === 'legend' && legend.entries.find((e) => e.name === 'Numérotée')?.prefix, null)
})

test('the responsibles bloc carries a count only when the document asks, direct references only, a zero included (editors 329–331)', () => {
  const doc = furnished()
  const [lub, thv, team] = doc.responsibles.map((r) => r.id)
  let counted = addActivity(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '10:00', end: '11:00', label: 'a', responsibleIds: [lub, team] })
  counted = addActivity(counted, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '11:00', end: '12:00', label: 'b', responsibleIds: [team] })
  const counts = (d: PlanningDoc) => {
    const b = blockOf(d, 'responsibles')
    return b?.kind === 'responsibles' ? b.entries.map((e) => e.count) : []
  }
  assert.deepEqual(counts(counted), [null, null, null], 'off by default')
  // on: LuB her own 1 (not the team's 2), the team its own 2, ThV a zero shown
  assert.deepEqual(counts(setResponsibleCounts(counted, true)), [1, 0, 2])
  assert.equal(responsibleUsage(counted, thv), 0)
  assert.deepEqual(counts(setResponsibleCounts(setResponsibleCounts(counted, true), false)), [null, null, null])
})

test('the teams legend is hidden by default, waits in the right panel, and lists the teams once shown', () => {
  const doc = camp(1, [''])
  assert.ok(!boardBlocks(doc, lookup(doc)).some((b) => b.kind === 'teams'))
  const shown = setBlockView(addTeam(doc, { name: 'Les Loups' }), 'teams', { show: true })
  const block = boardBlocks(shown, lookup(shown)).find((b) => b.kind === 'teams')
  assert.equal(block?.place, 'right')
  assert.deepEqual(block?.kind === 'teams' && block.entries.map((e) => e.name), ['Les Loups'])
  // nothing to list, nothing drawn — and never on paper unless asked
  const bare = setBlockView(doc, 'teams', { show: true })
  assert.ok(!boardBlocks(bare, lookup(bare)).some((b) => b.kind === 'teams'))
  assert.ok(!boardBlocks(shown, lookup(shown), 'paper').some((b) => b.kind === 'teams'))
})
