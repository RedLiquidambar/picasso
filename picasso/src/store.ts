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
import { beginGesture, gestureAt } from './drag.ts'
import type { Gesture, GesturePreview, GestureSubject, Modifiers } from './drag.ts'
import { landActivity, landBetween, stepFrom } from './board/landing.ts'
import type { Landing } from './board/landing.ts'
import { layoutBoard } from './board/layout.ts'
import type { BoardLayout, BoardMetrics, BoardMode, BoardPoint } from './board/layout.ts'
import { walkBoard } from './board/navigate.ts'
import type { BoardCursor, WalkDirection } from './board/navigate.ts'
import { addActivity, moveActivity } from './model.ts'
import type { Activity, PlanningDoc } from './model.ts'

export type { BoardCursor, WalkDirection } from './board/navigate.ts'
export type { GestureKind, GesturePreview, GestureSubject, Modifiers } from './drag.ts'
// the gesture's own vocabulary, re-exported so that a caller of this store
// imports from one place: what it is handed is what it hands back
export type { BoardMetrics, BoardPoint } from './board/layout.ts'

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
  /** Where a range would start growing from: the last activity chosen by a
   *  plain click or a walk. Null when nothing is selected. */
  readonly anchorId: string | null
  /** The activity last chosen — what a bare arrow collapses the selection
   *  to, and what the cursor follows. `ids` stays the truth about what is
   *  selected, because a set assembled one click at a time is not a range
   *  (notes 106-108). */
  readonly headId: string | null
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
  /** `N`: a one-hour activity right after the selected one, on its Track —
   *  which is how a Track is filled from morning to evening without the
   *  mouse (notes 49). With several selected it follows the LAST-ENDING of
   *  them, so the key means one thing however much is selected (notes 104);
   *  with nothing selected it does nothing at all, because guessing a Day,
   *  a Track and an hour from an empty selection would put activities where
   *  nobody asked. It arrives bare and selected, cursor on its column, so
   *  that `N` twice in a row chains down the Track (notes 90, 105). True
   *  when something was created. */
  createAfterSelection(): boolean
  /** Step back through this session's edits, and forward again. True when
   *  there was something to do. */
  undo(): boolean
  redo(): boolean

  /** What the adapter should be showing — a union on the gesture's own kind,
   *  so that a move's clone and a lasso's rectangle are not one set of
   *  fields read two ways (notes 85). A move carries a landing per activity
   *  in hand; the adapter paints a clone at `freeOffset` and an outline at
   *  each landing's, and nothing else.
   *
   *  Null when no gesture is in flight — and also between the grab and the
   *  first point, because a gesture that has not been told where the pointer
   *  is has nothing yet to describe. */
  readonly preview: GesturePreview | null
  /** Take hold of whatever the gesture is about — several activities for a
   *  move, one for an edge, a place on the grid for a create, nothing for a
   *  lasso (notes 85). `metrics` is read off the board ONCE, here, and `at`
   *  is a point in the board's content space. False when there is nothing to
   *  take hold of, and for a kind the gesture machine does not answer for
   *  yet. */
  beginGesture(subject: GestureSubject, metrics: BoardMetrics, at: BoardPoint): boolean
  /** The pointer has moved — or the board has scrolled under a still hand,
   *  which is the same call with the same point. Never announces: nothing
   *  may repaint between the grab and the drop, because the element being
   *  dragged holds the pointer capture and replacing it kills the gesture
   *  (notes 68). */
  pointerAt(at: BoardPoint, mods: Modifiers): void
  /** Let go: one undo entry, or none at all when the drop changed nothing
   *  (and none when the hand never crossed the threshold, which was a
   *  click). */
  commitGesture(): void
  /** Escape, a lost window, a pointer the system took back. Nothing was
   *  ever written, so there is nothing to put back. */
  cancelGesture(): void
}

const NOTHING: Selection = { ids: [], cursor: null, anchorId: null, headId: null }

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

/** How long an activity created from the keyboard is. An hour is the unit a
 *  camp's programme is written in, and the drag is there for anything else:
 *  `N` is for filling a Track quickly, not for being precise. */
const NEW_ACTIVITY_MINUTES = 60

/** A save point that can no longer be returned to: its branch was undone
 *  away, or it fell off the end of the capped stack. No stack length ever
 *  equals it, so the document stays honestly dirty. */
const NEVER = -1

/** An id kept only when it is one of `ids`. A head and an anchor both name
 *  something SELECTED: a head outside the selection would send the next
 *  arrow walking from an activity carrying no ring, and the ring would jump
 *  to that activity's neighbour instead of stepping from what is selected. */
const within = (id: string | null, ids: readonly string[]): string | null =>
  id !== null && ids.includes(id) ? id : null

/** True when two selections say the same thing, so that a click changing
 *  nothing doesn't repaint the board. */
function same(a: Selection, b: Selection): boolean {
  if (a.ids.length !== b.ids.length || a.ids.some((id, i) => id !== b.ids[i])) return false
  if (a.anchorId !== b.anchorId || a.headId !== b.headId) return false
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
  /** The gesture in flight, and what it would do. Store state rather than
   *  adapter state (spec, story 54), which is what leaves the DOM adapter
   *  with nothing in it worth testing. */
  let gesture: Gesture | null = null
  let preview: GesturePreview | null = null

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
    get preview() { return preview },

    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },

    setMode(next) {
      if (gesture !== null || next === currentMode) return
      currentMode = next
      // the cursor stays: it is where this reader's keyboard was, and
      // nothing about it is visible. What goes is the ring.
      if (next === 'show') selection = { ids: [], cursor: selection.cursor, anchorId: null, headId: null }
      announce()
    },

    markSaved(next) {
      current = next
      const alive = new Set(next.activities.map((a) => a.id))
      const kept = (id: string | null): string | null => (id !== null && alive.has(id) ? id : null)
      selection = {
        ids: selection.ids.filter((id) => alive.has(id)),
        cursor: selection.cursor,
        anchorId: kept(selection.anchorId),
        headId: kept(selection.headId),
      }
      // this is now what is on disk, so this is where clean is
      savedAt = past.length
      announce()
    },

    clickBoard(hit) {
      // A gesture in flight owns the board: a selection change would be
      // honoured by a repaint, and the repaint would replace the element
      // holding the pointer capture (notes 68).
      if (currentMode !== 'edit' || gesture !== null) return
      const column = hit.column === null ? undefined : board().columns[hit.column]
      // an id the document doesn't know is not a selection: a stale box, a
      // hand-edited file. The cursor still moves — the reader did click
      // somewhere.
      const known = hit.activityId !== null && current.activities.some((a) => a.id === hit.activityId)
      const picked = known && hit.activityId !== null ? hit.activityId : null
      select({
        ids: picked === null ? [] : [picked],
        cursor: column === undefined
          ? selection.cursor
          : { dayId: column.dayId, trackId: column.trackId },
        // a click is both at once: what a bare arrow would collapse back to,
        // and where a range would start growing from (notes 106-108)
        anchorId: picked,
        headId: picked,
      })
    },

    walk(direction) {
      if (currentMode !== 'edit' || gesture !== null) return false
      // from the HEAD — the activity last chosen, which while only one is
      // ever selected is that one (notes 106)
      const id = selection.headId ?? selection.ids[0]
      const cursor = selection.cursor
      // nothing selected: the arrows belong to the board's scrollbar, as
      // they do in show mode. Guessing a starting point would select an
      // activity nobody asked about.
      if (id === undefined || cursor === null) return false
      const step = walkBoard(board(), { activityId: id, cursor }, direction)
      // the key was ours either way: nothing that way means the selection
      // stays, not that the board scrolls instead (notes 43)
      if (step !== null) {
        // the walk takes the head and the anchor with it: the arrow has
        // chosen this activity, so it is where a range would start next
        select({
          ids: [step.activityId],
          cursor: step.cursor,
          anchorId: step.activityId,
          headId: step.activityId,
        })
      }
      return true
    },

    moveSelection(direction) {
      if (currentMode !== 'edit' || gesture !== null) return false
      const id = selection.headId ?? selection.ids[0]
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
      // a move changes where an activity IS, never what is selected: the
      // head and the anchor stay on it
      commit(next, {
        ids: [id],
        cursor: cursorAfter(layoutBoard(next, { mode: currentMode }), moved),
        anchorId: selection.anchorId ?? id,
        headId: id,
      })
      return true
    },

    createAfterSelection() {
      if (currentMode !== 'edit' || gesture !== null) return false
      const after = lastEnding(selection.ids)
      // nothing selected is not a place: a Day, a Track and an hour guessed
      // from an empty selection would put an activity where nobody asked
      // (notes 49)
      if (after === undefined) return false
      const from = minutesOf(after.end)
      // the same two-point landing the drag uses, with its points an hour
      // apart — which is what keeps the pointer and the key from ever
      // disagreeing about where the grid ends (notes 91)
      const span = landBetween(current, from, from + NEW_ACTIVITY_MINUTES)
      // at the grid's last line there is no "after" left to put anything in:
      // the wall has nothing left to shorten, and a span that does not reach
      // past the activity it follows would be stacked ON it rather than
      // after it (notes 19, 23)
      if (minutesOf(span.end) <= from) return false
      // its Track, whatever that is: a band's successor is a band, because
      // `N` places an activity after another one and a common activity's
      // "after" is still the whole Day
      createAt({ dayId: after.dayId, trackId: after.trackId ?? null, ...span })
      return true
    },

    undo() {
      // show mode is inert for the keyboard too (spec, story 50): what it
      // promises is that nothing can be changed while reading, and undo
      // changes the planning like any other edit
      if (currentMode !== 'edit' || gesture !== null) return false
      const back = past.pop()
      if (back === undefined) return false
      future.push({ doc: current, selection })
      current = back.doc
      selection = back.selection
      announce()
      return true
    },

    redo() {
      if (currentMode !== 'edit' || gesture !== null) return false
      const forward = future.pop()
      if (forward === undefined) return false
      past.push({ doc: current, selection })
      current = forward.doc
      selection = forward.selection
      announce()
      return true
    },

    beginGesture(subject, metrics, at) {
      if (currentMode !== 'edit' || gesture !== null) return false
      const started = beginGesture(current, board(), subject, metrics, at)
      if (started === null) return false
      gesture = started
      preview = null
      return true
    },

    pointerAt(at, mods) {
      if (gesture === null) return
      const step = gestureAt(current, board(), gesture, at, mods)
      gesture = step.gesture
      preview = step.preview
      // deliberately silent — see `pointerAt` on the interface above
    },

    commitGesture() {
      const held = gesture
      const shown = preview
      gesture = null
      preview = null
      if (held === null) return
      // under the threshold it was a click, and a click was already handled
      // when the box was taken hold of
      if (!held.moved || shown === null) return
      // a drag pulled out of empty grid: one new activity, where the
      // gesture says, and nothing else to put back
      if (shown.kind === 'create') { createAt(shown.landing); return }
      // The other kinds arrive with their own tickets. Nothing reaches here
      // for one of them today, because the machine refuses them at the grab
      // rather than letting a gesture half-start.
      if (shown.kind !== 'move') return
      let next = current
      let changed = false
      for (const { activityId, landing } of shown.landings) {
        const activity = next.activities.find((a) => a.id === activityId)
        if (activity === undefined) continue
        // picking an activity up and putting it back down is not an edit
        // (spec, story 16)
        if (samePlace(activity, landing)) continue
        // Through the model's own mutation, always: it validates the
        // resulting placement, and it is what keeps the id, the duration and
        // every reference with the activity (spec, story 62).
        next = moveActivity(next, activityId, landing)
        changed = true
      }
      // a drop that put everything back where it already was is no edit at
      // all, however many activities were in hand
      if (!changed) return
      const ids = shown.landings.map((landed) => landed.activityId)
      // A gesture can begin on something the selection does not contain —
      // the store's API allows it, and ticket 08's "a press outside the
      // selection collapses to what was pressed" is exactly that. So the
      // head is taken from what MOVED, never from what happened to be
      // selected before the grab.
      const headId = within(selection.headId, ids) ?? ids[0] ?? null
      const head = headId === null ? undefined : next.activities.find((a) => a.id === headId)
      // one gesture, one undo entry — however many points it took and
      // however many activities it carried (notes 6)
      commit(next, {
        ids,
        cursor: head === undefined
          ? selection.cursor
          : cursorAfter(layoutBoard(next, { mode: currentMode }), head),
        anchorId: within(selection.anchorId, ids) ?? headId,
        headId,
      })
    },

    cancelGesture() {
      if (gesture === null) return
      gesture = null
      preview = null
      // nothing to put back and nothing to announce: a gesture writes only
      // when it is let go of
    },
  }

  /**
   * One new activity at `landing`, selected, with the cursor on its column —
   * as one undo entry, from both the drag and `N`.
   *
   * It arrives BARE: no name, no Category, no Responsible, no Team (notes
   * 105). Inheriting the followed activity's Category is tempting and is the
   * one that would bite — `N` after a meal would produce a meal-coloured box,
   * and until the inline editor exists a box's colour is the only thing it
   * says, so it must not say something false.
   *
   * The empty name is stored as an EMPTY LABEL, and the painter draws nothing
   * for it: a translated placeholder would put "Activité" in a French
   * reader's file and "New activity" in an English one, and the interface's
   * language never enters the document format (`PLATFORM.md` §3, notes 89).
   *
   * Through the model's own mutation, like every other edit here: it mints
   * the id, and it validates the placement rather than trusting a gesture
   * (spec, story 62).
   */
  function createAt(landing: Landing): void {
    const next = addActivity(current, {
      dayId: landing.dayId,
      // a common activity has NO trackId key, which is how the model spells it
      ...(landing.trackId === null ? {} : { trackId: landing.trackId }),
      start: landing.start,
      end: landing.end,
      label: '',
    })
    // the one the model just appended — it minted the id, and asking for
    // "the activity that was not there before" is what keeps an
    // id-injection seam out of the model (notes 86)
    const added = next.activities[next.activities.length - 1]
    // selected, cursor on its column: what lets `N` twice in a row chain
    // down a Track, and what makes Delete the immediate undo of a mistaken
    // create (notes 90)
    commit(next, {
      ids: [added.id],
      cursor: cursorAfter(layoutBoard(next, { mode: currentMode }), added),
      anchorId: added.id,
      headId: added.id,
    })
  }

  /** The last-ENDING of the selected activities, which is the one `N`
   *  follows: with one selected it is that one, and with several the key
   *  still means one thing (notes 104). Ties go to the one the document
   *  lists first — arbitrary, but the same answer every time. */
  function lastEnding(ids: readonly string[]): Activity | undefined {
    let latest: Activity | undefined
    for (const activity of current.activities) {
      if (!ids.includes(activity.id)) continue
      if (latest === undefined || minutesOf(activity.end) > minutesOf(latest.end)) latest = activity
    }
    return latest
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

/** True when an activity is already where a placement would put it — the
 *  test for "this move moved nothing". A common activity has NO `trackId`
 *  key where a placement spells the same thing `null`, so the two are read
 *  through one shape rather than compared as they are written. */
const samePlace = (a: Activity, b: Activity | Landing): boolean =>
  a.dayId === b.dayId
  && (a.trackId ?? null) === (b.trackId ?? null)
  && a.start === b.start && a.end === b.end
