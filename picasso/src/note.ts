// SPDX-License-Identifier: MIT
// The annotation's card, as data: what is typed and chosen in it, and what a
// key does to that. Pure, like `editor.ts` beside it — the card's own DOM is
// the shell's. Smaller than the activity's: a text, an alignment, and nothing
// to search (.scratch/picasso-annotations/, ticket 02).
//
// Nothing is written into the document until the card closes, as one undo
// entry — and a create is folded into it, so Ctrl+Z undoes a whole note.

import type { Alignment, Annotation } from './model.ts'

/** The card open on one annotation. A value the store replaces, never writes into. */
export interface NoteSession {
  readonly id: string
  /** What is in the text field now. */
  readonly text: string
  readonly align: Alignment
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
  | { kind: 'enter' }
  | { kind: 'escape' }

export type NoteOutcome = 'stay' | 'commit' | 'cancel'

export function openNote(note: Annotation, created = false): NoteSession {
  return { id: note.id, text: note.text, align: note.align ?? 'left', created }
}

export function pressNote(session: NoteSession, key: NotePress): { session: NoteSession; outcome: NoteOutcome } {
  switch (key.kind) {
    case 'text': return { session: { ...session, text: key.value }, outcome: 'stay' }
    case 'align': return { session: { ...session, align: key.value }, outcome: 'stay' }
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
