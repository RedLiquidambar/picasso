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
//
// Undo is the pay-off of the first rule and is written as its consequence: a
// stack of `{ doc, selection }` snapshots, one entry per keypress, carrying
// the selection as it was so that undoing puts the reader back looking at
// what changed back (notes 5-9). It holds this session only — nothing of it
// reaches the file, and it cannot reach back past the moment the file was
// opened. And "unsaved work" is a POSITION in that stack compared with the
// position at the last save, never a flag: undo your way back to what you
// saved and the document is honestly clean again. It could not be object
// identity either, since `savePlanning` stamps `modified` and the saved
// document is therefore never the one on screen.

import { minutesOf } from './board/clock.ts'
import { landActivity, stepFrom } from './board/landing.ts'
import { layoutBoard } from './board/layout.ts'
import type { BoardLayout, BoardMode } from './board/layout.ts'
import { walkBoard } from './board/navigate.ts'
import type { BoardCursor, WalkDirection } from './board/navigate.ts'
import { moveActivity } from './model.ts'
import type { Activity, PlanningDoc } from './model.ts'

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
  /** Work done since the last save — a position in the undo stack compared
   *  with the position that save was made at, so that undoing back to it is
   *  clean again (notes 8). */
  readonly dirty: boolean
  /** Whether there is anything left to undo, and to redo: what a bar or a
   *  menu would grey out. */
  readonly canUndo: boolean
  readonly canRedo: boolean
  /** Called after anything above changed. The returned function unsubscribes. */
  subscribe(listener: () => void): () => void
  /** Switch between reading and editing. Leaving edit mode drops the
   *  selection: show mode has nothing selectable, so it has nothing
   *  selected. */
  setMode(mode: BoardMode): void
  /** Take `doc` as the planning now on disk — what a save hands back, with
   *  its new modification stamp — and call this the clean state. Ids the new
   *  document doesn't have stop being selected, rather than naming
   *  activities that no longer exist. Not an edit: it pushes nothing onto
   *  the undo stack, because nothing about the planning changed. */
  markSaved(doc: PlanningDoc): void
  /** A click on the board: select what was under it (nothing = deselect),
   *  and put the keyboard in the column it landed in. Inert in show mode. */
  clickBoard(hit: BoardHit): void
  /** One bare arrow. True when the editor took the key — which is the
   *  shell's cue to keep the board from scrolling instead. */
  walk(direction: WalkDirection): boolean
  /** `D` held with an arrow: move the selected activity one step of the
   *  planning's own grid, or one column — into the neighbouring Day where
   *  that is the next column. One press is one undo entry, and a move that
   *  lands where it already was is no entry at all. True when the editor
   *  took the key, clamped at the board's edge included. */
  moveSelection(direction: WalkDirection): boolean
  /** Step back through this session's edits, and forward again. True when
   *  there was something to do. */
  undo(): boolean
  redo(): boolean
}

const NOTHING: Selection = { ids: [], cursor: null }

/** One undoable state. Snapshots share structure — a mutation copies the
 *  lists it touches and nothing else — so a hundred of them cost about one
 *  document (notes 9). */
interface Snapshot {
  doc: PlanningDoc
  selection: Selection
}

/** How far back undo reaches. A cap costs one line and removes the
 *  question; a camp's afternoon of edits never approaches it. */
const UNDO_LIMIT = 100

/** A save point that can no longer be returned to: its branch was undone
 *  away, or it fell off the end of the capped stack. No stack length ever
 *  equals it, so the document stays honestly dirty. */
const NEVER = -1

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
  /** What this session did, oldest first: the state BEFORE each edit. Empty
   *  at open, which is what makes undo stop at the moment the file was
   *  opened rather than claim a history it does not have (notes 5). */
  let past: Snapshot[] = []
  /** What was undone, newest first — discarded by the next edit. */
  let future: Snapshot[] = []
  /** The length `past` had when the document was last written to disk.
   *  NEVER when that state can no longer be returned to. */
  let savedAt = 0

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

  /**
   * Take `next` as the planning, as one undoable step. The document that
   * arrives is whatever one of the model's pure mutations returned — this
   * never builds one, which is what keeps every invariant the model enforces
   * out of reach of a convenience (spec, story 62).
   */
  function commit(next: PlanningDoc, nextSelection: Selection): void {
    // the state as it was, so that undo restores what was selected at the
    // time and not merely what the document said (notes 7)
    past.push({ doc: current, selection })
    // a new edit after an undo abandons the branch that was undone — and if
    // the saved state was on it, it can never be returned to, so the document
    // is dirty from here on whatever the stack's length says (notes 8)
    if (future.length > 0 && savedAt > past.length - 1) savedAt = NEVER
    future = []
    if (past.length > UNDO_LIMIT) {
      past.shift()
      // the save point moved with it, and off the end if that is where it was
      savedAt = savedAt === NEVER ? NEVER : savedAt - 1
    }
    current = next
    selection = nextSelection
    announce()
  }

  /** The column the keyboard should be in once `activity` has moved: the one
   *  it now sits in, or — for a common activity, which sits in none — the
   *  reader's own Track on its new Day, falling back to that Day's first.
   *  The alternative is a cursor left on a column the selected activity is
   *  no longer in, where the next ↑ or ↓ would find nothing. */
  function cursorAfter(layout: BoardLayout, activity: Activity): BoardCursor | null {
    const inColumns = (dayId: string, trackId: string | undefined) =>
      layout.columns.find((c) => c.dayId === dayId && (trackId === undefined || c.trackId === trackId))
    const column = activity.trackId === undefined
      ? inColumns(activity.dayId, selection.cursor?.trackId) ?? inColumns(activity.dayId, undefined)
      : inColumns(activity.dayId, activity.trackId)
    return column === undefined ? selection.cursor : { dayId: column.dayId, trackId: column.trackId }
  }

  return {
    get doc() { return current },
    get mode() { return currentMode },
    get selection() { return selection },
    get dirty() { return past.length !== savedAt },
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },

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

    markSaved(next) {
      current = next
      const alive = new Set(next.activities.map((a) => a.id))
      selection = { ids: selection.ids.filter((id) => alive.has(id)), cursor: selection.cursor }
      // this is now what is on disk, so this is where clean is
      savedAt = past.length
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

    moveSelection(direction) {
      if (currentMode !== 'edit') return false
      const [id] = selection.ids
      if (id === undefined) return false
      const activity = current.activities.find((a) => a.id === id)
      if (activity === undefined) return false
      const layout = board()
      const want = wanted(layout, activity, direction)
      if (want === null) return true

      const landing = landActivity(current, layout, id, want)
      // Through the model's own mutation, always: it validates the resulting
      // placement and it is what keeps an id, a duration and every reference
      // with the activity (spec, story 62).
      if (landing === null) return true
      const next = moveActivity(current, id, landing)
      const moved = next.activities.find((a) => a.id === id)
      if (moved === undefined) return true
      // picking something up and putting it back is not an edit: at the
      // grid's edge, or at the board's, the key is taken and nothing is
      // pushed onto the undo stack (spec, story 16)
      if (samePlace(activity, moved)) return true
      commit(next, { ids: [id], cursor: cursorAfter(layoutBoard(next, { mode: currentMode }), moved) })
      return true
    },

    undo() {
      // show mode is inert for the keyboard too (spec, story 50): what it
      // promises is that nothing can be changed while reading, and undo
      // changes the planning like any other edit
      if (currentMode !== 'edit') return false
      const back = past.pop()
      if (back === undefined) return false
      future.push({ doc: current, selection })
      current = back.doc
      selection = back.selection
      announce()
      return true
    },

    redo() {
      if (currentMode !== 'edit') return false
      const forward = future.pop()
      if (forward === undefined) return false
      past.push({ doc: current, selection })
      current = forward.doc
      selection = forward.selection
      announce()
      return true
    },
  }

  /**
   * What one `D`+arrow asks for: a new start, or a new column — or, for a
   * common activity, a new Day, because a band covers every Track of its Day
   * and sideways therefore means the next Day rather than the next column
   * (notes 72). Null when there is nowhere that way.
   */
  function wanted(
    layout: BoardLayout,
    activity: Activity,
    direction: WalkDirection,
  ): { startMinutes?: number; column?: number; dayId?: string } | null {
    const step = direction === 'right' || direction === 'down' ? 1 : -1
    if (direction === 'up' || direction === 'down') {
      return { startMinutes: stepFrom(current, minutesOf(activity.start), step) }
    }
    if (activity.trackId === undefined) {
      // the next Day that shows a column: one showing none would take the
      // band somewhere nothing is drawn at all
      const at = layout.days.findIndex((d) => d.dayId === activity.dayId)
      if (at < 0) return null
      for (let i = at + step; i >= 0 && i < layout.days.length; i += step) {
        if (layout.days[i].columnCount > 0) return { dayId: layout.days[i].dayId }
      }
      return null
    }
    const box = layout.boxes.find((b) => b.activityId === activity.id)
    // drawn nowhere (its Track hidden on its Day): it could not have been
    // selected, and there is no column to step from
    return box === undefined ? null : { column: box.column + step }
  }
}

/** True when two versions of one activity sit in the same place — the test
 *  for "this move moved nothing". */
const samePlace = (a: Activity, b: Activity): boolean =>
  a.dayId === b.dayId && a.trackId === b.trackId && a.start === b.start && a.end === b.end
