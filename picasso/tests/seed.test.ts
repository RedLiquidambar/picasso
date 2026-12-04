// Black-box tests for « nouveau picasso » and « éditer une copie » as the
// model sees them: what carries over from last year's camp to this year's
// (spec: .scratch/picasso-new-and-update/, ticket 02; notes 408–412).
// Public API only: plain data in, plain data out, nothing to mock.
//
// Two of the rules here are the reason this file exists: an imported entity
// keeps its id, and no result ever carries `collab`. Neither shows on screen,
// so no browser pass would ever catch them going wrong.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_FOOTER_SLOTS, addActivity, addAnnotation, addCategory, addHeaderField, addResponsible, addTeam, addTrack,
  copyPlanningFrom, createPlanning, hideTrack, newPlanningFrom, renameTrack, resolvePaper, resolvePrint, resolveView,
  setAxisWidth, setBackground, setBlockView, setDateFormat, setDayFieldValue, setGridHours, setNotes, setPanelSize,
  setPaper, setPlanningFieldValue, setPrint, setResponsibleCounts, setRowHeight, setSlotMinutes, setTrackFieldValue,
  setTrackWidth, validatePlanning, withoutCollab,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Last year's camp, as full as a real one: three dated Days, two Tracks (one
 * widened, one hidden on the middle Day), two Categories (one numbered from
 * the second Day), a person and a team of leaders, two participant Teams, a
 * field per scope with values entered in each, an Activity, an Annotation,
 * notes, and the whole look — dates, sizes, background, a bloc moved on
 * screen and on paper, A3 portrait, a hand scale, a footer saying the camp's
 * name and an annexe sheet. Plus `collab`, as a shared file carries it.
 */
function lastYear() {
  let doc = createPlanning('Camp des Hauts-Bois 2026', { dayCount: 3, startDate: '2026-07-20' })
  doc = setGridHours(doc, '08:00', '22:00')
  doc = setSlotMinutes(doc, 30)

  doc = renameTrack(doc, doc.tracks[0].id, 'Éclaireurs')
  doc = setTrackWidth(doc, doc.tracks[0].id, 18)
  doc = addTrack(doc, { label: 'Louveteaux' })
  const [eclaireurs, louveteaux] = doc.tracks.map((t) => t.id)
  doc = hideTrack(doc, doc.days[1].id, louveteaux)

  doc = addCategory(doc, {
    id: 'grand-jeu', name: 'Grand jeu', color: '#e07a00', prefix: 'GJ',
    numbering: { strategy: 'day-number', scope: 'day', anchorDayId: doc.days[1].id },
  })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#5b8c2a' })

  doc = addResponsible(doc, { abbrev: 'MLF', name: 'Mélanie Fauconnier', role: 'Intendance' })
  doc = addResponsible(doc, { abbrev: 'ÉqT', name: 'Équipe Thème', isTeam: true })
  doc = addTeam(doc, { name: 'Lynx' })
  doc = addTeam(doc, { name: 'Marmottes' })

  doc = addHeaderField(doc, 'day', { name: 'Chef de jour', type: 'responsible' })
  doc = addHeaderField(doc, 'track', { name: 'Intendance', type: 'text' })
  doc = addHeaderField(doc, 'planning', { name: 'Lieu', type: 'text' })
  const dayField = doc.dayFields[0].id
  const trackField = doc.trackFields[0].id
  const planningField = doc.planningFields[0].id
  doc = setDayFieldValue(doc, dayField, doc.days[0].id, doc.responsibles[0].id)
  doc = setTrackFieldValue(doc, trackField, doc.days[0].id, eclaireurs, 'Mélanie')
  doc = setPlanningFieldValue(doc, planningField, 'Les Hauts-Bois')

  doc = addActivity(doc, {
    dayId: doc.days[0].id, trackId: eclaireurs, start: '09:00', end: '10:30', label: 'Montage du camp',
    categoryId: 'grand-jeu', responsibleIds: [doc.responsibles[0].id], teamIds: [doc.teams[0].id],
  })
  doc = addAnnotation(doc, { dayId: doc.days[2].id, start: '14:00', end: '14:30', text: 'Les parents arrivent', align: 'center' })
  doc = setNotes(doc, '# À ne pas oublier\n\n- la caisse à outils')

  doc = setDateFormat(doc, 'dd/mm/yyyy')
  doc = setResponsibleCounts(doc, true)
  doc = setAxisWidth(doc, 9)
  doc = setRowHeight(doc, 1.4)
  doc = setBackground(doc, '#fffaf0')
  doc = setPanelSize(doc, 'right', 24)
  doc = setBlockView(doc, 'legend', { place: 'left', printOn: 'every-page', paperPlace: 'bottom', order: 0 })
  doc = setBlockView(doc, 'notes', { show: true, place: 'right', printOn: 'none' })
  doc = setPaper(doc, { size: 'A3', orientation: 'portrait', margins: { left: 15 } })
  doc = setPrint(doc, {
    band: 'first-row', scale: 120, fitHours: false, headerGap: 5,
    footerSlots: [{ ...DEFAULT_FOOTER_SLOTS[0], text: 'Hauts-Bois' }, DEFAULT_FOOTER_SLOTS[1], DEFAULT_FOOTER_SLOTS[2]],
    panels: { bottom: 12 },
    annexe: { blocs: { notes: { x: 5, y: 10 } } },
  })

  // what a shared planning carries, and what must never reach another one
  const shared: PlanningDoc = { ...doc, collab: { room: 'r-7f3a', readKey: 'k-9b21' } }
  return {
    doc: shared,
    eclaireurs, louveteaux, dayField, trackField, planningField,
    people: shared.responsibles.map((r) => r.id),
    teams: shared.teams.map((t) => t.id),
  }
}

const EVERYTHING = { categories: true, responsibles: true, teams: true, fields: true, tracks: true } as const

test('a new planning made from an old one is a planning of its own', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp des Hauts-Bois 2027', dayCount: 5, startDate: '2027-07-19' })

  assert.equal(next.title, 'Camp des Hauts-Bois 2027')
  assert.equal(next.format, 'picasso/planning')
  assert.equal(next.version, 3)
  assert.match(next.docId, UUID)
  assert.notEqual(next.docId, doc.docId)
  assert.ok(Number.isFinite(Date.parse(next.modified)))
  assert.equal(next.startDate, '2027-07-19')
  assert.equal(next.days.length, 5)
  next.days.forEach((day) => assert.match(day.id, UUID))
  // not one Day of last year's camp comes along: a date is a position
  assert.deepEqual(next.days.map((d) => d.id).filter((id) => doc.days.some((d) => d.id === id)), [])
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('a new planning starts with an empty board, no field values and no notes', () => {
  const { doc, dayField, trackField, planningField } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 3, keep: EVERYTHING })

  assert.deepEqual(next.activities, [])
  assert.deepEqual(next.annotations, [])
  assert.ok(!('notes' in next))
  assert.deepEqual(next.dayFields.find((f) => f.id === dayField)!.content, {})
  assert.deepEqual(next.trackFields.find((f) => f.id === trackField)!.content, {})
  assert.ok(!('content' in next.planningFields.find((f) => f.id === planningField)!))
})

test('the paper, the print settings and the running bands come over unasked', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2 })

  assert.deepEqual(resolvePaper(next), resolvePaper(doc))
  assert.equal(resolvePaper(next).size, 'A3')
  // the footer's own words and the annexe's millimetres travel with the rest
  assert.deepEqual(resolvePrint(next), resolvePrint(doc))
  assert.equal(resolvePrint(next).footerSlots[0].text, 'Hauts-Bois')
  assert.deepEqual(resolvePrint(next).annexe, { blocs: { notes: { x: 5, y: 10 } } })
})

test('the display settings and the blocs’ places come over unasked', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, startDate: '2027-07-19' })

  // the grid's hours and its resolution — which is also the snap step
  assert.deepEqual(next.grid, { startTime: '08:00', endTime: '22:00', slotMinutes: 30 })
  assert.notEqual(next.grid, doc.grid)
  // dates, sizes, background, counts, panels and every bloc's place, on
  // screen and on paper, in one comparison
  assert.deepEqual(resolveView(next), resolveView(doc))
  assert.equal(resolveView(next).blocks.legend.place, 'left')
  assert.equal(resolveView(next).blocks.legend.paperPlace, 'bottom')
})

test('with no flag set, nothing a leader did not ask for comes over', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2 })

  assert.deepEqual(next.categories, [])
  assert.deepEqual(next.responsibles, [])
  assert.deepEqual(next.teams, [])
  assert.deepEqual(next.dayFields, [])
  assert.deepEqual(next.trackFields, [])
  assert.deepEqual(next.planningFields, [])
  assert.deepEqual(next.library, [])
  // a planning always has somewhere to plan: one unnamed Track of its own
  assert.equal(next.tracks.length, 1)
  assert.equal(next.tracks[0].label, '')
  assert.ok(!doc.tracks.some((t) => t.id === next.tracks[0].id))
  assert.deepEqual(next.days.filter((d) => d.hiddenTrackIds !== undefined), [])
})

test('each flag brings its own part, and only its own', () => {
  const { doc } = lastYear()
  const filled = (next: PlanningDoc) => ({
    categories: next.categories.length > 0,
    responsibles: next.responsibles.length > 0,
    teams: next.teams.length > 0,
    fields: next.dayFields.length + next.trackFields.length + next.planningFields.length > 0,
    tracks: next.tracks.length > 1,
  })
  for (const flag of ['categories', 'responsibles', 'teams', 'fields', 'tracks'] as const) {
    const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: { [flag]: true } })
    assert.deepEqual(filled(next), {
      categories: flag === 'categories', responsibles: flag === 'responsibles', teams: flag === 'teams',
      fields: flag === 'fields', tracks: flag === 'tracks',
    }, `keep: { ${flag}: true }`)
    assert.deepEqual(validatePlanning(next), { ok: true, problems: [] }, `keep: { ${flag}: true }`)
  }
})

test('an imported Category, Responsible, Team or field keeps the id it had', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: EVERYTHING })

  assert.deepEqual(next.categories.map((c) => c.id), ['grand-jeu', 'repas'])
  assert.deepEqual(next.responsibles.map((r) => r.id), doc.responsibles.map((r) => r.id))
  assert.deepEqual(next.teams.map((t) => t.id), doc.teams.map((t) => t.id))
  assert.deepEqual(next.dayFields.map((f) => f.id), doc.dayFields.map((f) => f.id))
  assert.deepEqual(next.trackFields.map((f) => f.id), doc.trackFields.map((f) => f.id))
  assert.deepEqual(next.planningFields.map((f) => f.id), doc.planningFields.map((f) => f.id))
  assert.deepEqual(next.tracks.map((t) => t.id), doc.tracks.map((t) => t.id))
})

test('an imported Category keeps its prefix, its colour and how it counts', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: { categories: true } })

  const [jeu, repas] = next.categories
  assert.equal(jeu.name, 'Grand jeu')
  assert.equal(jeu.color, '#e07a00')
  assert.equal(jeu.prefix, 'GJ')
  assert.equal(jeu.numbering?.strategy, 'day-number')
  assert.equal(jeu.numbering?.scope, 'day')
  // the Day it counted from stayed behind, so it counts from the first again
  assert.ok(!('anchorDayId' in jeu.numbering!))
  assert.ok(!('numbering' in repas))
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('an imported team of leaders keeps its members, and a person their role', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: { responsibles: true } })

  assert.deepEqual(next.responsibles, doc.responsibles)
  assert.equal(next.responsibles[0].role, 'Intendance')
  assert.equal(next.responsibles[1].isTeam, true)
})

test('an imported field keeps its name and its type, and holds no value', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: { fields: true } })

  assert.deepEqual(next.dayFields, [{ id: doc.dayFields[0].id, type: 'responsible', name: 'Chef de jour', content: {} }])
  assert.deepEqual(next.trackFields, [{ id: doc.trackFields[0].id, type: 'text', name: 'Intendance', content: {} }])
  assert.deepEqual(next.planningFields, [{ id: doc.planningFields[0].id, type: 'text', name: 'Lieu' }])
  // a field of people with nobody imported still holds no dangling value
  assert.deepEqual(next.responsibles, [])
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('imported Tracks keep their names, their widths and what each Day hides', () => {
  const { doc, eclaireurs, louveteaux } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 3, keep: { tracks: true } })

  assert.deepEqual(next.tracks, doc.tracks)
  assert.equal(next.tracks[0].label, 'Éclaireurs')
  assert.equal(next.tracks[0].width, 18)
  // the hidden column keeps the position it had: the camp's second Day
  assert.deepEqual(next.days.map((d) => d.hiddenTrackIds ?? []), [[], [louveteaux], []])
  assert.ok(next.tracks.some((t) => t.id === eclaireurs))
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('a shorter or longer camp keeps the hidden columns it has room for', () => {
  const { doc, louveteaux } = lastYear()
  const shorter = newPlanningFrom(doc, { title: 'Week-end', dayCount: 2, keep: { tracks: true } })
  const longer = newPlanningFrom(doc, { title: 'Grand camp', dayCount: 5, keep: { tracks: true } })

  assert.deepEqual(shorter.days.map((d) => d.hiddenTrackIds ?? []), [[], [louveteaux]])
  assert.deepEqual(longer.days.map((d) => d.hiddenTrackIds ?? []), [[], [louveteaux], [], [], []])
  assert.deepEqual(validatePlanning(shorter), { ok: true, problems: [] })
  assert.deepEqual(validatePlanning(longer), { ok: true, problems: [] })
})

test('a Day hides nothing when the Tracks stayed behind', () => {
  const { doc } = lastYear()
  const next = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 3, keep: { categories: true } })

  assert.deepEqual(next.days.map((d) => d.hiddenTrackIds ?? []), [[], [], []])
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('no result carries the collaboration keys, whatever the source held', () => {
  const { doc } = lastYear()
  assert.ok('collab' in doc)

  for (const next of [
    newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2 }),
    newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: EVERYTHING }),
    copyPlanningFrom(doc, { title: 'Camp 2026 (copie)' }),
    copyPlanningFrom(doc, { title: 'Camp 2026 (copie)', clearActivities: true }),
  ]) {
    assert.ok(!('collab' in next))
  }
})

test('every result is a different document', () => {
  const { doc } = lastYear()
  const ids = [
    newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2 }).docId,
    newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2 }).docId,
    copyPlanningFrom(doc, { title: 'Camp 2026 (copie)' }).docId,
    copyPlanningFrom(doc, { title: 'Camp 2026 (copie)' }).docId,
  ]
  ids.forEach((id) => assert.match(id, UUID))
  assert.equal(new Set([...ids, doc.docId]).size, 5)
})

test('the title, the start date and the Day count are what was asked', () => {
  const { doc } = lastYear()
  const dated = newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 7, startDate: '2027-08-02' })
  assert.equal(dated.title, 'Camp 2027')
  assert.equal(dated.startDate, '2027-08-02')
  assert.equal(dated.days.length, 7)

  // a camp whose dates are not settled gets none invented for it, and an
  // undated planning is undated: the key is absent, not null
  for (const undated of [
    newPlanningFrom(doc, { title: 'Camp sans dates', dayCount: 4 }),
    newPlanningFrom(doc, { title: 'Camp sans dates', dayCount: 4, startDate: null }),
  ]) {
    assert.ok(!('startDate' in undated))
    assert.equal(resolveView(undated).dateFormat, 'dd/mm/yyyy')
  }
  assert.equal(newPlanningFrom(doc, { title: 'Un jour', dayCount: 1 }).days.length, 1)
})

test('a planning with no Day at all is a source like any other', () => {
  const empty = createPlanning('Brouillon', { dayCount: 0 })
  const next = newPlanningFrom(empty, { title: 'Camp 2027', dayCount: 3, keep: EVERYTHING })
  assert.equal(next.days.length, 3)
  assert.deepEqual(next.days.map((d) => d.hiddenTrackIds ?? []), [[], [], []])
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })

  const none = newPlanningFrom(empty, { title: 'Encore vide', dayCount: 0 })
  assert.deepEqual(none.days, [])
  assert.deepEqual(validatePlanning(none), { ok: true, problems: [] })

  const copy = copyPlanningFrom(empty, { title: 'Brouillon (copie)' })
  assert.deepEqual(copy.days, [])
  assert.deepEqual(validatePlanning(copy), { ok: true, problems: [] })
})

test('a planning with one unnamed Track is a source like any other', () => {
  const plain = createPlanning('Camp', { dayCount: 2 })
  const next = newPlanningFrom(plain, { title: 'Camp 2027', dayCount: 2, keep: EVERYTHING })
  assert.deepEqual(next.tracks, plain.tracks)
  assert.equal(next.tracks.length, 1)
  assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
})

test('fields this build has never heard of survive, in both paths', () => {
  const { doc } = lastYear()
  // what a NEWER Picasso wrote: its own version, a list of its own, and a
  // setting inside the view block it alone knows how to draw
  const newer = {
    ...doc, version: 9,
    weather: [{ dayId: doc.days[0].id, sky: 'orage' }],
    view: { ...doc.view, lanternHour: '22:30' },
  } as unknown as PlanningDoc
  const read = (planning: PlanningDoc) => planning as unknown as Record<string, unknown>

  for (const next of [
    newPlanningFrom(newer, { title: 'Camp 2027', dayCount: 2, keep: EVERYTHING }),
    copyPlanningFrom(newer, { title: 'Camp 2026 (copie)' }),
  ]) {
    assert.deepEqual(read(next).weather, [{ dayId: doc.days[0].id, sky: 'orage' }])
    assert.notEqual(read(next).weather, read(newer).weather)
    assert.equal((read(next).view as Record<string, unknown>).lanternHour, '22:30')
    // the content is a newer format's, so the result does not claim to be older
    assert.equal(next.version, 9)
    assert.deepEqual(validatePlanning(next), { ok: true, problems: [] })
  }
})

test('the planning a leader was looking at is left exactly as it was', () => {
  const { doc } = lastYear()
  const before = JSON.stringify(doc)

  newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 2, keep: EVERYTHING })
  newPlanningFrom(doc, { title: 'Camp 2027', dayCount: 9 })
  copyPlanningFrom(doc, { title: 'Camp 2026 (copie)' })
  copyPlanningFrom(doc, { title: 'Camp 2026 (copie)', clearActivities: true, startDate: null })

  assert.equal(JSON.stringify(doc), before)
})

test('a copy carries the whole planning, Activities included', () => {
  const { doc } = lastYear()
  const copy = copyPlanningFrom(doc, { title: 'Camp des Hauts-Bois 2026 (copie)', startDate: doc.startDate })

  assert.equal(copy.title, 'Camp des Hauts-Bois 2026 (copie)')
  assert.equal(copy.startDate, '2026-07-20')
  assert.deepEqual(copy.days, doc.days)
  assert.deepEqual(copy.tracks, doc.tracks)
  assert.deepEqual(copy.activities, doc.activities)
  assert.deepEqual(copy.annotations, doc.annotations)
  assert.deepEqual(copy.categories, doc.categories)
  assert.deepEqual(copy.responsibles, doc.responsibles)
  assert.deepEqual(copy.teams, doc.teams)
  assert.deepEqual(copy.dayFields, doc.dayFields)
  assert.deepEqual(copy.trackFields, doc.trackFields)
  assert.deepEqual(copy.planningFields, doc.planningFields)
  assert.equal(copy.notes, doc.notes)
  assert.deepEqual(copy.view, doc.view)
  assert.deepEqual(resolveView(copy), resolveView(doc))
  // a copy is another planning, and carries nothing of the first's identity
  assert.match(copy.docId, UUID)
  assert.notEqual(copy.docId, doc.docId)
  assert.ok(!('collab' in copy))
  assert.ok(Number.isFinite(Date.parse(copy.modified)))
  assert.deepEqual(validatePlanning(copy), { ok: true, problems: [] })
})

test('« vider les activités » empties the board and nothing else', () => {
  const { doc, dayField, planningField } = lastYear()
  const copy = copyPlanningFrom(doc, { title: 'Camp 2027', startDate: '2027-07-19', clearActivities: true })

  assert.deepEqual(copy.activities, [])
  assert.deepEqual(copy.annotations, [])
  // everything else is still last year's camp, Days and values included
  assert.deepEqual(copy.days, doc.days)
  assert.deepEqual(copy.categories, doc.categories)
  assert.deepEqual(copy.dayFields.find((f) => f.id === dayField)!.content, doc.dayFields[0].content)
  assert.equal(copy.planningFields.find((f) => f.id === planningField)!.content, 'Les Hauts-Bois')
  assert.equal(copy.notes, doc.notes)
  assert.equal(copy.startDate, '2027-07-19')
  assert.deepEqual(validatePlanning(copy), { ok: true, problems: [] })
})

test('a copy’s start date is what was asked, and can be cleared', () => {
  const { doc } = lastYear()
  assert.equal(copyPlanningFrom(doc, { title: 'Copie', startDate: '2028-07-17' }).startDate, '2028-07-17')
  for (const undated of [
    copyPlanningFrom(doc, { title: 'Copie', startDate: null }),
    copyPlanningFrom(doc, { title: 'Copie' }),
  ]) {
    assert.ok(!('startDate' in undated))
    assert.deepEqual(validatePlanning(undated), { ok: true, problems: [] })
  }
})

test('a copy shares no part of the planning it came from', () => {
  const { doc } = lastYear()
  const copy = copyPlanningFrom(doc, { title: 'Copie', startDate: doc.startDate })

  assert.notEqual(copy.days, doc.days)
  assert.notEqual(copy.activities[0], doc.activities[0])
  assert.notEqual(copy.view, doc.view)
  assert.notEqual(copy.categories[0].numbering, doc.categories[0].numbering)
})

test('an asked-for shape that cannot exist is refused', () => {
  const { doc } = lastYear()
  assert.throws(() => newPlanningFrom(doc, { title: 'Camp', dayCount: -1 }), /day count/)
  assert.throws(() => newPlanningFrom(doc, { title: 'Camp', dayCount: 2.5 }), /day count/)
  assert.throws(() => newPlanningFrom(doc, { title: 'Camp', dayCount: 2, startDate: '19 juillet' }), /start date/)
  assert.throws(() => copyPlanningFrom(doc, { title: 'Copie', startDate: '2027-13-40' }), /start date/)
})

// ── the keys, for the one path that mints outside this module ────────────

test('withoutCollab leaves the keys behind and touches nothing else', () => {
  // The armed copy of « modifier une copie » mints its `docId` in the shell,
  // at the moment of its first save, so it cannot come through the two
  // functions above — and notes 408 says EVERY minted identity drops the
  // keys. This is the rule it borrows instead of writing a second time.
  const source = lastYear().doc
  const keyed = { ...source, collab: { room: 'r-un-camp', key: 'sosecret' } }
  const bare = withoutCollab(keyed)
  assert.equal('collab' in bare, false)
  assert.equal(keyed.collab !== undefined, true, 'the source was mutated')
  // the same planning otherwise: identity included, since dropping the keys
  // is not what mints an identity
  assert.deepEqual({ ...bare, collab: keyed.collab }, keyed)
})

test('withoutCollab hands back a planning that never had keys unchanged', () => {
  const source = lastYear().doc
  delete (source as { collab?: unknown }).collab
  assert.equal(withoutCollab(source), source)
})
