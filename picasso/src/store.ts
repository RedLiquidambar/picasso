// SPDX-License-Identifier: MIT
// The editor's state: the planning on screen, what is selected, and where
// the keyboard is. One owner, so that no two parts of the runtime can hold
// different ideas of what the document is (notes 1-4).
//
// Two rules shape everything here, and both are load-bearing:
//
//  · **the document is a VALUE, replaced wholesale.** The model's mutations
//    are already pure and hand back a new document; this store keeps the one
//    they returned and never writes into it. That is what will let undo be a
//    stack of snapshots rather than a diary of reversals, and dirtiness a
//    position in that stack rather than a flag someone remembers to clear
//    (notes 5-9). Nothing mutates the document yet — the first edit arrives
//    with the keyboard move — but the shape is here so that it can.
//  · **it is compiled under the DOM-free project.** Edit state is arithmetic
//    over snapshots; the compiler keeps it that way (notes 2). What a pointer
//    event or a key press MEANS is translated by the shell into the calls
//    below, which is all the shell is left with.
//
// One notification, one full repaint (notes 3): `subscribe` takes a listener
// and says nothing about what changed. The shell decides how cheaply to
// honour it.

import { layoutBoard } from './board/layout.ts'
import type { BoardMode } from './board/layout.ts'
import { walkBoard } from './board/navigate.ts'
import type { BoardCursor, WalkDirection } from './board/navigate.ts'
import type { PlanningDoc } from './model.ts'

export type { BoardCursor, WalkDirection } from './board/navigate.ts'

/**
 * What the reader has picked out, and where their keyboard is.
 *
 * `ids` is a LIST from day one even though nothing in the interface puts
 * more than one activity in it yet: multi-selection is then a change to the
 * interface and not to this store (notes 10). `cursor` is the column the
 * arrows walk — null until something has been clicked, and on a planning
 * showing no column at all there is nowhere for it to be.
 *
 * Replaced as a whole, like the document: a field of it is never assigned.
 */
export interface Selection {
  readonly ids: readonly string[]
  readonly cursor: BoardCursor | null
}

/** What a press on the board found: the activity under the pointer, if any,
 *  and which column it landed in — a `BoardColumn.index`, or null where the
 *  grid has no column to speak of. The shell answers both from the DOM (the
 *  box's `data-activity-id`, the columns' own rectangle); where a gesture
 *  LANDS is arithmetic and stays arithmetic (notes 31). */
export interface BoardHit {
  activityId: string | null
  column: number | null
}

/** The editor's state, and the whole of what the shell may do to it. */
export interface EditorStore {
  /** The planning as it now is. A new object after every change. */
  readonly doc: PlanningDoc
  readonly mode: BoardMode
  readonly selection: Selection
  /** Called after anything above changed. The returned function unsubscribes. */
  subscribe(listener: () => void): () => void
  /** Switch between reading and editing. Leaving edit mode drops the
   *  selection: show mode has nothing selectable, so it has nothing
   *  selected. */
  setMode(mode: BoardMode): void
  /** Take `doc` as the planning from now on — what a save hands back, with
   *  its new modification stamp. Ids the new document doesn't have stop
   *  being selected, rather than naming activities that no longer exist. */
  replaceDoc(doc: PlanningDoc): void
  /** A click on the board: select what was under it (nothing = deselect),
   *  and put the keyboard in the column it landed in. Inert in show mode. */
  clickBoard(hit: BoardHit): void
  /** One bare arrow. True when the editor took the key — which is the
   *  shell's cue to keep the board from scrolling instead. */
  walk(direction: WalkDirection): boolean
}

const NOTHING: Selection = { ids: [], cursor: null }

/** True when two selections say the same thing, so that a click changing
 *  nothing doesn't repaint the board. */
function same(a: Selection, b: Selection): boolean {
  if (a.ids.length !== b.ids.length || a.ids.some((id, i) => id !== b.ids[i])) return false
  if (a.cursor === null || b.cursor === null) return a.cursor === b.cursor
  return a.cursor.dayId === b.cursor.dayId && a.cursor.trackId === b.cursor.trackId
}

/**
 * A store over `doc`, opened in `mode`. Which mode that is comes from
 * outside — the reader's own memory, which lives beside the file and never
 * in it (`mode.ts`).
 */
export function createStore(doc: PlanningDoc, mode: BoardMode): EditorStore {
  let current = doc
  let currentMode = mode
  let selection: Selection = NOTHING
  const listeners = new Set<() => void>()

  const announce = (): void => { for (const listener of [...listeners]) listener() }

  /** The board as it stands, which is the authority on which columns exist
   *  and what is drawn where. Laid out per click and per arrow press rather
   *  than cached: it is pure arithmetic over the current document, and a
   *  cache would be a second answer to the question the painter is asking
   *  at the same moment (performance is a non-issue at a camp's size —
   *  spec, Out of Scope). */
  const board = () => layoutBoard(current, { mode: currentMode })

  /** Replace the selection, announcing only a real change. */
  function select(next: Selection): void {
    if (same(next, selection)) return
    selection = next
    announce()
  }

  return {
    get doc() { return current },
    get mode() { return currentMode },
    get selection() { return selection },

    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },

    setMode(next) {
      if (next === currentMode) return
      currentMode = next
      // the cursor stays: it is where this reader's keyboard was, and
      // nothing about it is visible. What goes is the ring.
      if (next === 'show') selection = { ids: [], cursor: selection.cursor }
      announce()
    },

    replaceDoc(next) {
      current = next
      const alive = new Set(next.activities.map((a) => a.id))
      selection = { ids: selection.ids.filter((id) => alive.has(id)), cursor: selection.cursor }
      announce()
    },

    clickBoard(hit) {
      if (currentMode !== 'edit') return
      const column = hit.column === null ? undefined : board().columns[hit.column]
      // an id the document doesn't know is not a selection: a stale box, a
      // hand-edited file. The cursor still moves — the reader did click
      // somewhere.
      const known = hit.activityId !== null && current.activities.some((a) => a.id === hit.activityId)
      select({
        ids: known && hit.activityId !== null ? [hit.activityId] : [],
        cursor: column === undefined
          ? selection.cursor
          : { dayId: column.dayId, trackId: column.trackId },
      })
    },

    walk(direction) {
      if (currentMode !== 'edit') return false
      const [id] = selection.ids
      const cursor = selection.cursor
      // nothing selected: the arrows belong to the board's scrollbar, as
      // they do in show mode. Guessing a starting point would select an
      // activity nobody asked about.
      if (id === undefined || cursor === null) return false
      const step = walkBoard(board(), { activityId: id, cursor }, direction)
      // the key was ours either way: nothing that way means the selection
      // stays, not that the board scrolls instead (notes 43)
      if (step !== null) select({ ids: [step.activityId], cursor: step.cursor })
      return true
    },
  }
}
