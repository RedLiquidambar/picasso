// Black-box tests for the Board's activity boxes (spec:
// .scratch/picasso-board-render/, ticket 02). Plain data in, plain data
// out: minutes and column indices, never pixels or markup.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addCategory, addResponsible, addTeam, hideTrack, setResponsibleMembers } from '../src/model.ts'
import { SHOW, boxOf, camp, last, place } from './board-fixtures.ts'

test('an activity is a box in its Day’s and Track’s column', () => {
  let doc = camp(2, ['1B', '2B'])
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[1].id, start: '09:00', end: '10:30', label: 'Constructions' })
  const box = boxOf(doc, id)
  assert.equal(box.column, 3)
  assert.equal(box.label, 'Constructions')
})

test('a box’s offset and height come from its times, in minutes from the top of the grid', () => {
  let doc = camp(1, [''])
  let late: string, early: string
  // entered out of order on purpose: the list's order means nothing here
  ;[doc, late] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '14:00', end: '15:30', label: 'Jeu' })
  ;[doc, early] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '07:15', end: '08:00', label: 'Réveil' })
  assert.deepEqual([boxOf(doc, early).offset, boxOf(doc, early).height], [15, 45])
  assert.deepEqual([boxOf(doc, late).offset, boxOf(doc, late).height], [420, 90])
})

test('a box on a Day hiding its Track moves with the Day’s narrower columns', () => {
  let doc = camp(2, ['1B', '2B', '3B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[1].id, trackId: doc.tracks[2].id, start: '09:00', end: '10:00', label: 'x' })
  assert.equal(boxOf(doc, id).column, 4)
})

test('an activity on a Track its Day hides has no box — kept, not drawn', () => {
  let doc = camp(1, ['1B', '2B'])
  doc = hideTrack(doc, doc.days[0].id, doc.tracks[0].id)
  ;[doc] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'caché' })
  assert.deepEqual(layoutBoard(doc, SHOW).boxes, [])
})

test('a box carries its Category’s colour, with an ink that reads on it', () => {
  let doc = camp(1, [''])
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#f3c77b' })
  doc = addCategory(doc, { id: 'nuit', name: 'Nuit', color: '#1d2a5b' })
  let meal: string, night: string, plain: string
  ;[doc, meal] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '12:00', end: '13:00', label: 'Dîner', categoryId: 'repas' })
  ;[doc, night] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '21:00', end: '22:00', label: 'Veillée', categoryId: 'nuit' })
  ;[doc, plain] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '15:00', end: '16:00', label: 'Libre' })
  assert.deepEqual([boxOf(doc, meal).color, boxOf(doc, meal).ink], ['#f3c77b', 'dark'])
  assert.deepEqual([boxOf(doc, night).color, boxOf(doc, night).ink], ['#1d2a5b', 'light'])
  // uncategorised: no colour of its own, drawn in the Board's neutral one
  assert.deepEqual([boxOf(doc, plain).color, boxOf(doc, plain).ink], [null, null])
})

test('a colour the Board cannot read still gives a box with a colour and an ink', () => {
  let doc = camp(1, [''])
  doc = addCategory(doc, { id: 'x', name: 'X', color: 'rebeccapurple' })
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '12:00', end: '13:00', label: 'x', categoryId: 'x' })
  assert.deepEqual([boxOf(doc, id).color, boxOf(doc, id).ink], ['rebeccapurple', 'dark'])
})

test('a numbered Category puts its computed number before the name; others show the name as typed', () => {
  let doc = camp(2, ['2B'])
  doc = addCategory(doc, { id: 'ac', name: 'Activité', color: '#86a8e7', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'track' } })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#f3c77b' })
  const [day1, day2] = doc.days.map((d) => d.id)
  const track = doc.tracks[0].id
  let second: string, first: string, meal: string
  ;[doc] = place(doc, { dayId: day1, trackId: track, start: '09:00', end: '10:00', label: 'Jeu', categoryId: 'ac' })
  ;[doc, second] = place(doc, { dayId: day2, trackId: track, start: '14:00', end: '15:00', label: 'Constructions', categoryId: 'ac' })
  ;[doc, first] = place(doc, { dayId: day2, trackId: track, start: '09:00', end: '10:00', label: 'Rallye', categoryId: 'ac' })
  ;[doc, meal] = place(doc, { dayId: day2, trackId: track, start: '12:00', end: '13:00', label: 'Dîner  (tôt)', categoryId: 'repas' })
  assert.deepEqual([boxOf(doc, second).number, boxOf(doc, second).label], ['AC 2.2', 'Constructions'])
  assert.equal(boxOf(doc, first).number, 'AC 2.1')
  assert.deepEqual([boxOf(doc, meal).number, boxOf(doc, meal).label], [null, 'Dîner  (tôt)'])
})

test('a box shows its responsible’s abbreviation and its participant team', () => {
  let doc = camp(1, [''])
  doc = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie Borel' })
  const jos = last(doc.responsibles).id
  doc = addResponsible(doc, { abbrev: 'EThème', name: 'Équipe Thème' })
  const team = last(doc.responsibles).id
  doc = setResponsibleMembers(doc, team, [jos])
  doc = addTeam(doc, { name: 'Lynx' })
  const lynx = last(doc.teams).id
  let led: string, byTeam: string, bare: string
  ;[doc, led] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'Footing', responsibleIds: [jos], teamIds: [lynx] })
  ;[doc, byTeam] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '10:00', end: '11:00', label: 'Thème', responsibleIds: [team] })
  ;[doc, bare] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '11:00', end: '12:00', label: 'Libre' })
  assert.deepEqual([boxOf(doc, led).responsibles, boxOf(doc, led).teams], [['LuB'], ['Lynx']])
  // a team of leaders is shown by its own abbreviation, like a person
  assert.deepEqual([boxOf(doc, byTeam).responsibles, boxOf(doc, byTeam).teams], [['EThème'], []])
  assert.deepEqual([boxOf(doc, bare).responsibles, boxOf(doc, bare).teams], [[], []])
})

test('several Responsibles and Teams reach the box in the order the Activity lists them', () => {
  let doc = camp(1, [''])
  doc = addResponsible(doc, { abbrev: 'LuB', name: 'Lucie Borel' })
  doc = addResponsible(doc, { abbrev: '', name: 'Maël Perrot' })
  doc = addResponsible(doc, { abbrev: 'SM', name: 'Soline Marchal' })
  const [lucie, mael, soline] = doc.responsibles.map((r) => r.id)
  doc = addTeam(doc, { name: 'Lynx' })
  doc = addTeam(doc, { name: 'Écureuils' })
  const [lynx, ecureuils] = doc.teams.map((t) => t.id)
  let id: string
  ;[doc, id] = place(doc, {
    dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'Grand jeu',
    responsibleIds: [soline, mael, lucie], teamIds: [ecureuils, lynx],
  })
  // a Responsible minted without initials shows its name
  assert.deepEqual(boxOf(doc, id).responsibles, ['SM', 'Maël Perrot', 'LuB'])
  assert.deepEqual(boxOf(doc, id).teams, ['Écureuils', 'Lynx'])
})

test('a dangling reference in a hand-edited file leaves the box drawn, without it', () => {
  let doc = camp(1, [''])
  let id: string
  ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start: '09:00', end: '10:00', label: 'x' })
  doc = { ...doc, activities: doc.activities.map((a) => ({ ...a, responsibleIds: ['gone'], teamIds: ['gone'], categoryId: 'gone' })) }
  const box = boxOf(doc, id)
  assert.deepEqual([box.responsibles, box.teams, box.color, box.number], [[], [], null, null])
})

test('every numbering strategy and scope reaches the boxes', () => {
  let doc = camp(2, ['1B', '2B'])
  doc = addCategory(doc, { id: 'dl', name: 'DL', color: '#86a8e7', prefix: 'AC', numbering: { strategy: 'day-letter', scope: 'day' } })
  doc = addCategory(doc, { id: 'cn', name: 'CN', color: '#e79a86', prefix: 'CDF', numbering: { strategy: 'camp-number', scope: 'day' } })
  doc = addCategory(doc, { id: 'cl', name: 'CL', color: '#8fc1a9', numbering: { strategy: 'camp-letter', scope: 'track' } })
  const [d1, d2] = doc.days.map((d) => d.id)
  const [t1, t2] = doc.tracks.map((t) => t.id)
  const ids: string[] = []
  const put = (dayId: string, trackId: string, start: string, categoryId: string) => {
    let id: string
    ;[doc, id] = place(doc, { dayId, trackId, start, end: `${start.slice(0, 3)}45`, label: 'x', categoryId })
    ids.push(id)
  }
  // per Day, counted across the Day's Tracks together
  put(d2, t1, '09:00', 'dl'); put(d2, t2, '10:00', 'dl')
  // camp-wide, across Days
  put(d1, t1, '09:00', 'cn'); put(d2, t2, '09:00', 'cn')
  // camp-wide per Track, in letters, no prefix
  put(d1, t2, '11:00', 'cl'); put(d2, t2, '11:00', 'cl'); put(d2, t1, '11:00', 'cl')
  assert.deepEqual(ids.map((id) => boxOf(doc, id).number), ['AC 2.A', 'AC 2.B', 'CDF 1', 'CDF 2', 'A', 'B', 'A'])
})

test('a prefix with no numbering is on every box of its Category, a bare Category on none (editors 347 reverses the old suppression)', () => {
  let doc = camp(1, ['1B'])
  doc = addCategory(doc, { id: 'vie', name: 'Vie de camp', color: '#d9d4c7', prefix: 'VC' })
  doc = addCategory(doc, { id: 'rien', name: 'Rien', color: '#d9d4c7' })
  const ids: string[] = []
  for (const [start, categoryId] of [['09:00', 'vie'], ['10:00', 'vie'], ['11:00', 'rien']] as const) {
    let id: string
    ;[doc, id] = place(doc, { dayId: doc.days[0].id, trackId: doc.tracks[0].id, start, end: `${start.slice(0, 3)}45`, label: 'x', categoryId })
    ids.push(id)
  }
  assert.deepEqual(ids.map((id) => boxOf(doc, id).number), ['VC', 'VC', null])
})
