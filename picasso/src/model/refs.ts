// SPDX-License-Identifier: MIT
// Resolving an id against the document, for every mutation module: each
// check throws on an id nothing answers to — a silent no-op would hand back
// a document the caller believes changed. Internal: never re-exported.

import type { Day, PlanningDoc } from './types.ts'

/** The Day with this id. */
export function findDay(doc: PlanningDoc, dayId: string): Day {
  const day = doc.days.find((d) => d.id === dayId)
  if (!day) throw new Error(`picasso model: no Day with id ${dayId}`)
  return day
}

/** Throws unless the camp has a Track with this id. */
export function checkTrack(doc: PlanningDoc, trackId: string): void {
  if (!doc.tracks.some((t) => t.id === trackId)) {
    throw new Error(`picasso model: no Track with id ${trackId}`)
  }
}

/** Throws unless the list has a Responsible with this id. */
export function checkResponsible(doc: PlanningDoc, responsibleId: string): void {
  if (!doc.responsibles.some((r) => r.id === responsibleId)) {
    throw new Error(`picasso model: no Responsible with id ${responsibleId}`)
  }
}

/** Throws unless the list has a Team with this id. */
export function checkTeam(doc: PlanningDoc, teamId: string): void {
  if (!doc.teams.some((t) => t.id === teamId)) {
    throw new Error(`picasso model: no Team with id ${teamId}`)
  }
}
