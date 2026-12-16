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
// opened. And "unsaved work" is the planning's CONTENT compared with what the
// file holds, never a flag and never a stack position (others' changes arrive
// off the stack): undo your way back to what you saved and the document is
// honestly clean again. It could not be object identity either, since
// `savePlanning` stamps `modified` and the saved document is therefore never
// the one on screen.

import { minutesOf, timeOf } from './board/clock.ts'
import { beginGesture, gestureAt } from './drag.ts'
import type { Gesture, GesturePreview, GestureSubject, Modifiers } from './drag.ts'
import { landBetween, landEdge, landGroup, landOnTrack, landWholeDay, snapToStep, stepFrom } from './board/landing.ts'
import type { Landing } from './board/landing.ts'
import { hitBoard, nearestBox } from './board/hit.ts'
import type { BoardSpot } from './board/hit.ts'
import { layoutBoard } from './board/layout.ts'
import type { BoardLayout, BoardMetrics, BoardMode, BoardPoint } from './board/layout.ts'
import { columnPath, walkBoard } from './board/navigate.ts'
import type { BoardCursor, WalkDirection, WalkStep } from './board/navigate.ts'
import { openCellSession, pressCell, writeCell } from './cell.ts'
import type { CellPress, CellSession } from './cell.ts'
import type { CellTarget } from './board/header.ts'
import { TEXT_ALIAS, labelToWrite, newResponsible, openSession, press } from './editor.ts'
import { grownEnd, openNote, pressNote } from './note.ts'
import type { NotePress, NoteSession } from './note.ts'
import type { Item } from './editor.ts'
import type { EditorPress, EditorSession } from './editor.ts'
import { emOfPoints } from './board/units.ts'
import { insertDay, insertDayAtStart, removeDay, removeDayAtStart, hideTrack, showTrack, visibleTracks, addTrack, moveTrack, removeTrack, renameTrack, setDateFormat, setResponsibleCounts } from './model.ts'
import type { Alignment, DateFormat } from './model.ts'
import { addAnnexe, hoursProblem, placeBloc, placeOnAnnexe, placeOnPaper, removeAnnexe, removeFromPaper, setBackground, setPaperKeepingAnnexe, setPrint, setBlockView, setGridHours, setNotes, setPanelSize, setStartDate } from './model.ts'
import type { BlockPlace, HoursProblem, PrintOn, ViewBlock } from './model.ts'
import { addHeaderField, headerFieldValueCount, moveHeaderField, removeHeaderField, renameHeaderField, setHeaderFieldType } from './model.ts'
import type { FieldScope, FieldType } from './model.ts'
import { sameContent } from './model/same-content.ts'
import { describeStep } from './steps.ts'
import type { StepLabel } from './steps.ts'
import type { Numbering } from './model.ts'
import { addResponsibleMember, mergeResponsible, moveResponsible, removeResponsible, renameResponsible, responsibleNameTaken, responsibleUsage, setResponsibleMembers, sortResponsibles } from './model.ts'
import { PREFIX_MAX } from './model.ts'
import { addCategory, categoryLibraryCount, categoryNameTaken, categoryUsage, moveCategory, nextCategoryColor, removeCategory, sortCategories, updateCategory } from './model.ts'
import { mergeTeam, moveTeam, removeTeam, renameTeam, sortTeams, teamNameTaken, teamUsage } from './model.ts'
import { isAnnotation, placedItem } from './model.ts'
import type { Shadow } from './sync/rebase.ts'
import type { Placed } from './model.ts'
import { cellSurvives, cursorReattached, gestureSurvives, withRemoved } from './remote.ts'
import { footprintOf } from './board/hit.ts'
import { countLeft, leftAlone, rebaseSnapshot, remoteDiff } from './sync/rebase.ts'
import { addActivity, addAnnotation, addResponsible, addTeam, copyActivity, moveActivity, removeActivity, resizeActivity, setActivityCategory, setActivityLabel, setActivityResponsible, activitiesToAnnotations, annotationsToActivities, setActivityTeam, setAnnotation, removeAnnotations, setAxisWidth, setRowHeight, setSlotMinutes, setTrackWidth, toggleActivityResponsible, toggleActivityTeam } from './model.ts'
import type { Activity, PlanningDoc } from './model.ts'

export type { BoardCursor, WalkDirection } from './board/navigate.ts'
export type { GestureKind, GesturePreview, GestureSubject, Modifiers } from './drag.ts'
// the gesture's own vocabulary, re-exported so that a caller of this store
// imports from one place: what it is handed is what it hands back
export type { BoardMetrics, BoardPoint } from './board/layout.ts'

/**
 * What the reader has picked out, and where their keyboard is.
 *
 * `ids` was a LIST from day one, before anything in the interface put more
 * than one activity in it: multi-selection was then a change to the
 * interface and not to this store (notes 10) — which is what Ctrl-click,
 * Shift-click and Shift+arrow turned out to be. `cursor` is the column the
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
  /** Ctrl or ⌘ was held: add this activity to the selection, or take it back
   *  out if it was already in it (notes 12). ⌘ as well as Ctrl because the
   *  reflex belongs to the platform, not to the app.
   *
   *  Optional, both of these: a caller with no modifiers to report — a test,
   *  a path that is not a pointer at all — spells a plain click by saying
   *  nothing. */
  add?: boolean
  /** Shift was held: take everything between the anchor and this activity
   *  (notes 13). Read only when `add` is not also set, because a key that
   *  says two things at once says neither. */
  range?: boolean
  /** The press is the start of a DRAG of the block it is in: pressing a
   *  member of a larger selection, with no modifier, leaves the selection
   *  whole instead of collapsing it to the one pressed (notes 94). Only the
   *  cursor moves. A press that then never travels is a plain click after
   *  all, and `commitGesture` collapses it then. */
  keep?: boolean
}

/** The editor's state, and the whole of what the shell may do to it. */
export interface EditorStore {
  /** The planning as it now is. A new object after every change. */
  readonly doc: PlanningDoc
  readonly mode: BoardMode
  readonly selection: Selection
  /** Work the file does not hold: the planning's CONTENT compared with what
   *  the file holds (`modified` and a legacy `collab` aside), so that undoing
   *  back to it is clean again and a colleague's change is unsaved. */
  readonly dirty: boolean
  /** Whether there is anything left to undo, and to redo: what a bar or a
   *  menu would grey out. */
  readonly canUndo: boolean
  readonly canRedo: boolean
  /** What the next undo, and the next redo, would do — null when there is
   *  none. For a button's tooltip (notes 291). */
  readonly undoLabel: StepLabel | null
  readonly redoLabel: StepLabel | null
  /** Rename the planning, as one undo entry. False in show mode, mid-gesture,
   *  with a card or cell open, for a title empty once trimmed, and when it
   *  is already so. */
  setTitle(title: string): boolean
  /** The camp's start date, or none with null — which returns the board to
   *  « Day N » — as one undo entry. None when already so; false in show mode,
   *  mid-gesture, with a card or cell open, or for a date that is not one. */
  setStartDate(date: string | null): boolean
  /** The camp's hours. Null when written (or already so); otherwise the
   *  problem, and the document untouched — the shell says it (notes 314). */
  setHours(start: string, end: string): HoursProblem | { kind: 'locked' } | null
  /** Show or hide one bloc on screen, as one undo entry; its place is kept, so
   *  showing it again puts it back. None when already so. False in show mode,
   *  mid-gesture and with a card or cell open. */
  setBlockShown(block: ViewBlock, show: boolean): boolean
  /** Move a bloc into a panel at a position among the shown blocs it holds,
   *  as one undo entry (notes 306). */
  moveBloc(block: ViewBlock, place: BlockPlace, index: number): boolean
  /** A panel's size, in `ch` (left, right) or `em` (top, bottom), as one undo
   *  entry; null gives it back to the stylesheet. */
  setPanelSize(place: BlockPlace, size: number | null): boolean
  /** The planning's background colour (`#rrggbb`, null = white), one undo entry. */
  setBackground(color: string | null): boolean
  /** Where a bloc prints (« retirer du papier » is `none`), as one undo entry. */
  setBlockPrint(block: ViewBlock, printOn: PrintOn): boolean
  /** Put a bloc on paper in a panel — from the tray or from another panel — as
   *  one undo entry; one that did not print starts on the first sheet only. */
  placeBlocOnPaper(block: ViewBlock, place: BlockPlace): boolean
  /** The paper — size, orientation, margins — as one undo entry; null gives it
   *  all back to the default. In Lecture nothing changes (print notes 357). */
  setPaper(change: Parameters<typeof setPaperKeepingAnnexe>[1]): boolean
  /** Add the one annexe sheet, as one undo entry. Only one: a second changes nothing. */
  addAnnexe(): boolean
  /** Take the annexe sheet away, and its blocs off the paper, as one undo entry. */
  removeAnnexe(): boolean
  /** Put a bloc on the annexe where it was let go, in millimetres from the margin
   *  (snapped to 5); let go off the sheet it is removed from the paper. One entry. */
  placeBlocOnAnnexe(block: ViewBlock, x: number, y: number): boolean
  /** The print settings — repeats, fits, scale — as one undo entry. */
  setPrint(change: Parameters<typeof setPrint>[1]): boolean
  /** The planning's note, as one undo entry. None when unchanged. */
  setNotes(text: string): boolean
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
   *  the undo stack, because nothing about the planning changed.
   *
   *  `sent` is the document the write was started FROM — `store.doc` as it
   *  was when the save began. The write is asynchronous, and the hand does
   *  not stop while it runs: when the planning has moved on since, what the
   *  file holds is `sent` and not the present, and the present is kept as it
   *  is (the new edit is not on disk, nor lost); it is unsaved unless it still
   *  says the same as `sent`, whatever the stack or the other people did.
   *  `sentRevision` is `revision` as it was when the write began: equal to
   *  the present one, nothing moved and the planning is taken to be what was
   *  written. Left out, the content comparison alone decides. */
  markSaved(doc: PlanningDoc, sent?: PlanningDoc, sentRevision?: number): void
  /** A counter that only grows: it advances on every local mutation (an edit,
   *  an undo, a redo, a restore, a save taking a new document) and on every
   *  remote application. Two reads that return the same number saw the same
   *  document — which is what a write in flight needs in order to know whether
   *  what it sent is still what is on screen, where identity on the undo
   *  stack stops being a way to know once other people edit too. */
  readonly revision: number
  /** Put `next` — the planning after a batch of someone else's changes, already
   *  valid — in place as the current state. NOT an undo entry: the stacks are
   *  untouched and no existing snapshot changes, because the document that
   *  arrives is a new object built from a copy (sync notes, ticket 01). Ids
   *  `next` no longer has stop being selected. Allowed in every mode and
   *  mid-gesture: a remote change waits for no one. */
  applyRemote(next: PlanningDoc): void
  /** After an undo or a redo: how many properties it LEFT as someone else set
   *  them, because they changed after my step (sync, ticket 04; rebase.ts). 0
   *  alone, and 0 when nothing was left. The shell reads it right after the
   *  call and says so (`undoLeftMessage`). */
  readonly lastStepLeft: number
  /** Take `doc` — a recovered state or an older version — as the planning,
   *  as ONE undoable step on top of what is there, so that a restore made by
   *  mistake is a Ctrl+Z and not a loss. Unlike an edit it is allowed in show
   *  mode: the shell restores first and switches to edit mode after. Leaves
   *  the planning dirty: it is not on disk until saved. */
  restoreDoc(doc: PlanningDoc): void
  /** A click on the board: select what was under it (nothing = deselect),
   *  and put the keyboard in the column it landed in. Inert in show mode.
   *
   *  With `add`, the activity joins the selection or leaves it; with
   *  `range`, everything between the anchor and it is taken — down one Track
   *  column, common activities excluded, because a range is meant to be a
   *  coherent block (notes 12, 13). A range that cannot be read that way —
   *  another column, a band, no anchor yet — is a plain click, and the plain
   *  click sets the anchor: silence would read as broken, and inventing an
   *  anchor the leader never set is worse (notes 14). */
  clickBoard(hit: BoardHit): void
  /** One arrow. A bare one collapses the selection to the head and walks
   *  from there; with `extend` — Shift held — ↑ and ↓ instead move the head
   *  along the column and the selection is the anchor's run to it, so
   *  shrinking a range deselects (notes 106, 107). ←/→ ignore `extend`: a
   *  range is vertical and within one column (notes 109).
   *
   *  True when the editor took the key — which is the shell's cue to keep
   *  the board from scrolling instead. */
  walk(direction: WalkDirection, extend?: boolean): boolean
  /** `D` held with an arrow: move what is selected one step of the
   *  planning's own grid, or one column — into the neighbouring Day where
   *  that is the next column. A selection of several moves as a block, which
   *  stops as a whole when any member reaches the grid's end or the board's
   *  edge (notes 24). One press is one undo entry, and a move that lands
   *  where everything already was is no entry at all. True when the editor
   *  took the key, clamped at the board's edge included. */
  moveSelection(direction: WalkDirection): boolean
  /** `C` held with an arrow: copy what is selected one step away, as
   *  `moveSelection` would have moved it, and select the copies. Further
   *  arrows of the same run move THAT copy and sow nothing: one copy per
   *  held `C`, however many arrows (notes 48). The run ends with `endCopy`,
   *  and also when the selection stops being the copy. Each arrow is its own
   *  undo entry; clamped at the grid's edge it is no entry at all. True when
   *  the editor took the key. */
  copyStep(direction: WalkDirection): boolean
  /** `C` was let go (or the window lost focus): the next `copyStep`
   *  copies again. */
  endCopy(): void
  /** `Delete` or `Backspace`: what is selected leaves the planning, however
   *  many activities that is, as ONE undo entry (notes 6). Nothing is asked
   *  first — undo is the safety net (notes 52).
   *
   *  Afterwards the selection is the previous activity in the cursor's
   *  column, the next one when there is no previous, and nothing at all when
   *  the column has nothing left; the cursor stays where it was in every one
   *  of those cases, so an arrow still has somewhere to walk from (notes 99).
   *  True when the editor took the key — false in show mode, mid-gesture,
   *  and with nothing selected the document knows about. */
  deleteSelection(): boolean
  /** `E` held with an arrow: move one EDGE of the selected activity one step
   *  of the planning's own grid — the end for a bare ↑/↓, the start with
   *  Shift (notes 46). The other edge does not move, the moving one stops one
   *  slot short of it, and the grid's hours clamp it as they clamp
   *  everything else. Inert while several activities are selected: a key may
   *  not pick one of them arbitrarily, nor drop a selection somebody
   *  assembled (notes 11, 104). True when the editor took the key, clamped at
   *  the grid's hours included. */
  resizeSelection(edge: 'start' | 'end', direction: 'up' | 'down'): boolean
  /** `E` held with → or ←: promote the selected activity to the whole Day,
   *  or demote it back onto a single Track (notes 47). Demoting lands on the
   *  column cursor's Track — the one the keyboard is in, set by the click
   *  that selected the activity — and on the Day's first visible Track when
   *  the Day does not show that one (notes 97). A flip that changes nothing
   *  (promoting a common activity, demoting one on a Track) is no undo entry.
   *  Inert while several activities are selected, like every `E` (notes 11,
   *  104). True when the editor took the key. */
  spanSelection(direction: 'left' | 'right'): boolean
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
  /** `Ctrl+C`: take what is selected into the clipboard, as a document
   *  fragment (notes 61, 167). Not an edit — no undo entry, nothing
   *  repainted. True when something was taken. */
  copySelection(): boolean
  /** `Ctrl+X`: copy, then delete — at once, as one undo entry, with the
   *  cursor surviving as `deleteSelection` leaves it (notes 62). */
  cutSelection(): boolean
  /** `Ctrl+V`: put the clipboard after the selected activity, on its Track,
   *  at its end — the earliest-and-leftmost member there and the others at
   *  their relative offsets, across Tracks and Days, the whole block clamped
   *  at the board's edges and never creating a Day (notes 167). The paste is
   *  selected and opens nothing, so a second one walks down the Track. One
   *  undo entry. False, and no edit, with an empty clipboard or nothing
   *  selected: a place guessed from nothing would put activities where
   *  nobody asked (notes 63). */
  pasteClipboard(): boolean
  /** A new activity at the point clicked: the hour from `spot`'s minute, on
   *  its column — the pointer's rule, where `createAfterSelection` is the
   *  keyboard's (notes 58, 194). Selected, and the card opens on it. False
   *  in show mode, mid-gesture and with a card open. */
  createHere(spot: BoardSpot): boolean
  /** Paste at the point clicked: the clipboard's earliest-and-leftmost member
   *  at `spot`'s minute and column, the others at their offsets. Unlike
   *  `pasteClipboard` it needs no selection — the pointer is the place. */
  pasteAt(spot: BoardSpot): boolean
  /** Whether the clipboard holds anything — what greys a menu's Paste. */
  readonly canPaste: boolean
  /** Set one reference field of everything selected, or clear it with null,
   *  as ONE undo entry — and none when it is already so. False in show mode,
   *  with nothing selected, or for a value the planning does not hold. */
  setReference(field: 'category' | 'responsible' | 'team', id: string | null): boolean
  /** Add (`on`) or take off one Responsible or Team on everything selected,
   *  whatever else each holds. As one undo entry — or, inside a menu session,
   *  as a step of its one. Nothing when already so. False in show mode, with
   *  nothing selected, or for an entry the planning does not hold. */
  toggleReference(field: 'responsible' | 'team', id: string, on: boolean): boolean
  /** Set one number of the board's shape — the rows' span in minutes, their
   *  height in points, a Track's width in characters — as ONE undo entry, and
   *  none when it is already so. No activity's time is touched. False in show
   *  mode, mid-gesture, with a card open, or for a value out of range. */
  setShape(setting: 'slot' | 'rowHeight' | 'trackWidth' | 'axisWidth', value: number, trackId?: string): boolean
  /** Declare a row of the band, at the scope the menu item named — a Day's or
   *  a Track's — as ONE undo entry. Returns the new field's id, or null: in
   *  show mode, mid-gesture or with a card or cell open, or for a title that
   *  is empty once trimmed (notes 260). */
  addField(scope: FieldScope, title: string, type: FieldType): string | null
  /** Rename a header field, as one undo entry. None when already so; false
   *  for an empty name, an unknown field, show mode and the like. */
  renameField(fieldId: string, name: string): boolean
  /** Change what a row holds. The values go, with the retype, as one entry;
   *  none at all when the type is already so (notes 252). */
  retypeField(fieldId: string, type: FieldType): boolean
  /** Remove a row and every value under it, as one entry (notes 262). */
  removeField(fieldId: string): boolean
  /** Move a row one place up (-1) or down (1) within its own list. False,
   *  and no entry, at the list's end (notes 263). */
  moveField(fieldId: string, step: -1 | 1): boolean
  /** How many values a row holds: what a retype would drop, said before it. */
  fieldValueCount(fieldId: string): number
  /** The Tracks dialog's verbs (notes 261, 264): each writes at once, and the
   *  dialog's visit is wrapped in `beginMenu` / `endMenu` so that it is ONE
   *  undo entry. Inert in show mode, mid-gesture and with a card or cell open. */
  /** Add a Track at `position` (0 = before the first). Its id, or null for a
   *  position the camp does not have. */
  addTrack(label: string, position: number): string | null
  renameTrack(trackId: string, label: string): boolean
  /** Remove a Track with everything on it. False for the last one. */
  removeTrack(trackId: string): boolean
  /** Put a Track at `position`. False, and no entry, when it is already there. */
  moveTrack(trackId: string, position: number): boolean
  /** The Teams dialog's verbs (editors ticket 01), written at once and
   *  wrapped in `beginMenu` / `endMenu` like the Tracks'. A name already taken
   *  exactly, or an empty one, is refused: null / false, nothing written. */
  addTeam(name: string): string | null
  renameTeam(teamId: string, name: string): boolean
  removeTeam(teamId: string): boolean
  moveTeam(teamId: string, position: number): boolean
  /** Put the Teams in alphabetical order in the document itself. */
  sortTeams(): boolean
  /** Merge `loserId` into `winnerId` (see the model's `mergeTeam`). */
  mergeTeam(loserId: string, winnerId: string): boolean
  /** How many activities hold a Team, directly. */
  teamUsage(teamId: string): number
  /** The Responsables dialog's verbs (editors ticket 04), as the others':
   *  written at once, inside a `beginMenu` visit. A new entry needs a name; an
   *  exact duplicate name is refused. Its id, or null. */
  addResponsible(name: string, isTeam: boolean): string | null
  /** Correct an entry in place. A name may not be emptied, but an entry that
   *  has none may stay so while its other fields are corrected. */
  editResponsible(responsibleId: string, to: { abbrev?: string; name?: string; role?: string }): boolean
  removeResponsible(responsibleId: string): boolean
  moveResponsible(responsibleId: string, position: number): boolean
  sortResponsibles(): boolean
  /** Merge the first into the second; false across the person/team divide. */
  mergeResponsible(loserId: string, winnerId: string): boolean
  addResponsibleMember(teamId: string, memberId: string): boolean
  removeResponsibleMember(teamId: string, memberId: string): boolean
  responsibleUsage(responsibleId: string): number
  /** The Categories dialog's verbs (editors ticket 02), as the Teams': an
   *  empty or exactly-taken name is refused. A new Category takes the next
   *  unused palette colour. */
  addCategory(name: string): string | null
  renameCategory(categoryId: string, name: string): boolean
  /** Any CSS colour in `#rrggbb` form: none is refused. */
  recolorCategory(categoryId: string, color: string): boolean
  /** Set (or, with an empty string, clear) a Category's prefix, which shows
   *  with or without numbering (notes 347). */
  setCategoryPrefix(categoryId: string, prefix: string): boolean
  /** Set a Category's numbering, or null for none. An anchor Day the camp
   *  does not have is refused. */
  setCategoryNumbering(categoryId: string, numbering: Numbering | null): boolean
  /** Remove a Category; its activities lose it, its library entries go. */
  removeCategory(categoryId: string): boolean
  moveCategory(categoryId: string, position: number): boolean
  sortCategories(): boolean
  categoryUsage(categoryId: string): number
  categoryLibraryCount(categoryId: string): number
  /** Hide (`hidden`) or show a Track on one Day, as ONE undo entry, none when
   *  nothing changes. What sits on the Track stays in the document. Hiding the
   *  last Track a Day shows is refused: there is always at least one. */
  setTrackHidden(trackId: string, dayId: string, hidden: boolean): boolean
  /** A Day at the beginning (the start date moves back a day, so every Day
   *  keeps its date) or the end of the camp: ONE undo entry (notes 250, 257). */
  addDay(at: 'start' | 'end'): boolean
  /** Remove the first or the last Day, with its activities, as ONE entry; at the
   *  front the start date moves forward so the others keep their dates. False
   *  for the only Day, which a planning must keep. */
  removeDay(at: 'start' | 'end'): boolean
  /** How many activities `removeDay(at)` would destroy: the count the shell
   *  names before asking (notes 251). */
  dayActivityCount(at: 'start' | 'end'): number
  /** The format Days are headed in. None when already so. */
  setDateFormat(format: DateFormat): boolean
  /** Put the activity counts on the responsibles bloc, or take them off. */
  setResponsibleCounts(on: boolean): boolean
  /** A context menu opened and one closed: whatever changed between them is
   *  ONE undo entry, and an open that changed nothing costs none (notes 218). */
  beginMenu(): void
  endMenu(): void
  /** Close the session AND take back everything it did, leaving no entry
   *  and nothing to redo — the Tracks dialog's Cancel. */
  cancelMenu(): void
  /** The activity card's session, or null when no card is open. While one is
   *  open the board's own verbs are inert: only `editorPress`,
   *  `commitEditor` and `cancelEditor` act (notes 154). */
  readonly editor: EditorSession | null
  /** Open the card on `activityIds` (the selection, normally). False in show
   *  mode, mid-gesture, with a card already open, or when none of the ids
   *  is in the planning. Nothing is written until it closes. */
  openEditor(activityIds: readonly string[]): boolean
  /** One key of the card, already translated into an intention. True when a
   *  card was open to take it. */
  editorPress(key: EditorPress): boolean
  /** The ✕ and the click away: write what was touched, as ONE undo entry —
   *  none at all when nothing changed (notes 152, 182). */
  commitEditor(): void
  /** Escape: close the card and put everything back. */
  cancelEditor(): void
  /** The annotation's card, or null. Like the activity's, one at a time, and
   *  while it is open the board's own verbs are inert. */
  readonly note: NoteSession | null
  /** `T`: an annotation one row high, on the row holding the middle of the
   *  ONE selected activity — or one row below the one selected annotation —
   *  and its card open on it. False with nothing selected, with several
   *  items, or where the grid has no row left (notes in the spec: a place
   *  guessed from nothing would put notes where nobody asked). */
  createNoteAfterSelection(): boolean
  /** « Text → annotation »: the selected activities become annotations, as
   *  one undo entry. False when none of the selection is an activity. */
  turnIntoAnnotation(): boolean
  /** The other way: the selected annotations become activities. */
  turnIntoActivity(): boolean
  /** Set the alignment of every selected annotation, as one undo entry. */
  alignSelection(align: Alignment): boolean
  /** The menu's « new annotation here »: one row, on the slot pointed at. */
  createNoteHere(spot: BoardSpot): boolean
  /** One key of the annotation's card. True when a card was open to take it. */
  notePress(key: NotePress): boolean
  /** Write the card: one undo entry (a create folded in), none when nothing
   *  changed — and an empty text takes the annotation away. `neededMinutes`
   *  is the height the text took on screen, which only the shell can measure:
   *  the annotation grows to hold it, rounded up to a row, and never shrinks. */
  commitNote(neededMinutes?: number): void
  /** Escape: close the card and put everything back. */
  cancelNote(): void
  /** The header cell being edited in place, or null. Like the card, one at a
   *  time, and while it is open the board's own verbs are inert. */
  readonly cell: CellSession | null
  /** Open the header cell `target`: a Day or Track field's value, or a
   *  Track's name. False in show mode, mid-gesture, with a card or another
   *  cell open, or when the planning holds no such cell. Nothing is written
   *  until it closes (notes 247, 265). */
  openCell(target: CellTarget): boolean
  /** One key of the cell. Tab writes the cell — ONE undo entry, none when it
   *  changed nothing — and opens the same field on the next or previous Day,
   *  or closes at the row's end. True when a cell was open to take it. */
  cellPress(key: CellPress): boolean
  /** A click away: write what was typed, as one undo entry. */
  commitCell(): void
  /** Escape on a closed list: close and put everything back. */
  cancelCell(): void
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
  /** A gesture is in flight — which a remote deletion of its subject can end
   *  without the hand letting go: the adapter drops its clone and its pointer
   *  capture when this turns false (sync, ticket 02). */
  readonly gesturing: boolean
  /** The hands are in the middle of something — a gesture, an open card, a
   *  note or a cell being typed, a menu visit in progress — in EVERY mode (unlike `canEdit`, which is
   *  also false in Lecture). A question for the leader waits until this is
   *  false (sync, ticket 07). */
  readonly busy: boolean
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
 *  document (notes 9) — until a remote batch: rebasing (`rebaseStacks`) gives
 *  every snapshot a new document, so structure is no longer shared across
 *  them and a batch costs O(stack × document). */
interface Snapshot {
  doc: PlanningDoc
  selection: Selection
  /** What restoring this snapshot would leave as other people changed it
   *  (`rebase.ts`'s `leftAlone`): only ever set by a remote batch, and
   *  counted afresh when the step is taken. */
  shadowed?: ReadonlyMap<string, Shadow>
}

/** How far back undo reaches. A cap costs one line and removes the
 *  question; a camp's afternoon of edits never approaches it. */
const UNDO_LIMIT = 100

/** How long an activity created from the keyboard is. An hour is the unit a
 *  camp's programme is written in, and the drag is there for anything else:
 *  `N` is for filling a Track quickly, not for being precise. */
const NEW_ACTIVITY_MINUTES = 60

/** A state brought back by undo or redo, under the identity of the planning on
 *  screen: its `docId` and its `collab` (the room, its keys, the capability to
 *  write) are the live ones. Undo moves CONTENT, never identity — otherwise
 *  Ctrl+Z after « stop sharing » or « rotate the keys » would turn sharing back
 *  on, or let a cut-off copy back in (Bento `type: undo moves content, never
 *  identity`, #605). The very object when nothing differs, which is always
 *  today: the bookkeeping of `markSaved` finds states by identity. */
function underLiveIdentity(state: PlanningDoc, live: PlanningDoc): PlanningDoc {
  if (state.docId === live.docId && state.collab === live.collab) return state
  const { collab: _collab, ...content } = state
  const doc: PlanningDoc = { ...content, docId: live.docId }
  if (live.collab !== undefined) doc.collab = live.collab
  return doc
}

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

const stacks = new WeakMap<EditorStore, () => { past: readonly PlanningDoc[]; future: readonly PlanningDoc[] }>()
/** The documents the undo and redo stacks hold (the redo stack's next-to-redo
 *  last). FOR TESTS ONLY — the sync suite asserts every one stays valid; the
 *  shell has no use for it, and it is not on `EditorStore`. */
export function stacksOf(store: EditorStore): { past: readonly PlanningDoc[]; future: readonly PlanningDoc[] } {
  const read = stacks.get(store)
  if (read === undefined) throw new Error('not a store made by createStore')
  return read()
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
  /** The copies the current `C` run made, while it lasts. */
  let copyRun: readonly string[] | null = null
  /** The card's session while one is open. Held as a value, replaced as a
   *  whole; the document is not touched until it commits. */
  let session: EditorSession | null = null
  let noteSession: NoteSession | null = null
  /** The header cell's session while one is open, held the same way. */
  let cell: CellSession | null = null
  const listeners = new Set<() => void>()
  /** What this session did, oldest first: the state BEFORE each edit. Empty
   *  at open, which is what makes undo stop at the moment the file was
   *  opened rather than claim a history it does not have (notes 5). */
  let past: Snapshot[] = []
  /** What was undone, newest first — discarded by the next edit. */
  let future: Snapshot[] = []
  /** The planning the file holds — what the last save sent, or what was
   *  opened. « Unsaved » is a difference of CONTENT from it (`dirty`), not a
   *  position in the undo stack: other people's changes arrive without ever
   *  being on the stack (sync, ticket 03). */
  let saved = doc
  let dirtyFor: { current: PlanningDoc; saved: PlanningDoc; dirty: boolean } | null = null
  /** See `EditorStore.revision`. */
  let revision = 0
  /** The gesture in flight, and what it would do. Store state rather than
   *  adapter state (spec, story 54), which is what leaves the DOM adapter
   *  with nothing in it worth testing. */
  let gesture: Gesture | null = null
  let preview: GesturePreview | null = null
  /** What Ctrl+C / Ctrl+X last took: a fragment of the document, held here
   *  and not on the system clipboard — the cross-file slice changes the
   *  transport, not this shape (notes 61, 168). Activities as they were, ids
   *  included; a paste mints new ones. */
  let clipboard: readonly Placed[] = []
  /** The member of a multi-selection a drag was pressed on, until it is known
   *  whether the press was a drag at all: a press that never travels is a
   *  plain click, and a plain click on a member collapses to it (notes 94). */
  let pressedInside: string | null = null

  /** The selection as it stands, minus whatever `next` no longer holds: a
   *  document taken from outside (a save, a restore, someone else's batch)
   *  must not leave a ring on an activity that is gone. */
  const reselected = (next: PlanningDoc, from?: PlanningDoc, of: Selection = selection): Selection => {
    const selection = of
    const alive = new Set([...next.activities, ...next.annotations].map((a) => a.id))
    const kept = (id: string | null): string | null => (id !== null && alive.has(id) ? id : null)
    const ids = selection.ids.filter((id) => alive.has(id))
    return {
      ids,
      // a column that is gone (another person deleted its Day or Track) is
      // replaced by the one standing where it stood
      cursor: from === undefined ? selection.cursor : cursorReattached(selection.cursor, from, next),
      // the walk's two ends stay on what is still selected
      anchorId: kept(selection.anchorId) ?? (ids.length > 0 && selection.anchorId !== null ? ids[0] : null),
      headId: kept(selection.headId) ?? (ids.length > 0 && selection.headId !== null ? ids[ids.length - 1] : null),
    }
  }

  const announce = (): void => { lastStepLeft = 0; for (const listener of [...listeners]) listener() }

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
  /** Steps taken since the open context menu — or the Tracks dialog — began,
   *  or null with none open. */
  let menuTicks: number | null = null
  /** What a menu session's first edit would clear, kept for a cancel. */
  let before: Snapshot[] | null = null

  function commit(next: PlanningDoc, nextSelection: Selection): void {
    // the state as it was, so that undo restores what was selected at the
    // time and not merely what the document said (notes 7)
    past.push({ doc: current, selection })
    // an open menu or dialog counts every step it takes, to fold them into one
    if (menuTicks !== null) menuTicks += 1
    // a new edit after an undo abandons the branch that was undone — and if
    future = []
    if (past.length > UNDO_LIMIT) past.shift()
    current = next
    revision += 1
    selection = nextSelection
    announce()
  }

  /** Whether the editor may change the planning now. */
  const handsFull = (): boolean => gesture !== null || session !== null || noteSession !== null || cell !== null
  const canEdit = (): boolean => currentMode === 'edit' && !handsFull()

  /** The Day at one end of the camp. */
  const dayAt = (at: 'start' | 'end') => (at === 'start' ? current.days[0] : current.days[current.days.length - 1])

  /** One undo entry for a change the model makes — a header field, a Track, a
   *  Day's visibility, the date format — none when it changes nothing. The
   *  model throws for what the planning does not hold: that is `'missing'`. */
  function commitChange(change: () => PlanningDoc): 'missing' | 'same' | 'changed' {
    let next: PlanningDoc
    try { next = change() } catch { return 'missing' }
    if (JSON.stringify(next) === JSON.stringify(current)) return 'same'
    commit(next, selection)
    return 'changed'
  }

  /** Write the open cell as one undo entry — none when it changes nothing —
   *  and, for a Tab, open the cell `walk` away along the same row: one session
   *  per cell, so a chain is not one entry (notes 265). Past the row's end
   *  nothing opens: the hand leaves the band, it does not wrap. */
  function finishCell(walk?: 1 | -1): void {
    if (cell === null) return
    const closing = cell
    cell = null
    const next = writeCell(current, closing)
    if (next !== current) commit(next, selection)
    if (walk !== undefined) {
      const target = neighbourCell(board(), closing.target, walk)
      if (target !== null) cell = openCellSession(current, target)
    }
    announce()
  }

  /** After a chained commit: select and open the activity `step` away from
   *  `from` in the board's reading order — Day by Day, Track by Track, then
   *  time, the whole board — and open its card. A common activity is read
   *  once, in the first column it covers. Nothing further: the card stays
   *  closed (notes 196). The arrows' own walk is untouched. */
  function chainTarget(from: readonly string[], step: 1 | -1): { id: string; cursor: BoardCursor } | null {
    const layout = board()
    const order: { id: string; cursor: BoardCursor }[] = []
    for (const column of layout.columns) {
      const cursor = { dayId: column.dayId, trackId: column.trackId }
      for (const id of columnPath(layout, cursor)) {
        if (!order.some((x) => x.id === id)) order.push({ id, cursor })
      }
    }
    const held = order.map((x) => x.id).flatMap((id, i) => (from.includes(id) ? [i] : []))
    if (held.length === 0) return null
    return order[step > 0 ? Math.max(...held) + 1 : Math.min(...held) - 1] ?? null
  }

  function chainFrom(from: readonly string[], step: 1 | -1): void {
    const next = chainTarget(from, step)
    if (next === null) return
    openChained(next)
  }

  /** Select `next` and open its card. */
  function openChained(next: { id: string; cursor: BoardCursor }): void {
    select({ ids: [next.id], cursor: next.cursor, anchorId: next.id, headId: next.id })
    store.openEditor([next.id])
  }

  function copySelection(): boolean {
    if (!canEdit()) return false
    const taken = [...current.activities, ...current.annotations].filter((a) => selection.ids.includes(a.id))
    if (taken.length === 0) return false
    clipboard = taken
    return true
  }

  /** The column the keyboard should be in once `activity` has moved: the one
   *  it now sits in, or — for a common activity, which sits in none — the
   *  reader's own Track on its new Day, falling back to that Day's first.
   *  The alternative is a cursor left on a column the selected activity is
   *  no longer in, where the next ↑ or ↓ would find nothing. */
  function cursorAfter(layout: BoardLayout, activity: Pick<Activity, 'dayId' | 'trackId'>): BoardCursor | null {
    const inColumns = (dayId: string, trackId: string | undefined) =>
      layout.columns.find((c) => c.dayId === dayId && (trackId === undefined || c.trackId === trackId))
    const column = activity.trackId === undefined
      ? inColumns(activity.dayId, selection.cursor?.trackId) ?? inColumns(activity.dayId, undefined)
      : inColumns(activity.dayId, activity.trackId)
    return column === undefined ? selection.cursor : { dayId: column.dayId, trackId: column.trackId }
  }

  /**
   * What stays selected once `removed` is gone, and where the keyboard is
   * left: the previous activity in the cursor's column, falling back to the
   * next in it, falling back to the nearest column on the LEFT that still
   * has something, falling back to nothing at all (notes 99, amended
   * 2026-10-18). Previous before next, because `Delete` pressed twice prunes
   * a Track UPWARD where `N` fills one downward.
   *
   * The third step is what keeps 99's promise when the second cannot: a
   * delete that empties its own column used to keep the cursor and leave
   * nothing selected, and the arrows belong to the board while nothing is
   * selected — so the cursor survived with nothing able to start from it,
   * and the keyboard needed the mouse again, which is the one outcome the
   * rule exists to prevent. Going left rather than right because a Track is
   * pruned leftward the way it is pruned upward, and because what is left of
   * a camp being emptied is behind the hand, not in front of it.
   *
   * Null means the board has nothing to the left either — the first column
   * of the planning, or a camp cleared out — and then the cursor goes with
   * it. That is honest: there is nowhere for the keyboard to be.
   *
   * `layout` is the board as it still is, the doomed activities drawn on it,
   * and the order read is `columnPath`'s — the order ↑ and ↓ themselves
   * step along, rather than a second opinion about where a band sits.
   *
   * "The neighbour of the lowest member" is read here as the neighbour of
   * whichever doomed activity comes FIRST in that order, the survivor then
   * sought above it and below it past the rest of the doomed. For a block
   * cleared off a Track — the case this exists for — that is the activity
   * above the whole block whichever end you call lowest; for a scattered
   * selection it leaves the ring above the topmost of them rather than
   * between two holes.
   */
  function neighbourOf(layout: BoardLayout, removed: readonly string[], leftward = true): WalkStep | null {
    const cursor = selection.cursor
    // no cursor, no column, no path: there is nothing to keep, and nothing
    // that could be walked from afterwards anyway
    if (cursor === null) return null
    const path = columnPath(layout, cursor)
    const doomed = new Set(removed)
    const first = path.findIndex((id) => doomed.has(id))
    // nothing being deleted is drawn in the cursor's column — an activity on
    // a Track its Day hides, a selection assembled elsewhere. Picking a
    // neighbour out of a column the deletion never touched would ring an
    // activity nobody was looking at.
    if (first < 0) return null
    for (let i = first - 1; i >= 0; i -= 1) {
      if (!doomed.has(path[i])) return { activityId: path[i], cursor }
    }
    for (let i = first + 1; i < path.length; i += 1) {
      if (!doomed.has(path[i])) return { activityId: path[i], cursor }
    }
    // an emptied annotation looks no further than its own column: nothing
    // left there is nothing selected
    if (!leftward) return null
    // The column is going empty. What ← would have landed on from the
    // topmost of the doomed is exactly the answer: nearest in time,
    // overlapping first, empty columns skipped and the previous Day entered
    // where the Day runs out (notes 43). Walking it rather than writing it
    // again is what keeps the delete and the arrow agreeing about which
    // column is "the previous one with something in it".
    let step = walkBoard(layout, { activityId: path[first], cursor }, 'left')
    // and past any of the doomed it lands on, which a scattered selection
    // can put in the way
    while (step !== null && doomed.has(step.activityId)) {
      step = walkBoard(layout, step, 'left')
    }
    return step
  }

  /** True of a common activity — one that covers every Track of its Day and
   *  therefore sits on none of them. A range is a coherent vertical block on
   *  one Track, so a band is never part of one (notes 13). False for an id
   *  the document does not know: that is no activity at all, rather than one
   *  without a Track. */
  function common(id: string): boolean {
    const activity = placedItem(current, id)
    return activity !== undefined && activity.trackId === undefined
  }

  /** Everything a column's path holds between two of its positions, both
   *  ends included and the bands dropped: what a range covers. In the
   *  board's own top-to-bottom order rather than the order the two ends were
   *  named in, so that a range built downwards and the same range built
   *  upwards are one selection. */
  function between(path: readonly string[], from: number, to: number): string[] {
    return path.slice(Math.min(from, to), Math.max(from, to) + 1).filter((id) => !common(id))
  }

  /** The run from the anchor to `to` down the column `cursor` names — or
   *  null when the click cannot be read as a range at all, which makes it a
   *  plain click (notes 14): nothing anchored yet, an anchor the clicked
   *  column does not show, or either end a common activity. The CLICKED
   *  column is the authority, which is what makes a shift-click in another
   *  column a plain click without a test for it. */
  function rangeTo(layout: BoardLayout, cursor: BoardCursor | null, to: string): string[] | null {
    const anchor = selection.anchorId
    if (cursor === null || anchor === null || common(anchor) || common(to)) return null
    const path = columnPath(layout, cursor)
    const from = path.indexOf(anchor)
    const at = path.indexOf(to)
    return from < 0 || at < 0 ? null : between(path, from, at)
  }

  /** A step's name, kept while the two documents it lies between are the same
   *  objects: the store announces on every selection and preview, and naming a
   *  step reads every activity. */
  const labels = new Map<PlanningDoc, { to: PlanningDoc; label: StepLabel }>()
  function labelOf(from: PlanningDoc, to: PlanningDoc): StepLabel {
    const kept = labels.get(from)
    if (kept !== undefined && kept.to === to) return kept.label
    const label = describeStep(from, to)
    labels.clear()
    labels.set(from, { to, label })
    return label
  }

  /** See `EditorStore.lastStepLeft`; any other announcement puts it back to 0. */
  let lastStepLeft = 0

  /** Write what a remote batch changed into every snapshot of both stacks
   *  (`rebase.ts`) — the stacks' slots are rewritten with NEW snapshots — and
   *  note what each would now leave alone. Alone (no batch, or one that
   *  changed nothing the wire carries) nothing is touched and the snapshots
   *  stay the same objects. The menu's remembered stack is skipped when it IS
   *  `future` (it was just rewritten); it differs once an edit emptied `future`. */
  function rebaseStacks(was: PlanningDoc, now: PlanningDoc): void {
    if (past.length === 0 && future.length === 0 && before === null) return
    const diff = remoteDiff(was, now)
    if (diff === null) return
    const rebased = new Map<Snapshot, Snapshot>()
    const rebase = (s: Snapshot, shadow: Map<string, Shadow>): Snapshot => {
      const kept = rebased.get(s)
      if (kept !== undefined) return kept
      const doc = rebaseSnapshot(s.doc, diff)
      const shadowed = new Map([...shadow, ...(s.shadowed ?? [])]) // the oldest `was` is the truest
      const out: Snapshot = {
        doc,
        selection: reselected(doc, undefined, s.selection),
        ...(shadowed.size > 0 ? { shadowed } : {}),
      }
      rebased.set(s, out)
      return out
    }
    // the steps are read on the stacks as they were: past[i] → past[i + 1] (the
    // last → the present), and the present → future[last] → … → future[0]
    const undoing = past.map((s, i) => leftAlone(s.doc, i + 1 < past.length ? past[i + 1].doc : was, s.doc, diff))
    const redoing = future.map((s, j) => leftAlone(j === future.length - 1 ? was : future[j + 1].doc, s.doc, s.doc, diff))
    const nextPast = past.map((s, i) => rebase(s, undoing[i]))
    const nextFuture = future.map((s, j) => rebase(s, redoing[j]))
    for (let i = 0; i < past.length; i++) past[i] = nextPast[i]
    for (let j = 0; j < future.length; j++) future[j] = nextFuture[j]
    // a menu's remembered redo stack (cancelMenu puts it back) is rebased as well
    if (before !== null && before !== future) for (let j = 0; j < before.length; j++) before[j] = rebase(before[j], new Map())
  }

  const store: EditorStore = {
    get doc() { return current },
    get revision() { return revision },
    get lastStepLeft() { return lastStepLeft },
    get mode() { return currentMode },
    get selection() { return selection },
    get dirty() {
      // the answer for one pair of documents is computed once: announcements
      // ask it far more often than the planning changes
      if (dirtyFor === null || dirtyFor.current !== current || dirtyFor.saved !== saved) {
        dirtyFor = { current, saved, dirty: !sameContent(current, saved, { withoutCollab: true }) }
      }
      return dirtyFor.dirty
    },
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },
    get undoLabel() { return past.length === 0 ? null : labelOf(past[past.length - 1].doc, current) },
    get redoLabel() { return future.length === 0 ? null : labelOf(current, future[future.length - 1].doc) },
    setStartDate(date) {
      if (!canEdit()) return false
      return commitChange(() => setStartDate(current, date)) === 'changed'
    },
    setHours(start, end) {
      if (!canEdit()) return { kind: 'locked' }
      const problem = hoursProblem(current, start, end)
      if (problem !== null) return problem
      commitChange(() => setGridHours(current, start, end))
      return null
    },
    setBlockShown(block, show) {
      if (!canEdit()) return false
      return commitChange(() => setBlockView(current, block, { show })) === 'changed'
    },
    moveBloc(block, place, index) {
      if (!canEdit()) return false
      return commitChange(() => placeBloc(current, block, place, index)) === 'changed'
    },
    setPanelSize(place, size) {
      if (!canEdit()) return false
      return commitChange(() => setPanelSize(current, place, size)) === 'changed'
    },
    setBackground(color) {
      if (!canEdit()) return false
      return commitChange(() => setBackground(current, color)) === 'changed'
    },
    placeBlocOnPaper(block, place) {
      if (!canEdit()) return false
      return commitChange(() => placeOnPaper(current, block, place)) === 'changed'
    },
    setBlockPrint(block, printOn) {
      if (!canEdit()) return false
      return commitChange(() => printOn === 'none' ? removeFromPaper(current, block) : setBlockView(current, block, { printOn })) === 'changed'
    },
    setPaper(change) {
      if (!canEdit()) return false
      // the paper AND what it orphans on the annexe: one mutation, so one undo entry
      return commitChange(() => setPaperKeepingAnnexe(current, change)) === 'changed'
    },
    addAnnexe() {
      if (!canEdit()) return false
      return commitChange(() => addAnnexe(current)) === 'changed'
    },
    removeAnnexe() {
      if (!canEdit()) return false
      return commitChange(() => removeAnnexe(current)) === 'changed'
    },
    placeBlocOnAnnexe(block, x, y) {
      if (!canEdit()) return false
      return commitChange(() => placeOnAnnexe(current, block, x, y)) === 'changed'
    },
    setPrint(change) {
      if (!canEdit()) return false
      return commitChange(() => setPrint(current, change)) === 'changed'
    },
    setNotes(text) {
      if (!canEdit()) return false
      return commitChange(() => setNotes(current, text)) === 'changed'
    },
    setTitle(title) {
      const trimmed = title.trim()
      if (!canEdit() || trimmed === '') return false
      return commitChange(() => ({ ...current, title: trimmed })) === 'changed'
    },
    get preview() { return preview },
    get gesturing() { return gesture !== null },
    get busy() { return handsFull() || menuTicks !== null },

    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },

    setMode(next) {
      if (gesture !== null || next === currentMode) return
      // leaving edit mode is a click away from the card: what was typed is
      // written, not lost
      store.commitEditor()
      store.commitCell()
      currentMode = next
      // the cursor stays: it is where this reader's keyboard was, and
      // nothing about it is visible. What goes is the ring.
      if (next === 'show') selection = { ids: [], cursor: selection.cursor, anchorId: null, headId: null }
      announce()
    },

    markSaved(next, sent, sentRevision) {
      if (sent !== undefined && sent !== current && (sentRevision === undefined || sentRevision !== revision)) {
        // the planning moved while the file was being written — an edit, an
        // undo, a redo or someone else's change. The file holds `sent`: the
        // screen is clean only if it still says the same, and `current` stays
        // either way, or what arrived would be thrown out by a save that never
        // saw it.
        saved = sent
        announce()
        return
      }
      current = next
      revision += 1
      selection = reselected(next)
      // this is now what is on disk, so this is where clean is
      saved = next
      announce()
    },

    applyRemote(next) {
      const was = current
      rebaseStacks(was, next)
      current = next
      revision += 1
      selection = reselected(next, was)
      // What the hands were in the middle of meets the change (sync, ticket
      // 02, remote.ts): a gesture whose subject is gone is dropped, a card
      // stays open and says what went, a cell that can no longer be written
      // is closed. Nothing is ever written into an object that is gone.
      if (gesture !== null && !gestureSurvives(gesture, was, next, currentMode)) {
        pressedInside = null
        gesture = null
        preview = null
      }
      if (session !== null) session = withRemoved(session, next)
      if (noteSession !== null) noteSession = withRemoved(noteSession, next)
      if (cell !== null && !cellSurvives(cell, next)) cell = null
      announce()
    },

    restoreDoc(next) {
      if (gesture !== null || session !== null || cell !== null) return
      commit(next, reselected(next))
    },

    clickBoard(hit) {
      // A gesture in flight owns the board: a selection change would be
      // honoured by a repaint, and the repaint would replace the element
      // holding the pointer capture (notes 68).
      if (!canEdit()) return
      pressedInside = null
      const layout = board()
      const column = hit.column === null ? undefined : layout.columns[hit.column]
      // an id the document doesn't know is not a selection: a stale box, a
      // hand-edited file. The cursor still moves — the reader did click
      // somewhere.
      const known = hit.activityId !== null
        && (current.activities.some((a) => a.id === hit.activityId) || current.annotations.some((a) => a.id === hit.activityId))
      const picked = known && hit.activityId !== null ? hit.activityId : null
      const cursor = column === undefined
        ? selection.cursor
        : { dayId: column.dayId, trackId: column.trackId }

      if (picked === null) {
        // A modified click that found no activity is a MISS, not a letting
        // go of everything: Ctrl and Shift each say something about one
        // activity, and there is none here, so a hand landing an inch beside
        // a box keeps the set it was assembling. A plain click on the grid
        // still lets go, as it always has.
        select(hit.add === true || hit.range === true
          ? { ids: selection.ids, cursor, anchorId: selection.anchorId, headId: selection.headId }
          : { ids: [], cursor, anchorId: null, headId: null })
        return
      }

      // The press of a drag, on a member of a block: the block is what will
      // move, so it is not collapsed to the one under the hand (notes 94).
      if (hit.keep === true && hit.add !== true && hit.range !== true
        && selection.ids.length > 1 && selection.ids.includes(picked)) {
        pressedInside = picked
        select({ ids: selection.ids, cursor, anchorId: selection.anchorId, headId: selection.headId })
        return
      }

      if (hit.add === true) {
        // Ctrl (or ⌘) adds one activity, and takes one back out (notes 12).
        // Taken out, it takes the head and the anchor with it where they
        // named it: neither may name something unselected, or the next arrow
        // would walk from an activity carrying no ring.
        const leaving = selection.ids.includes(picked)
        const ids = leaving ? selection.ids.filter((id) => id !== picked) : [...selection.ids, picked]
        select({
          ids,
          cursor,
          anchorId: leaving ? within(selection.anchorId, ids) : picked,
          headId: leaving ? within(selection.headId, ids) : picked,
        })
        return
      }

      // Shift takes the whole run from the anchor, and the anchor stays where
      // it was so that a second shift-click re-reads the range from the same
      // end. A click that is no range at all is the plain one below.
      const ranged = hit.range === true ? rangeTo(layout, cursor, picked) : null
      select(ranged === null
        ? {
            ids: [picked],
            cursor,
            // a click is both at once: what a bare arrow would collapse back to,
            // and where a range would start growing from (notes 106-108)
            anchorId: picked,
            headId: picked,
          }
        : { ids: ranged, cursor, anchorId: selection.anchorId, headId: picked })
    },

    walk(direction, extend = false) {
      if (!canEdit()) return false
      // from the HEAD — the activity last chosen, which while only one is
      // selected is that one (notes 106)
      const id = selection.headId ?? selection.ids[0]
      const cursor = selection.cursor
      // nothing selected: the arrows belong to the board's scrollbar, as
      // they do in show mode. Guessing a starting point would select an
      // activity nobody asked about.
      if (id === undefined || cursor === null) return false
      const layout = board()

      // Shift with ↑ or ↓ moves the HEAD along the column and the selection
      // is the anchor's run to wherever it now is — which is why ↓↓↑ leaves
      // two selected and not three: the third press brings the head back and
      // the activity it left behind leaves the selection (notes 107). ←/→
      // are a plain ←/→ whatever Shift says, a range being vertical and
      // within one column (notes 109).
      if (extend && (direction === 'up' || direction === 'down')) {
        const path = columnPath(layout, cursor)
        const at = path.indexOf(id)
        // the head is drawn nowhere on this column — a Track hidden under
        // it, a cursor moved away by a click on the grid: the cursor is the
        // authority on where the walk happens, and it says nowhere
        if (at < 0) return true
        const step = direction === 'down' ? 1 : -1
        // a band is ON the walk (notes 44) and out of every range (notes
        // 13), so the head steps PAST one to the next activity of the Track
        let next = at + step
        while (path[next] !== undefined && common(path[next])) next += step
        const landed = path[next]
        // the column ends here: the range stays as it is, and the key was
        // still ours
        if (landed === undefined) return true
        // an anchor no range can start from — on another column, or the band
        // the head has just stepped off — is replaced by where the head now
        // is. A range of one is the only honest reading of a range whose
        // other end is not on the board.
        const anchor = selection.anchorId
        const from = anchor === null || common(anchor) ? -1 : path.indexOf(anchor)
        select(from < 0
          ? { ids: [landed], cursor, anchorId: landed, headId: landed }
          : { ids: between(path, from, next), cursor, anchorId: anchor, headId: landed })
        return true
      }

      const step = walkBoard(layout, { activityId: id, cursor }, direction)
      // the key was ours either way: nothing that way means the selection
      // stays where it is, not that the board scrolls instead (notes 43)
      if (step === null) {
        // and a bare arrow still collapses what is selected to the head,
        // even at the board's edge: the key says "this one activity, one
        // step along", and the half of that which can be honoured is
        // (notes 106)
        select({ ids: [id], cursor, anchorId: id, headId: id })
        return true
      }
      // the walk takes the head and the anchor with it: the arrow has
      // chosen this activity, so it is where a range would start next
      select({
        ids: [step.activityId],
        cursor: step.cursor,
        anchorId: step.activityId,
        headId: step.activityId,
      })
      return true
    },

    moveSelection: moveSelected,

    copyStep(direction) {
      if (!canEdit()) return false
      // a run goes on moving its copy for as long as the copy is exactly what
      // is selected; anything else — an undo, a click elsewhere — ends it
      const running = copyRun !== null && copyRun.length === selection.ids.length
        && copyRun.every((id) => selection.ids.includes(id) && placedItem(current, id) !== undefined)
      if (running) return moveSelected(direction)
      copyRun = null
      const ids = selection.ids.filter((id) => placedItem(current, id) !== undefined)
      const headId = within(selection.headId, ids) ?? ids[0]
      const lead = headId === undefined ? undefined : placedItem(current, headId)
      if (headId === undefined || lead === undefined) return false
      const made = copied(stepLandings(ids, lead, direction))
      if (made.length > 0) copyRun = made
      return true
    },

    endCopy() { copyRun = null },

    deleteSelection() {
      if (!canEdit()) return false
      // the document is the authority on what exists: an id the planning no
      // longer has — a hand-edited file, a document replaced under the
      // selection — is not an activity to delete, and a selection holding
      // nothing else is not a key the editor took
      const doomed = selection.ids.filter((id) => placedItem(current, id) !== undefined)
      if (doomed.length === 0) return false
      // Read from the board the reader is LOOKING at, before the removal:
      // the activities about to go are still drawn there and still on the
      // column's path, which is what makes "the one above them" a question
      // with an answer.
      const neighbour = neighbourOf(board(), doomed)
      const next = removeActivity(current, doomed)
      // One press, one undo entry, however many activities left with it
      // (notes 6). The survivor brings its own column with it, because the
      // one it was found in may not be the one the cursor was in — and when
      // there is no survivor anywhere to the left, the cursor goes too:
      // keeping it would leave the keyboard pointing at a column it cannot
      // start from (notes 99).
      commit(next, neighbour === null
        ? { ids: [], cursor: null, anchorId: null, headId: null }
        : {
            ids: [neighbour.activityId],
            cursor: neighbour.cursor,
            anchorId: neighbour.activityId,
            headId: neighbour.activityId,
          })
      return true
    },

    resizeSelection(edge, direction) {
      if (!canEdit()) return false
      // One activity or nothing: a group is never resized, and quietly
      // collapsing a selection a leader built one click at a time is not
      // something a key may do (notes 11, 104).
      if (selection.ids.length > 1) return false
      const id = selection.headId ?? selection.ids[0]
      if (id === undefined) return false
      const activity = placedItem(current, id)
      if (activity === undefined) return false
      const was = minutesOf(edge === 'start' ? activity.start : activity.end)
      // The key STEPS where a pointer rounds, which is why the stepping is
      // here and the clamping is in `landEdge` — shared with the drag, so
      // that the two can never disagree about the floor or the walls
      // (notes 91, 102).
      const landing = landEdge(current, id, edge, stepFrom(current, was, direction === 'down' ? 1 : -1))
      if (landing === null) return true
      // the key was ours either way: at the floor and at the grid's last hour
      // nothing moves and nothing is pushed onto the undo stack, and the
      // arrow still belongs to the editor rather than to the scrollbar
      // (notes 43)
      resize(id, landing)
      return true
    },

    spanSelection(direction) {
      if (!canEdit()) return false
      if (selection.ids.length > 1) return false
      const id = selection.headId ?? selection.ids[0]
      if (id === undefined) return false
      const activity = placedItem(current, id)
      if (activity === undefined) return false
      const landing = direction === 'right'
        ? landWholeDay(current, id)
        : landOnTrack(current, board(), id, { trackId: selection.cursor?.trackId ?? null })
      // the key was ours either way, as `E` with ↑/↓ is at the floor
      if (landing !== null) span(id, landing)
      return true
    },

    createAfterSelection() {
      if (!canEdit()) return false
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

    copySelection,

    cutSelection() {
      return copySelection() && store.deleteSelection()
    },

    pasteClipboard() {
      if (!canEdit()) return false
      const after = lastEnding(selection.ids)
      if (after === undefined) return false
      return pasteAt(after.dayId, minutesOf(after.end), (layout) => {
        // the paste point's column: the one `after` is in, else the cursor's
        // on its Day, else that Day's first
        const cursor = selection.cursor
        const cursorAt = cursor === null || cursor.dayId !== after.dayId
          ? undefined
          : layout.columns.findIndex((c) => c.dayId === cursor.dayId && c.trackId === cursor.trackId)
        return after.trackId === undefined
          ? (cursorAt !== undefined && cursorAt >= 0 ? cursorAt : firstColumnOf(layout, after.dayId))
          : layout.boxes.find((b) => b.activityId === after.id)?.column
      })
    },

    pasteAt(spot) {
      if (!canEdit()) return false
      return pasteAt(spot.dayId, snapToStep(current, spot.minutes), () => spot.column)
    },

    get canPaste() { return clipboard.length > 0 },

    createHere(spot) {
      if (!canEdit()) return false
      createAt({
        dayId: spot.dayId,
        trackId: spot.trackId,
        ...landBetween(current, spot.minutes, spot.minutes + NEW_ACTIVITY_MINUTES),
      })
      return true
    },

    setReference(field, id) {
      if (!canEdit()) return false
      const ids = selection.ids.filter((m) => current.activities.some((a) => a.id === m))
      if (ids.length === 0) return false
      const pool = field === 'category' ? current.categories : field === 'responsible' ? current.responsibles : current.teams
      // a value the planning does not hold is not written: the model would
      // throw, and a stale menu is no reason to
      if (id !== null && !pool.some((e) => e.id === id)) return false
      const held = (a: Activity): readonly string[] =>
        (field === 'category' ? (a.categoryId === undefined ? [] : [a.categoryId])
          : field === 'responsible' ? a.responsibleIds : a.teamIds) ?? []
      // the menu replaces until ticket 03 makes it toggle
      const want = id === null ? [] : [id]
      const changes = current.activities.some((a) => ids.includes(a.id)
        && (held(a).length !== want.length || held(a).some((x, i) => x !== want[i])))
      // already so everywhere: the menu was answered, and nothing is an edit
      if (!changes) return true
      const next = field === 'category' ? setActivityCategory(current, ids, id)
        : field === 'responsible' ? setActivityResponsible(current, ids, want)
        : setActivityTeam(current, ids, want)
      commit(next, selection)
      return true
    },

    toggleReference(field, id, on) {
      if (!canEdit()) return false
      const ids = selection.ids.filter((m) => current.activities.some((a) => a.id === m))
      if (ids.length === 0) return false
      if (!(field === 'responsible' ? current.responsibles : current.teams).some((e) => e.id === id)) return false
      const held = (a: Activity) => (field === 'responsible' ? a.responsibleIds : a.teamIds) ?? []
      // already so everywhere: nothing is an edit
      if (!current.activities.some((a) => ids.includes(a.id) && held(a).includes(id) !== on)) return true
      commit(field === 'responsible' ? toggleActivityResponsible(current, ids, id, on) : toggleActivityTeam(current, ids, id, on), selection)
      return true
    },

    setShape(setting, value, trackId) {
      if (!canEdit()) return false
      let next: PlanningDoc
      try {
        next = setting === 'slot' ? setSlotMinutes(current, value)
          : setting === 'rowHeight' ? setRowHeight(current, emOfPoints(value))
          : setting === 'axisWidth' ? setAxisWidth(current, value)
          : setTrackWidth(current, trackId ?? '', value)
      } catch {
        return false
      }
      // already so: the menu was answered, and nothing is an edit
      if (JSON.stringify(next) === JSON.stringify(current)) return true
      commit(next, selection)
      return true
    },

    addField(scope, title, type) {
      const name = title.trim()
      if (name === '' || !canEdit()) return null
      let next: PlanningDoc
      try { next = addHeaderField(current, scope, { name, type }) } catch { return null }
      commit(next, selection)
      return { day: next.dayFields, track: next.trackFields, planning: next.planningFields }[scope].at(-1)!.id
    },

    renameField(fieldId, name) {
      const trimmed = name.trim()
      if (!canEdit() || trimmed === '') return false
      return commitChange(() => renameHeaderField(current, fieldId, trimmed)) === 'changed'
    },

    retypeField(fieldId, type) {
      if (!canEdit()) return false
      return commitChange(() => setHeaderFieldType(current, fieldId, type)) !== 'missing'
    },

    removeField(fieldId) {
      if (!canEdit()) return false
      return commitChange(() => removeHeaderField(current, fieldId)) !== 'missing'
    },

    moveField(fieldId, step) {
      if (!canEdit()) return false
      return commitChange(() => moveHeaderField(current, fieldId, step)) === 'changed'
    },

    addTrack(label, position) {
      if (!canEdit()) return null
      let next: PlanningDoc
      try { next = addTrack(current, { label }, position) } catch { return null }
      commit(next, selection)
      return next.tracks[position].id
    },

    renameTrack(trackId, label) {
      if (!canEdit()) return false
      return commitChange(() => renameTrack(current, trackId, label)) !== 'missing'
    },

    removeTrack(trackId) {
      if (!canEdit()) return false
      return commitChange(() => removeTrack(current, trackId)) === 'changed'
    },

    moveTrack(trackId, position) {
      if (!canEdit()) return false
      return commitChange(() => moveTrack(current, trackId, position)) === 'changed'
    },

    addTeam(name) {
      if (!canEdit() || name === '' || teamNameTaken(current, name)) return null
      commit(addTeam(current, { name }), selection)
      return current.teams[current.teams.length - 1].id
    },

    renameTeam(teamId, name) {
      if (!canEdit() || name === '' || teamNameTaken(current, name, teamId)) return false
      return commitChange(() => renameTeam(current, teamId, name)) !== 'missing'
    },

    removeTeam(teamId) {
      if (!canEdit()) return false
      return commitChange(() => removeTeam(current, teamId)) === 'changed'
    },

    moveTeam(teamId, position) {
      if (!canEdit()) return false
      return commitChange(() => moveTeam(current, teamId, position)) === 'changed'
    },

    sortTeams() {
      if (!canEdit()) return false
      return commitChange(() => sortTeams(current)) === 'changed'
    },

    mergeTeam(loserId, winnerId) {
      if (!canEdit()) return false
      return commitChange(() => mergeTeam(current, loserId, winnerId)) === 'changed'
    },

    teamUsage(teamId) {
      return teamUsage(current, teamId)
    },

    addResponsible(name, isTeam) {
      if (!canEdit() || name === '' || responsibleNameTaken(current, name)) return null
      commit(addResponsible(current, { abbrev: '', name, ...(isTeam ? { isTeam: true } : {}) }), selection)
      return current.responsibles[current.responsibles.length - 1].id
    },

    editResponsible(responsibleId, to) {
      if (!canEdit()) return false
      const held = current.responsibles.find((r) => r.id === responsibleId)
      if (held === undefined) return false
      if (to.name !== undefined && to.name !== held.name && (to.name === '' || responsibleNameTaken(current, to.name, responsibleId))) return false
      const { role, ...rest } = to
      return commitChange(() => renameResponsible(current, responsibleId, { ...rest, ...(role === undefined ? {} : { role: role === '' ? null : role }) })) === 'changed'
    },

    removeResponsible(responsibleId) {
      if (!canEdit()) return false
      return commitChange(() => removeResponsible(current, responsibleId)) === 'changed'
    },

    moveResponsible(responsibleId, position) {
      if (!canEdit()) return false
      return commitChange(() => moveResponsible(current, responsibleId, position)) === 'changed'
    },

    sortResponsibles() {
      if (!canEdit()) return false
      return commitChange(() => sortResponsibles(current)) === 'changed'
    },

    mergeResponsible(loserId, winnerId) {
      if (!canEdit()) return false
      return commitChange(() => mergeResponsible(current, loserId, winnerId)) === 'changed'
    },

    addResponsibleMember(teamId, memberId) {
      if (!canEdit()) return false
      return commitChange(() => addResponsibleMember(current, teamId, memberId)) === 'changed'
    },

    removeResponsibleMember(teamId, memberId) {
      if (!canEdit()) return false
      const team = current.responsibles.find((r) => r.id === teamId)
      if (team === undefined || !(team.members ?? []).includes(memberId)) return false
      return commitChange(() => setResponsibleMembers(current, teamId, (team.members ?? []).filter((id) => id !== memberId))) === 'changed'
    },

    responsibleUsage(responsibleId) {
      return responsibleUsage(current, responsibleId)
    },

    addCategory(name) {
      if (!canEdit() || name === '' || categoryNameTaken(current, name)) return null
      const id = crypto.randomUUID()
      commit(addCategory(current, { id, name, color: nextCategoryColor(current) }), selection)
      return id
    },

    renameCategory(categoryId, name) {
      if (!canEdit() || name === '' || categoryNameTaken(current, name, categoryId)) return false
      return commitChange(() => updateCategory(current, categoryId, { name })) !== 'missing'
    },

    recolorCategory(categoryId, color) {
      if (!canEdit() || !/^#[0-9a-f]{6}$/i.test(color)) return false
      return commitChange(() => updateCategory(current, categoryId, { color })) !== 'missing'
    },

    setCategoryPrefix(categoryId, prefix) {
      if (!canEdit()) return false
      if ([...prefix].length > PREFIX_MAX) return false
      return commitChange(() => updateCategory(current, categoryId, { prefix: prefix === '' ? null : prefix })) === 'changed'
    },

    setCategoryNumbering(categoryId, numbering) {
      if (!canEdit()) return false
      return commitChange(() => updateCategory(current, categoryId, { numbering })) === 'changed'
    },

    removeCategory(categoryId) {
      if (!canEdit()) return false
      return commitChange(() => removeCategory(current, categoryId)) === 'changed'
    },

    moveCategory(categoryId, position) {
      if (!canEdit()) return false
      return commitChange(() => moveCategory(current, categoryId, position)) === 'changed'
    },

    sortCategories() {
      if (!canEdit()) return false
      return commitChange(() => sortCategories(current)) === 'changed'
    },

    categoryUsage(categoryId) {
      return categoryUsage(current, categoryId)
    },

    categoryLibraryCount(categoryId) {
      return categoryLibraryCount(current, categoryId)
    },

    setTrackHidden(trackId, dayId, hidden) {
      if (!canEdit()) return false
      if (!current.days.some((d) => d.id === dayId)) return false
      if (hidden && visibleTracks(current, dayId).filter((t) => t.id !== trackId).length === 0) return false
      return commitChange(() => (hidden ? hideTrack(current, dayId, trackId) : showTrack(current, dayId, trackId))) !== 'missing'
    },

    addDay(at) {
      if (!canEdit()) return false
      commit(at === 'start' ? insertDayAtStart(current) : insertDay(current, current.days.length), selection)
      return true
    },

    removeDay(at) {
      if (!canEdit() || current.days.length < 2) return false
      commit(at === 'start' ? removeDayAtStart(current) : removeDay(current, dayAt(at)!.id), selection)
      return true
    },

    dayActivityCount(at) {
      const day = dayAt(at)
      return day === undefined ? 0 : current.activities.filter((a) => a.dayId === day.id).length
    },

    setResponsibleCounts(on) {
      if (!canEdit()) return false
      return commitChange(() => setResponsibleCounts(current, on)) === 'changed'
    },

    setDateFormat(format) {
      if (!canEdit()) return false
      return commitChange(() => setDateFormat(current, format)) !== 'missing'
    },

    fieldValueCount(fieldId) {
      try { return headerFieldValueCount(current, fieldId) } catch { return 0 }
    },

    beginMenu() {
      menuTicks = 0
      before = future
    },

    cancelMenu() {
      const steps = menuTicks ?? 0
      const was = before
      store.endMenu()
      if (steps === 0 || !store.undo()) return
      // as if the session had never been: what was to redo is again, and the
      if (was !== null) future = [...was]
      else future.pop()
    },

    endMenu() {
      // each step pushed the state before it: the first is the one to undo
      // to, and the others are the stops on the way
      if (menuTicks !== null && menuTicks > 1) past.splice(past.length - (menuTicks - 1), menuTicks - 1)
      menuTicks = null
      // the visit was one of the things that keeps the hands busy (`busy`): a
      // question held for it is asked again now
      announce()
    },

    get editor() { return session },
    get note() { return noteSession },

    openEditor(activityIds) {
      if (!canEdit()) return false
      // annotations have a card of their own — one is the whole selection
      const notes = current.annotations.filter((a) => activityIds.includes(a.id))
      if (notes.length > 0 && notes.length === activityIds.length) {
        noteSession = openNote(notes)
        announce()
        return true
      }
      const activities = current.activities.filter((a) => activityIds.includes(a.id))
      if (activities.length === 0) return false
      session = openSession(current, activities)
      announce()
      return true
    },

    editorPress(key) {
      if (session === null) return false
      const result = press(current, session, key)
      session = result.session
      if (result.outcome === 'commit') {
        const closing = session.activityIds
        store.commitEditor()
        if (key.kind === 'enter' && key.chain !== undefined) chainFrom(closing, key.chain)
      } else if (result.outcome === 'cancel') store.cancelEditor()
      else announce()
      return true
    },

    createNoteAfterSelection() {
      if (!canEdit()) return false
      const items = [
        ...current.activities.filter((a) => selection.ids.includes(a.id)),
        ...current.annotations.filter((a) => selection.ids.includes(a.id)),
      ]
      if (items.length !== 1) return false
      const [item] = items
      const step = layoutBoard(current, { mode: currentMode }).slotMinutes
      // an activity: the row its middle falls in; an annotation: the row below it
      const row = 'label' in item
        ? Math.floor((minutesOf(item.start) + minutesOf(item.end)) / 2 / step) * step
        : minutesOf(item.start) + step
      const span = landBetween(current, row, row + step)
      // at the grid's last line there is no row left to put it in: the wall
      // would stack it on what it follows
      if (minutesOf(span.start) < row) return false
      createNote({ dayId: item.dayId, trackId: item.trackId ?? null, ...span })
      return true
    },

    turnIntoAnnotation() {
      if (!canEdit()) return false
      const ids = selection.ids.filter((id) => current.activities.some((a) => a.id === id))
      if (ids.length === 0) return false
      commit(activitiesToAnnotations(current, ids), selection)
      return true
    },

    turnIntoActivity() {
      if (!canEdit()) return false
      const ids = selection.ids.filter((id) => current.annotations.some((a) => a.id === id))
      if (ids.length === 0) return false
      commit(annotationsToActivities(current, ids), selection)
      return true
    },

    alignSelection(align) {
      if (!canEdit()) return false
      const ids = selection.ids.filter((id) => current.annotations.some((a) => a.id === id))
      if (ids.length === 0) return false
      const next = setAnnotation(current, ids, { align })
      if (JSON.stringify(next) !== JSON.stringify(current)) commit(next, selection)
      return true
    },

    createNoteHere(spot) {
      if (!canEdit()) return false
      const step = layoutBoard(current, { mode: currentMode }).slotMinutes
      const row = Math.floor(spot.minutes / step) * step
      createNote({ dayId: spot.dayId, trackId: spot.trackId, ...landBetween(current, row, row + step) })
      return true
    },

    notePress(key) {
      if (noteSession === null) return false
      const result = pressNote(noteSession, key)
      noteSession = result.session
      if (result.outcome === 'commit') {
        // several notes in one card are one act on the selection: no chain. The
        // next item is found BEFORE the write, since an emptied note leaves
        // the board — and the board's reading order does not otherwise change
        const chained = key.kind === 'enter' && key.chain !== undefined && result.session.ids.length === 1
          ? chainTarget([result.session.id], key.chain) : null
        store.commitNote(key.kind === 'enter' ? key.needed : undefined)
        if (chained !== null) openChained(chained)
      } else if (result.outcome === 'cancel') store.cancelNote()
      else announce()
      return true
    },

    commitNote(neededMinutes = 0) {
      if (noteSession === null) return
      const closing = noteSession
      noteSession = null
      const found = closing.ids.flatMap((id) => current.annotations.find((a) => a.id === id) ?? [])
      if (found.length === 0) { announce(); return }
      // one note is read whole; several only for what was touched
      const only = found.length === 1 ? found[0] : null
      const beforeCreate = closing.created ? past.pop() : undefined
      const put = (next: PlanningDoc) => {
        commit(next, selection)
        if (beforeCreate !== undefined) past[past.length - 1] = beforeCreate
      }
      // an empty note is not kept: it would be an invisible item. A created
      // one never existed — its create entry goes with it
      if (only !== null && closing.text.trim() === '') {
        if (beforeCreate !== undefined) {
          current = beforeCreate.doc
          revision += 1
          selection = beforeCreate.selection
          announce()
        } else {
          // the selection moves to the one before it in its column, else the
          // one after it — as when an activity is deleted — and to nothing when
          // the column is left empty
          const neighbour = neighbourOf(board(), [only.id], false)
          commit(removeAnnotations(current, [only.id]), neighbour === null
            ? { ids: [], cursor: selection.cursor, anchorId: null, headId: null }
            : { ids: [neighbour.activityId], cursor: neighbour.cursor, anchorId: neighbour.activityId, headId: neighbour.activityId })
        }
        return
      }
      const ids = found.map((a) => a.id)
      let next = current
      if (only !== null) {
        const layout = layoutBoard(current, { mode: currentMode })
        const end = timeOf(grownEnd(minutesOf(only.start), minutesOf(only.end), neededMinutes, layout.slotMinutes, minutesOf(current.grid.endTime)))
        next = setAnnotation(current, ids, {
          ...(only.text !== closing.text ? { text: closing.text } : {}),
          ...(closing.align !== null && (only.align ?? 'left') !== closing.align ? { align: closing.align } : {}),
          ...(end !== only.end ? { end } : {}),
        })
      } else {
        // an emptied text field is no instruction to empty every note
        const text = closing.touchedText && closing.text.trim() !== '' ? closing.text : undefined
        const align = closing.touchedAlign && closing.align !== null ? closing.align : undefined
        next = setAnnotation(current, ids, { ...(text === undefined ? {} : { text }), ...(align === undefined ? {} : { align }) })
      }
      if (JSON.stringify(next) !== JSON.stringify(current)) put(next)
      else {
        // a created note that changed nothing still stands: it keeps its create entry
        if (beforeCreate !== undefined) past.push(beforeCreate)
        announce()
      }
    },

    cancelNote() {
      if (noteSession === null) return
      const closing = noteSession
      noteSession = null
      const beforeCreate = closing.created ? past.pop() : undefined
      if (beforeCreate !== undefined) {
        current = beforeCreate.doc
        revision += 1
        selection = beforeCreate.selection
      }
      announce()
    },

    commitEditor() {
      if (session === null) return
      const closing = session
      session = null
      const label = labelToWrite(closing)
      const alive = closing.activityIds.filter((id) => current.activities.some((a) => a.id === id))
      // a Category chosen earlier may be gone by now (a restore): drop it
      // rather than lose the name to the model's throw
      // « Text → annotation » is no Category: it turns the activities into
      // annotations once everything else is written (they keep their ids)
      const turning = closing.categoryId === TEXT_ALIAS
      const category = turning || closing.categoryId === undefined || closing.categoryId === null
        || current.categories.some((c) => c.id === closing.categoryId) ? (turning ? undefined : closing.categoryId) : undefined
      const find = (id: string) => current.activities.find((a) => a.id === id)
      const labelChanged = label !== null && alive.some((id) => find(id)?.label !== label)
      const categoryChanged = category !== undefined && alive.some((id) => (find(id)?.categoryId ?? null) !== category)
      // a list field: written when touched, and only when it would change
      // something — ids still in the planning, and names to mint
      const listed = (touched: boolean, items: readonly Item[], known: readonly { id: string }[], held: (a: Activity) => readonly string[] | undefined) => {
        if (!touched) return null
        // gone since (a restore): dropped rather than lost to the model's throw
        const kept = items.filter((x) => typeof x !== 'string' || known.some((e) => e.id === x))
        const same = (a: Activity) => { const ids = held(a) ?? []; return ids.length === kept.length && ids.every((id, i) => id === kept[i]) }
        return kept.some((x) => typeof x !== 'string') || !alive.every((id) => same(find(id)!)) ? kept : null
      }
      const responsible = listed(closing.touched.has('responsible'), closing.lists.responsible, current.responsibles, (a) => a.responsibleIds)
      const team = listed(closing.touched.has('team'), closing.lists.team, current.teams, (a) => a.teamIds)
      // the selection stays as it was: closing a card moves nothing
      if (labelChanged || categoryChanged || turning || responsible !== null || team !== null) {
        let next = current
        if (label !== null) next = setActivityLabel(next, alive, label)
        if (category !== undefined) next = setActivityCategory(next, alive, category)
        // minted entries arrive with the rest, in the same undo entry: an
        // abandoned session never reached here, so it left nothing behind
        if (responsible !== null) {
          const ids = responsible.map((x) => {
            if (typeof x === 'string') return x
            next = addResponsible(next, newResponsible(x.create))
            return next.responsibles[next.responsibles.length - 1].id
          })
          next = setActivityResponsible(next, alive, ids)
        }
        if (team !== null) {
          const ids = team.map((x) => {
            if (typeof x === 'string') return x
            next = addTeam(next, { name: x.create })
            return next.teams[next.teams.length - 1].id
          })
          next = setActivityTeam(next, alive, ids)
        }
        if (turning) next = activitiesToAnnotations(next, alive)
        // a created activity's name joins the create's entry rather than
        // adding a second one (notes 151)
        const beforeCreate = closing.created ? past.pop() : undefined
        commit(next, selection)
        if (beforeCreate !== undefined) past[past.length - 1] = beforeCreate
      } else announce()
    },

    get cell() { return cell },

    openCell(target) {
      if (!canEdit()) return false
      const opened = openCellSession(current, target)
      if (opened === null) return false
      cell = opened
      announce()
      return true
    },

    cellPress(key) {
      if (cell === null) return false
      const result = pressCell(current, cell, key)
      cell = result.session
      if (result.outcome === 'stay') announce()
      else if (result.outcome === 'cancel') store.cancelCell()
      else finishCell(result.walk)
      return true
    },

    commitCell() { finishCell() },

    cancelCell() {
      if (cell === null) return
      cell = null
      announce()
    },

    cancelEditor() {
      if (session === null) return
      const closing = session
      session = null
      // Escape on a card a create opened takes the create back: the entry
      // `createAt` pushed is the state before it (notes 151)
      const beforeCreate = closing.created ? past.pop() : undefined
      if (beforeCreate !== undefined) {
        current = beforeCreate.doc
        revision += 1
        selection = beforeCreate.selection
      }
      announce()
    },

    undo() {
      // show mode is inert for the keyboard too (spec, story 50): what it
      // promises is that nothing can be changed while reading, and undo
      // changes the planning like any other edit
      // not while a menu or dialog session folds its steps into one entry
      if (!canEdit() || menuTicks !== null) return false
      const back = past.pop()
      if (back === undefined) return false
      copyRun = null
      const left = back.shadowed === undefined ? 0 : countLeft(back.shadowed, current)
      future.push({ doc: current, selection })
      current = underLiveIdentity(back.doc, current)
      revision += 1
      selection = back.selection
      announce()
      lastStepLeft = left
      return true
    },

    redo() {
      if (!canEdit() || menuTicks !== null) return false
      const forward = future.pop()
      if (forward === undefined) return false
      copyRun = null
      const left = forward.shadowed === undefined ? 0 : countLeft(forward.shadowed, current)
      past.push({ doc: current, selection })
      current = underLiveIdentity(forward.doc, current)
      revision += 1
      selection = forward.selection
      announce()
      lastStepLeft = left
      return true
    },

    beginGesture(subject, metrics, at) {
      if (!canEdit()) return false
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
      if (!held.moved || shown === null) {
        // a press inside a block that never travelled was a plain click on
        // one member, after all (notes 94)
        const pressed = pressedInside
        pressedInside = null
        if (pressed !== null && selection.ids.length > 1 && selection.ids.includes(pressed)) {
          select({ ids: [pressed], cursor: selection.cursor, anchorId: pressed, headId: pressed })
        }
        return
      }
      pressedInside = null
      // An edge let go of: one activity, one landing, and the fixed edge
      // already untouched by the arithmetic that produced it. It lands
      // through the same `resize` as `E` does, which is the other half of
      // what keeps the hand and the key agreeing (notes 102).
      if (shown.kind === 'resize-start' || shown.kind === 'resize-end') {
        const [only] = shown.landings
        if (only !== undefined) resize(only.activityId, only.landing)
        return
      }
      // the whole-day extend, let go of: one activity flipped between a
      // Track and its Day, through the same `span` as `E` (notes 97)
      if (shown.kind === 'span') {
        const [only] = shown.landings
        if (only !== undefined) span(only.activityId, only.landing)
        return
      }
      // A lasso let go of selects, and writes nothing: a selection is
      // reader-local and never document data, so there is no undo entry to
      // push (notes 10, 92).
      if (shown.kind === 'lasso') { lassoed(held, shown.ids, shown.to); return }
      // a column's edge let go of: one width, one undo entry — none when the
      // hand brought it back to where it was
      if (shown.kind === 'width') {
        const next = shown.trackId === null ? setAxisWidth(current, shown.width) : setTrackWidth(current, shown.trackId, shown.width)
        if (JSON.stringify(next) !== JSON.stringify(current)) commit(next, selection)
        return
      }
      // a drag pulled out of empty grid: one new activity, where the
      // gesture says, and nothing else to put back
      if (shown.kind === 'create') { if (shown.note) createNote(shown.landing); else createAt(shown.landing); return }
      // The other kinds arrive with their own tickets. Nothing reaches here
      // for one of them today, because the machine refuses them at the grab
      // rather than letting a gesture half-start.
      if (shown.kind !== 'move') return
      // Ctrl held at the drop: the clone is what is created, and the
      // originals stay exactly where they were (notes 20, 75)
      if (shown.copy) { copied(shown.landings); return }
      const next = moved(current, shown.landings)
      // a drop that put everything back where it already was is no edit at
      // all, however many activities were in hand
      if (next === current) return
      const ids = shown.landings.map((landed) => landed.activityId)
      // A gesture can begin on something the selection does not contain —
      // the store's API allows it, and ticket 08's "a press outside the
      // selection collapses to what was pressed" is exactly that. So the
      // head is taken from what MOVED, never from what happened to be
      // selected before the grab.
      const headId = within(selection.headId, ids) ?? ids[0] ?? null
      const head = headId === null ? undefined : placedItem(next, headId)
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
      pressedInside = null
      gesture = null
      preview = null
      // nothing to put back and nothing to announce: a gesture writes only
      // when it is let go of
    },
  }
  stacks.set(store, () => ({ past: past.map((s) => s.doc), future: future.map((s) => s.doc) }))
  return store

  /**
   * Hand `landing` to the model as a resize, as one undoable step — and as
   * no step at all when it changes nothing: an edge put back where it
   * already was is not an edit, at the floor, at the grid's hours, or
   * anywhere else (spec, story 16).
   *
   * Through `resizeActivity` rather than `moveActivity`: it is the model's
   * own name for this change, and it validates the span it produces (spec,
   * story 62). What is selected does not change — a resize is about one
   * activity's hours and says nothing about which column the keyboard is in
   * — so the cursor stays where the press or the walk left it.
   */
  function resize(activityId: string, landing: Landing): void {
    const activity = placedItem(current, activityId)
    if (activity === undefined || samePlace(activity, landing)) return
    commit(resizeActivity(current, activityId, { start: landing.start, end: landing.end }), {
      ids: [activityId],
      cursor: selection.cursor,
      anchorId: selection.anchorId ?? activityId,
      headId: activityId,
    })
  }

  function moveSelected(direction: WalkDirection): boolean {
    if (!canEdit()) return false
    // what is selected AND still in the planning moves, as a block — the
    // document is the authority on what exists
    const ids = selection.ids.filter((id) => placedItem(current, id) !== undefined)
    const headId = within(selection.headId, ids) ?? ids[0]
    const lead = headId === undefined ? undefined : placedItem(current, headId)
    if (headId === undefined || lead === undefined) return false
    const landings = stepLandings(ids, lead, direction)
    // picking something up and putting it back is not an edit: at the
    // grid's edge, or at the board's, the key is taken and nothing is
    // pushed onto the undo stack (spec, story 16)
    const next = moved(current, landings)
    if (next === current) return true
    // A move changes where activities ARE, never what is selected: the
    // block stays selected, and the head and the anchor stay on what they
    // named. Through `within`, as `commitGesture` reads it, so neither can
    // name something no longer selected.
    const head = placedItem(next, headId)
    commit(next, {
      ids,
      cursor: head === undefined ? selection.cursor : cursorAfter(layoutBoard(next, { mode: currentMode }), head),
      anchorId: within(selection.anchorId, ids) ?? headId,
      headId,
    })
    return true
  }

  /** Where each of `ids` lands when the block is carried one step by `lead`,
   *  the head: the key steps where a pointer rounds, from the head's own
   *  start (notes 91). */
  function stepLandings(ids: readonly string[], lead: Placed, direction: WalkDirection) {
    const layout = board()
    const step = direction === 'right' || direction === 'down' ? 1 : -1
    return landGroup(current, layout, ids, direction === 'up' || direction === 'down'
      ? { minutes: stepFrom(current, minutesOf(lead.start), step) - minutesOf(lead.start) }
      : { columns: step, dayOf: (dayId) => neighbouringDay(layout, dayId, step) })
  }

  /**
   * The copies a Ctrl-drop makes: one new activity per landing, carrying
   * everything the original does under a fresh id, as ONE undo entry however
   * many there are (notes 6, 20).
   *
   * The copies land SELECTED, with the head on the copy of the head and the
   * cursor on its column (notes 90) — the originals are left as they were,
   * unselected. A landing exactly where its original already is makes no
   * copy: stacking an identical activity on itself is never what a hand
   * that went out and came back meant. If that is all of them, it is no edit
   * at all.
   */
  function copied(landings: readonly { activityId: string; landing: Landing }[]): string[] {
    let next = current
    const made: { from: string; id: string }[] = []
    for (const { activityId, landing } of landings) {
      const original = placedItem(current, activityId)
      if (original === undefined || samePlace(original, landing)) continue
      next = copyActivity(next, activityId, landing)
      // the copy is appended to the list its original lives in
      const tail = isAnnotation(original) ? next.annotations : next.activities
      made.push({ from: activityId, id: tail[tail.length - 1].id })
    }
    if (made.length === 0) return []
    const ids = made.map((m) => m.id)
    const headId = made.find((m) => m.from === selection.headId)?.id ?? ids[0]
    const head = headId === undefined ? undefined : placedItem(next, headId)
    commit(next, {
      ids,
      cursor: head === undefined ? selection.cursor : cursorAfter(layoutBoard(next, { mode: currentMode }), head),
      anchorId: headId,
      headId,
    })
    return ids
  }

  /**
   * What a lasso let go of at `to` adds to the selection: everything it
   * touched, on top of whatever was already selected (notes 92) — shift's
   * drag is additive, or "these three, then those two" cannot be said.
   *
   * The head is the touched activity nearest the release point and the
   * cursor is the column released in, so a bare arrow afterwards collapses
   * to something the leader was just looking at (notes 106, 109). A lasso
   * that touched nothing is no change at all — the cursor included.
   */
  function lassoed(held: Gesture, touched: readonly string[], to: BoardPoint): void {
    if (touched.length === 0) return
    const layout = board()
    const head = nearestBox(layout, held.metrics, touched, to)
    const spot = hitBoard(layout, held.metrics, to)
    const column = spot === null ? undefined : layout.columns[spot.column]
    const ids = [...selection.ids, ...touched.filter((id) => !selection.ids.includes(id))]
    select({
      ids,
      cursor: column === undefined ? selection.cursor : { dayId: column.dayId, trackId: column.trackId },
      anchorId: within(selection.anchorId, ids) ?? head,
      headId: head,
    })
  }

  /**
   * Hand `landing` to the model as a flip between a Track and the whole Day,
   * as one undoable step — and as no step at all when it changes nothing.
   *
   * The cursor follows the activity (`cursorAfter`): a demote leaves the
   * keyboard on the Track it landed on, which is what lets the pointer and
   * `E`+← share one memory of "the Track it was last on" (notes 97), and a
   * promote keeps the reader's own Track, so `E`+← puts it back.
   */
  function span(activityId: string, landing: Landing): void {
    const activity = placedItem(current, activityId)
    if (activity === undefined || samePlace(activity, landing)) return
    const next = moveActivity(current, activityId, { trackId: landing.trackId })
    const moved = placedItem(next, activityId)
    commit(next, {
      ids: [activityId],
      cursor: moved === undefined ? selection.cursor : cursorAfter(layoutBoard(next, { mode: currentMode }), moved),
      anchorId: within(selection.anchorId, [activityId]) ?? activityId,
      headId: activityId,
    })
  }

  /** One new annotation, selected, with its card open on it. */
  function createNote(landing: Landing): void {
    const next = addAnnotation(current, {
      dayId: landing.dayId,
      ...(landing.trackId === null ? {} : { trackId: landing.trackId }),
      start: landing.start, end: landing.end, text: '',
    })
    const added = next.annotations[next.annotations.length - 1]
    commit(next, {
      ids: [added.id],
      cursor: cursorAfter(layoutBoard(next, { mode: currentMode }), added),
      anchorId: added.id,
      headId: added.id,
    })
    noteSession = openNote([added], true)
    announce()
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
    // naming is part of creating: the card opens on it, and its Escape puts
    // back the snapshot `commit` just pushed (notes 151)
    session = openSession(next, [added], true)
    announce()
  }

  /** The first column a Day shows, or undefined when it shows none. */
  function firstColumnOf(layout: BoardLayout, dayId: string): number | undefined {
    const at = layout.columns.findIndex((c) => c.dayId === dayId)
    return at < 0 ? undefined : at
  }

  /**
   * Put the clipboard down with its earliest-and-leftmost member at
   * `minutes` on Day `dayId`, in the column `columnOf` names on the board
   * the copies make — the others at their relative offsets, the block clamped
   * at the board's edges, selected afterwards (notes 167). Shared by the
   * keyboard's paste, which places it after the selection, and the menu's,
   * which places it where the pointer was.
   */
  function pasteAt(dayId: string, minutes: number, columnOf: (layout: BoardLayout) => number | undefined): boolean {
    // what the planning can still hold: a Day or a Track removed since the
    // copy takes its activities out of the fragment, and a reference to
    // something gone is dropped rather than carried into the file
    const members = clipboard.filter((a) =>
      current.days.some((d) => d.id === a.dayId)
      && (a.trackId === undefined || current.tracks.some((t) => t.id === a.trackId)))
    if (members.length === 0) return false
    let next = current
    const made: string[] = []
    for (const a of members) {
      if (isAnnotation(a)) {
        next = addAnnotation(next, {
          dayId: a.dayId, ...(a.trackId === undefined ? {} : { trackId: a.trackId }),
          start: a.start, end: a.end, text: a.text, ...(a.align === undefined ? {} : { align: a.align }),
        })
        made.push(next.annotations[next.annotations.length - 1].id)
        continue
      }
      next = addActivity(next, {
        dayId: a.dayId,
        ...(a.trackId === undefined ? {} : { trackId: a.trackId }),
        start: a.start,
        end: a.end,
        label: a.label,
        ...(a.categoryId !== undefined && next.categories.some((c) => c.id === a.categoryId) ? { categoryId: a.categoryId } : {}),
        // only the ids the target document still knows
        responsibleIds: (a.responsibleIds ?? []).filter((id) => next.responsibles.some((r) => r.id === id)),
        teamIds: (a.teamIds ?? []).filter((id) => next.teams.some((t) => t.id === id)),
      })
      made.push(next.activities[next.activities.length - 1].id)
    }
    // The copies sit where their originals were; the block rule that moves
    // a selection then carries them, so the paste keeps a block's shape by
    // the same arithmetic a drag does.
    const layout = layoutBoard(next, { mode: currentMode })
    const boxColumn = (id: string): number | undefined => footprintOf(layout, id)?.column
    const placed = made.map((id) => placedItem(next, id) as Placed)
    // earliest, then leftmost; a common activity is leftmost of its Day
    const rank = (a: Placed): number => a.trackId === undefined ? -1 : boxColumn(a.id) ?? 0
    const lead = placed.reduce((best, a) => {
      const dm = minutesOf(a.start) - minutesOf(best.start)
      return dm < 0 || (dm === 0 && rank(a) < rank(best)) ? a : best
    })
    const target = columnOf(layout)
    const from = lead.trackId === undefined ? firstColumnOf(layout, lead.dayId) : boxColumn(lead.id)
    const dayIndex = (id: string): number => next.days.findIndex((d) => d.id === id)
    const landings = landGroup(next, layout, made, {
      minutes: minutes - minutesOf(lead.start),
      columns: target === undefined || from === undefined ? 0 : target - from,
      // a common activity keeps its Day offset from the lead, clamped at the
      // last Day — it never creates one
      dayOf: (id) => next.days[Math.min(next.days.length - 1, Math.max(0,
        dayIndex(id) - dayIndex(lead.dayId) + dayIndex(dayId)))].id,
    })
    next = moved(next, landings)
    const head = placedItem(next, lead.id)
    commit(next, {
      ids: made,
      cursor: head === undefined ? selection.cursor : cursorAfter(layoutBoard(next, { mode: currentMode }), head),
      anchorId: lead.id,
      headId: lead.id,
    })
    return true
  }

  /** What breaks a tie between two items ending together: name, then identifier. */
  function tieKey(item: Placed): string { return `${'label' in item ? item.label : item.text}\u0000${item.id}` }

  /** The last-ENDING of the selected activities, which is the one `N`
   *  follows: with one selected it is that one, and with several the key
   *  still means one thing (notes 104). Ties go to the one named first, then to the
   *  smaller identifier — the same answer on every replica, whatever order
   *  they list the activities in (sync, ticket 02). */
  function lastEnding(ids: readonly string[]): Placed | undefined {
    let latest: Placed | undefined
    for (const activity of [...current.activities, ...current.annotations]) {
      if (!ids.includes(activity.id)) continue
      if (latest === undefined || minutesOf(activity.end) > minutesOf(latest.end)
        || (minutesOf(activity.end) === minutesOf(latest.end) && tieKey(activity) < tieKey(latest))) latest = activity
    }
    return latest
  }
}

/** The next Day `step` away that shows a column, or null when there is none
 *  that way. One showing none would take a band somewhere nothing is drawn
 *  at all (notes 72). */
function neighbouringDay(layout: BoardLayout, dayId: string, step: 1 | -1): string | null {
  const at = layout.days.findIndex((d) => d.dayId === dayId)
  if (at < 0) return null
  for (let i = at + step; i >= 0 && i < layout.days.length; i += step) {
    if (layout.days[i].columnCount > 0) return layout.days[i].dayId
  }
  return null
}

/** The editable cell `step` away from `target` along its own row of the band:
 *  the next Day's, or the next column's for a Track's. Null at the row's end. */
function neighbourCell(layout: BoardLayout, target: CellTarget, step: 1 | -1): CellTarget | null {
  const same = (a: CellTarget, b: CellTarget) => JSON.stringify(a) === JSON.stringify(b)
  // the À propos bloc's own row: the planning's fields, in the order it lists them
  if (target.kind === 'planning') {
    const cells = layout.blocks.flatMap((b) => (b.kind === 'metadata' ? b.entries : [])).map((e): CellTarget => ({ kind: 'planning', fieldId: e.fieldId }))
    const at = cells.findIndex((c) => same(c, target))
    return at < 0 ? null : cells[at + step] ?? null
  }
  for (const row of layout.headerRows) {
    const cells = row.cells.flatMap((c) => (c.edit === undefined ? [] : [c.edit]))
    const at = cells.findIndex((c) => same(c, target))
    if (at >= 0) return cells[at + step] ?? null
  }
  return null
}

/** `doc` with every landing applied through the model's own `moveActivity`,
 *  which validates the resulting placement and keeps an id, a duration and
 *  every reference with the activity (spec, story 62). Those already where
 *  they would land are skipped; `doc` itself comes back when that is all of
 *  them, so a caller can tell "moved nothing" by identity. */
function moved(doc: PlanningDoc, landings: readonly { activityId: string; landing: Landing }[]): PlanningDoc {
  let next = doc
  for (const { activityId, landing } of landings) {
    const activity = placedItem(next, activityId)
    if (activity === undefined || samePlace(activity, landing)) continue
    next = moveActivity(next, activityId, landing)
  }
  return next
}

/** True when an activity is already where a placement would put it — the
 *  test for "this move moved nothing". A common activity has NO `trackId`
 *  key where a placement spells the same thing `null`, so the two are read
 *  through one shape rather than compared as they are written. */
const samePlace = (a: Placed, b: Placed | Landing): boolean =>
  a.dayId === b.dayId
  && (a.trackId ?? null) === (b.trackId ?? null)
  && a.start === b.start && a.end === b.end
