// SPDX-License-Identifier: MIT
// What a person's hands are in the middle of when other people's changes land
// (sync spec, ticket 02; collab-design point 9). A remote batch waits for no
// one: it is applied whatever the store is doing, and what the store was doing
// has to meet it without ever writing into an object that no longer exists.
//
// These are the pure decisions; the store applies them in `applyRemote`:
//   - a GESTURE whose subject is gone — or whose columns moved under the
//     measured board — is cancelled: nothing was written yet, nothing is lost;
//   - a CARD stays open and says which of its subjects went (`removed`), and
//     its Escape no longer takes a create back by restoring an old snapshot,
//     which would wipe what others have done since;
//   - a CELL whose Day, Track or field is gone is cancelled;
//   - the SELECTION and the column CURSOR are re-attached by identifier.
//
// Pure, DOM-free, no store: values in, values out.

import { layoutBoard } from './board/layout.ts'
import type { BoardCursor } from './board/navigate.ts'
import type { CellSession } from './cell.ts'
import { openCellSession } from './cell.ts'
import type { Gesture } from './drag.ts'
import type { EditorSession } from './editor.ts'
import type { PlanningDoc } from './model.ts'
import type { NoteSession } from './note.ts'

/** The board's columns as a reader of the gesture's metrics sees them: which
 *  (Day, Track) each index is. If this changes, an index the hand holds names
 *  something else. */
const columnsOf = (doc: PlanningDoc, mode: 'show' | 'edit'): string =>
  JSON.stringify(layoutBoard(doc, { mode }).columns.map((c) => [c.dayId, c.trackId]))

const known = (doc: PlanningDoc, id: string): boolean =>
  doc.activities.some((a) => a.id === id) || doc.annotations.some((a) => a.id === id)

/** Whether `gesture`, begun on the planning `before`, can go on over `after`. */
export function gestureSurvives(gesture: Gesture, before: PlanningDoc, after: PlanningDoc, mode: 'show' | 'edit'): boolean {
  const subject = gesture.subject
  switch (subject.kind) {
    case 'move': if (!subject.ids.every((id) => known(after, id))) return false; break
    case 'resize-start': case 'resize-end': case 'span': if (!known(after, subject.id)) return false; break
    case 'create':
      if (!after.days.some((d) => d.id === subject.spot.dayId) || !after.tracks.some((t) => t.id === subject.spot.trackId)) return false
      break
    case 'width': if (subject.trackId !== null && !after.tracks.some((t) => t.id === subject.trackId)) return false; break
    case 'lasso': break
  }
  // the metrics were measured off a board; if its columns are not those any
  // more, the hand's position means something else
  return columnsOf(before, mode) === columnsOf(after, mode)
}

/** `session` told which of its subjects `after` no longer holds. A card with
 *  all of them gone stays open. A session a create opened is ALWAYS rewritten,
 *  with `created` false (its Escape would restore a snapshot older than other
 *  people's work); any other comes back as the very same object when nothing
 *  changed. */
export function withRemoved<S extends EditorSession | NoteSession>(session: S, after: PlanningDoc): S {
  const ids = 'activityIds' in session ? session.activityIds : session.ids
  const removed = ids.filter((id) => !known(after, id))
  const before = session.removed ?? []
  const same = removed.length === before.length && removed.every((id, i) => id === before[i])
  // a remote batch has landed: the snapshot a create's Escape would restore
  // is older than other people's work, so the create is no longer taken back
  if (same && !session.created) return session
  return { ...session, removed, created: false }
}

/** Whether the cell can still be written: its Day, Track and field exist. */
export function cellSurvives(cell: CellSession, after: PlanningDoc): boolean {
  return openCellSession(after, cell.target) !== null
}

/** The cursor, put on a column that exists: its Day and Track kept when they
 *  are still there, else the one standing where they stood (the nearest). */
export function cursorReattached(cursor: BoardCursor | null, before: PlanningDoc, after: PlanningDoc): BoardCursor | null {
  if (cursor === null) return null
  const nearest = <T extends { id: string }>(was: readonly T[], now: readonly T[], id: string): string | null => {
    if (now.some((x) => x.id === id)) return id
    const at = was.findIndex((x) => x.id === id)
    return now[Math.min(Math.max(at, 0), now.length - 1)]?.id ?? null
  }
  const dayId = nearest(before.days, after.days, cursor.dayId)
  const trackId = nearest(before.tracks, after.tracks, cursor.trackId)
  return dayId === null || trackId === null ? null : { dayId, trackId }
}
