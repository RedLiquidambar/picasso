// SPDX-License-Identifier: MIT
// The annotation's card, as data: what is typed and chosen in it, and what a
// key does to that. Pure, like `editor.ts` beside it — the card's own DOM is
// the shell's. Smaller than the activity's: a text and an alignment, over one
// annotation or several, and nothing to search (.scratch/picasso-annotations/,
// tickets 02 and 04).
//
// Nothing is written into the document until the card closes, as one undo
// entry — and a create is folded into it, so Ctrl+Z undoes a whole note. The
// card may be open on SEVERAL annotations: it then writes only what was
// touched, so « right » on twenty notes leaves their texts alone, and a text
// typed leaves their alignments alone.

import type { Alignment, Annotation } from './model.ts'

/** The card open on one or several annotations. A value the store replaces,
 *  never writes into. */
export interface NoteSession {
  /** What the card is about, in the order the document lists them. */
  readonly ids: readonly string[]
  /** Notes another person has deleted since the card opened: see `EditorSession.removed`. */
  readonly removed?: readonly string[]
  /** The one the card is drawn beside, and the one a chain leaves from. */
  readonly id: string
  /** What is in the text field now. Empty, with `textMixed`, when the notes
   *  disagree and nothing has been typed yet. */
  readonly text: string
  /** The notes read differently: the field shows « — » until it is typed in. */
  readonly textMixed: boolean
  /** The alignment lit, or null when the notes disagree and none was chosen. */
  readonly align: Alignment | null
  readonly touchedText: boolean
  readonly touchedAlign: boolean
  /** The annotation was just made by the gesture that opened this card: its
   *  Escape takes the create back too, and its commit joins the create's undo
   *  entry rather than adding a second one. */
  readonly created: boolean
}

/** One key of the card, already read as an intention by the shell. `Shift+Enter`
 *  is a line break in the text field and never reaches here. */
export type NotePress =
  | { kind: 'text'; value: string }
  | { kind: 'align'; value: Alignment }
  /** `needed`: the minutes of height the text took on screen, which only the
   *  shell can measure (see `commitNote`). */
  | { kind: 'enter'; chain?: 1 | -1; needed?: number }       // Enter / Ctrl+Enter / Ctrl+Shift+Enter
  | { kind: 'escape' }

export type NoteOutcome = 'stay' | 'commit' | 'cancel'

/** A card over `notes` (at least one). */
export function openNote(notes: readonly Annotation[], created = false): NoteSession {
  const first = notes[0]
  const aligns = new Set(notes.map((n) => n.align ?? 'left'))
  const textMixed = new Set(notes.map((n) => n.text)).size > 1
  return {
    ids: notes.map((n) => n.id),
    id: notes[notes.length - 1].id,
    text: textMixed ? '' : first.text,
    textMixed,
    align: aligns.size === 1 ? [...aligns][0] : null,
    touchedText: false,
    touchedAlign: false,
    created,
  }
}

export function pressNote(session: NoteSession, key: NotePress): { session: NoteSession; outcome: NoteOutcome } {
  switch (key.kind) {
    case 'text': return { session: { ...session, text: key.value, touchedText: true }, outcome: 'stay' }
    case 'align': return { session: { ...session, align: key.value, touchedAlign: true }, outcome: 'stay' }
    case 'enter': return { session, outcome: 'commit' }
    case 'escape': return { session, outcome: 'cancel' }
  }
}

/** The end an annotation needs once its text takes `neededMinutes` of height:
 *  the next row line at or after it, never above what it already has — a
 *  height chosen is a height kept — and capped at the grid's last minute,
 *  which is a wall: text past it is cut, as an activity's is. `from` and `to`
 *  are the annotation's minutes, `step` the grid's row, `gridEnd` its last. */
export function grownEnd(from: number, to: number, neededMinutes: number, step: number, gridEnd: number): number {
  const wanted = from + Math.ceil(neededMinutes / step) * step
  return Math.min(Math.max(to, wanted), Math.max(to, gridEnd))
}
