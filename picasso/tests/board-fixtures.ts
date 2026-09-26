// Shared by the Board's test files: a small planning built through the
// model's own mutations, so every fixture is valid by construction.

import assert from 'node:assert/strict'

import { layoutBoard } from '../src/board/layout.ts'
import { addActivity, addTrack, createPlanning, renameTrack } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

export const SHOW = { mode: 'show' } as const

/** A planning of `dayCount` Days and Tracks labelled `labels`, in order. */
export function camp(dayCount: number, labels: string[], startDate?: string): PlanningDoc {
  let doc = createPlanning('Camp', { dayCount, ...(startDate === undefined ? {} : { startDate }) })
  doc = renameTrack(doc, doc.tracks[0].id, labels[0])
  for (const label of labels.slice(1)) doc = addTrack(doc, { label })
  return doc
}

/** The last element — how the model's `add*` hands back what it added. */
export const last = <T>(list: T[]): T => list[list.length - 1]

/** The planning with one more Activity, and that Activity's id. */
export function place(doc: PlanningDoc, activity: Parameters<typeof addActivity>[1]): [PlanningDoc, string] {
  const next = addActivity(doc, activity)
  return [next, last(next.activities).id]
}

/** The box the layout draws for activity `id` — failing when there is none. */
export function boxOf(doc: PlanningDoc, id: string) {
  const box = layoutBoard(doc, SHOW).boxes.find((b) => b.activityId === id)
  assert.ok(box, `no box for activity ${id}`)
  return box
}
