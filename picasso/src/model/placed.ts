// SPDX-License-Identifier: MIT
// What an Activity and an Annotation have in common: a place on the board. A
// move, a resize, a copy, the whole-Day flip and the lasso change or read only
// that, so they take either — and the id decides which (ids are minted once
// and never shared between the two lists).

import type { Activity, Annotation, PlanningDoc } from './types.ts'

/** An Activity or an Annotation: both hold `id`, `dayId`, an optional
 *  `trackId`, `start` and `end`. */
export type Placed = Activity | Annotation

/** The item `id` names, whichever list holds it. */
export function placedItem(doc: PlanningDoc, id: string): Placed | undefined {
  return doc.activities.find((a) => a.id === id) ?? doc.annotations.find((a) => a.id === id)
}

/** Which of the two `item` is: an Annotation is the one that holds `text`
 *  (an Activity holds a `label`). The one place that says so. */
export function isAnnotation(item: Placed): item is Annotation {
  return 'text' in item
}
