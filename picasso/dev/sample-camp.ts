// SPDX-License-Identifier: MIT
// A planning the size of a real camp, for DEVELOPMENT only — never shipped.
//
// Column density, band height and legibility can't be judged against three
// test activities (spec: .scratch/picasso-board-render/). This is shaped on
// the 2026 summer camp's Excel picasso: twelve days, three patrol timelines
// of which the first days show two, meals and wake-ups common to the whole
// camp, numbered SC/AC activities, activities overlapping lunch on one
// timeline, and one activity before the board's first hour.
//
// Every name in it — people, initials, place — is INVENTED: the Excel files
// it is shaped on hold real people, and this file is committed.
//
// Built through the model's own mutations, so it is valid by construction
// and follows the model when the model changes. Deterministic: no Math.random,
// so two builds show the same camp and a screenshot can be compared.

import {
  addActivity, addAnnotation, addCategory, addHeaderField, addResponsible, addTeam, addTrack, createPlanning,
  hideTrack, renameTrack, setAxisWidth, setDayFieldValue, setPlanningFieldValue, setResponsibleMembers, setRowHeight,
  setTrackFieldValue, setTrackWidth,
} from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

const last = <T>(list: T[]): T => list[list.length - 1]

const SC_THEMES = ['Cartographie', 'Nœuds', 'Premiers secours', 'Feu', 'Boussole', 'Signaux', 'Topographie', 'Froissartage']
const AC_THEMES = ['Constructions', 'Grand jeu de l’Ouest', 'Concours de sculpture', 'Rodéo', 'Chasse à l’or', 'Olympiades']
const VEILLEES = ['Veillée d’ouverture', 'Loup-garou géant', 'Veillée contes', 'Casino du Far West', 'Veillée chants', 'Feu de camp']

/** The development camp. */
export function sampleCamp(): PlanningDoc {
  let doc = createPlanning('Camp d’été 2026 — Western', { dayCount: 12, startDate: '2026-07-08' })
  doc = { ...doc, grid: { startTime: '07:00', endTime: '24:00', slotMinutes: 15 } }

  doc = renameTrack(doc, doc.tracks[0].id, '1B')
  doc = addTrack(doc, { label: '2B' })
  doc = addTrack(doc, { label: '3B' })
  const [b1, b2, b3] = doc.tracks.map((t) => t.id)
  // the 1B join on day 4: until then the camp shows two timelines
  for (const day of doc.days.slice(0, 3)) doc = hideTrack(doc, day.id, b1)
  // two Tracks of deliberately different widths, a row of its own height, and
  // a narrower time axis: the board a leader shaped, not the default one
  doc = setTrackWidth(doc, b2, 22)
  doc = setTrackWidth(doc, b3, 12)
  doc = setRowHeight(doc, 1.6)
  doc = setAxisWidth(doc, 9)

  doc = addCategory(doc, { id: 'vie', name: 'Vie de camp', color: '#d9d4c7' })
  doc = addCategory(doc, { id: 'repas', name: 'Repas', color: '#f3c77b' })
  doc = addCategory(doc, { id: 'sc', name: 'Technique scoute', color: '#8fc1a9', prefix: 'SC', numbering: { strategy: 'day-number', scope: 'track' } })
  doc = addCategory(doc, { id: 'ac', name: 'Activité', color: '#86a8e7', prefix: 'AC', numbering: { strategy: 'day-number', scope: 'track' } })
  doc = addCategory(doc, { id: 'ada', name: 'Aventure', color: '#e79a86', prefix: 'AdA', numbering: { strategy: 'camp-number', scope: 'day' } })
  doc = addCategory(doc, { id: 'veillee', name: 'Veillée', color: '#5b3f8f' })

  const people: Array<[string, string, string]> = [
    ['LuB', 'Lucie Borel', 'Cheffe de camp'],
    ['ThV', 'Théo Vuilleumier', 'Chef de camp'],
    ['NaP', 'Nadia Perret', 'Cheffe de camp adjointe'],
    ['SaF', 'Samuel Favre', 'Intendance'],
    ['InM', 'Inès Monnier', 'Matériel'],
    ['PB', 'Paul Bachmann', 'Santé'],
    ['ElJ', 'Elsa Jaquet', 'Programme'],
    ['HuR', 'Hugo Rey', 'Programme'],
  ]
  for (const [abbrev, name, role] of people) doc = addResponsible(doc, { abbrev, name, role })
  const leaders = doc.responsibles.map((r) => r.id)
  doc = addResponsible(doc, { abbrev: 'EThème', name: 'Équipe Thème' })
  doc = setResponsibleMembers(doc, last(doc.responsibles).id, [leaders[6], leaders[7]])

  for (const name of ['Lynx', 'Grizzly', 'Coyotes']) doc = addTeam(doc, { name })
  const teams = doc.teams.map((t) => t.id)

  doc = addHeaderField(doc, 'track', { name: 'Chef de jour', type: 'responsible' })
  const chefDeJour = last(doc.trackFields).id
  doc = addHeaderField(doc, 'day', { name: 'Shabbat', type: 'text' })
  const shabbat = last(doc.dayFields).id
  // the two kinds the first pair lacks, so every kind of cell can be clicked
  doc = addHeaderField(doc, 'day', { name: 'Permanence', type: 'responsible' })
  const permanence = last(doc.dayFields).id
  doc = addHeaderField(doc, 'track', { name: 'Remarque', type: 'text' })
  const remarque = last(doc.trackFields).id
  doc = addHeaderField(doc, 'planning', { name: 'Thème', type: 'text' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, 'Western')
  doc = addHeaderField(doc, 'planning', { name: 'Lieu', type: 'text' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, 'Le Pré-aux-Bouleaux')
  doc = addHeaderField(doc, 'planning', { name: 'Coach', type: 'text' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, 'Marthe Aubry')
  doc = addHeaderField(doc, 'planning', { name: 'Chef de camp', type: 'responsible' })
  doc = setPlanningFieldValue(doc, last(doc.planningFields).id, leaders[0])

  doc.days.forEach((day, d) => {
    // the 1B's first days have no timeline to lead: those cells stay empty
    doc.tracks.forEach((track, t) => {
      if (d >= 3 || t > 0) doc = setTrackFieldValue(doc, chefDeJour, day.id, track.id, leaders[(d + t) % leaders.length])
    })
    if (d % 2 === 0) doc = setDayFieldValue(doc, permanence, day.id, leaders[(d + 2) % leaders.length])
    if (d % 4 === 1) doc = setTrackFieldValue(doc, remarque, day.id, doc.tracks[d % doc.tracks.length].id, 'Sortie à la journée')
    if (d % 3 === 1) doc = setDayFieldValue(doc, shabbat, day.id, `Matin : ${people[d % 8][0]} / Aprem : ${people[(d + 3) % 8][0]}`)
  })

  const hike = 8 // day 9: bivouac, which is why its wake-up is early
  doc.days.forEach((day, d) => {
    const common = (start: string, end: string, label: string, categoryId: string, extra: { teamIds?: string[] } = {}) => {
      doc = addActivity(doc, { dayId: day.id, start, end, label, categoryId, ...extra })
    }
    const on = (trackId: string, start: string, end: string, label: string, categoryId: string, responsibleId?: string) => {
      doc = addActivity(doc, { dayId: day.id, trackId, start, end, label, categoryId, ...(responsibleId ? { responsibleIds: [responsibleId] } : {}) })
    }
    const tracks = d < 3 ? [b2, b3] : [b1, b2, b3]

    doc = addAnnotation(doc, { dayId: day.id, start: '07:30', end: '07:45', text: 'Réveil chefs + prière', align: 'center' })
    common('08:30', '09:00', 'Déjeuner', 'repas')
    common('12:00', '13:00', 'Dîner', 'repas')
    common('13:00', '13:30', 'Tâches', 'vie', { teamIds: [teams[d % teams.length]] })
    common('18:30', '19:30', 'Souper', 'repas')

    tracks.forEach((trackId, t) => {
      const who = (k: number) => leaders[(d + t + k) % leaders.length]
      on(trackId, '07:45', '08:00', 'Réveil jeunes', 'vie')
      on(trackId, '08:00', '08:30', 'Footing', 'vie', who(0))
      on(trackId, '09:00', '10:30', SC_THEMES[(d + t) % SC_THEMES.length], 'sc', who(1))
      on(trackId, '10:30', '12:00', AC_THEMES[(d + 2 * t) % AC_THEMES.length], 'ac', who(2))
      if (d === hike) {
        on(trackId, '13:30', '18:30', 'Bivouac / marche', 'ada', leaders[6 + (t % 2)])
      } else {
        on(trackId, '13:30', '15:30', AC_THEMES[(d + 2 * t + 1) % AC_THEMES.length], 'ac', who(3))
        on(trackId, '15:30', '16:00', 'Goûter', 'repas')
        on(trackId, '16:00', '18:00', SC_THEMES[(d + t + 3) % SC_THEMES.length], 'sc', who(4))
      }
      doc = addAnnotation(doc, { dayId: day.id, trackId, start: '21:45', end: '22:15', text: 'Coucher' })
    })
    common('19:45', '21:30', VEILLEES[d % VEILLEES.length], 'veillee')
  })

  // the real file's cases worth drawing: a test on one timeline while the
  // others are at lunch, two optional activities side by side, a night
  // game running to midnight, and a hike wake-up before the board's first hour
  const day5 = doc.days[4].id
  doc = addActivity(doc, { dayId: day5, trackId: b3, start: '12:15', end: '12:45', label: 'Test nœuds', categoryId: 'sc' })
  doc = addActivity(doc, { dayId: day5, trackId: b2, start: '16:00', end: '17:00', label: 'Atelier cuir (option)', categoryId: 'ac' })
  // and one on the FIRST timeline during a meal, where it would cover the
  // band's own name
  doc = addActivity(doc, { dayId: doc.days[5].id, trackId: b1, start: '12:00', end: '12:30', label: 'Infirmerie', categoryId: 'vie', responsibleIds: [leaders[5]] })
  doc = addActivity(doc, { dayId: doc.days[10].id, start: '22:30', end: '24:00', label: 'Jeu de nuit', categoryId: 'ada', responsibleIds: [last(doc.responsibles).id] })
  // several Responsibles and Teams on one activity: tall, the two blocks stack
  // under the name; short, they share its width
  const pairing = { responsibleIds: [leaders[1], leaders[2]], teamIds: [teams[0], teams[1]] }
  doc = addActivity(doc, { dayId: doc.days[6].id, trackId: b1, start: '22:30', end: '23:45', label: 'Grand jeu', categoryId: 'ada', ...pairing })
  doc = addActivity(doc, { dayId: doc.days[6].id, trackId: b2, start: '22:30', end: '23:00', label: 'Grand jeu (bis)', categoryId: 'ada', ...pairing })
  doc = addActivity(doc, { dayId: doc.days[hike].id, trackId: b2, start: '06:30', end: '07:15', label: 'Réveil bivouac', categoryId: 'vie' })
  return doc
}
