// SPDX-License-Identifier: MIT
// What an undo step was, in a few words, for the tooltip of Annuler and
// Rétablir (ruban slice, notes 291). Read off the two documents the step lies
// between rather than recorded at the thirty places that make one: a label
// written at each commit would be one more thing to forget, and this can
// only be wrong about a word, never about what undo does.

import type { PlanningDoc } from './model.ts'

/** A step's description: an English source string of the i18n catalog, and
 *  the count it speaks of when it has one. */
export interface StepLabel {
  key: string
  n?: number
}

const POSITION = ['dayId', 'trackId', 'start', 'end'] as const

/** Say what changed between `from` and `to`, whichever way the step runs. */
export function describeStep(from: PlanningDoc, to: PlanningDoc): StepLabel {
  if (from.title !== to.title) return { key: 'Rename the planning' }
  const before = new Map(from.activities.map((a) => [a.id, a]))
  const after = new Map(to.activities.map((a) => [a.id, a]))
  const added = to.activities.filter((a) => !before.has(a.id)).length
  const removed = from.activities.filter((a) => !after.has(a.id)).length
  if (added > 0 && removed === 0) return added === 1 ? { key: 'Add an activity' } : { key: 'Add {n} activities', n: added }
  if (removed > 0 && added === 0) return removed === 1 ? { key: 'Delete an activity' } : { key: 'Delete {n} activities', n: removed }
  if (added === 0 && removed === 0) {
    const changed = to.activities.filter((a) => JSON.stringify(before.get(a.id)) !== JSON.stringify(a))
    if (changed.length > 0) {
      const moved = changed.some((a) => POSITION.some((k) => a[k] !== before.get(a.id)![k]))
      if (moved) return { key: 'Move or resize' }
      return changed.length === 1 ? { key: 'Edit an activity' } : { key: 'Edit {n} activities', n: changed.length }
    }
  }
  return { key: 'Change the planning' }
}
