// SPDX-License-Identifier: MIT
// The activity card's rules: what a key means to it, and what it would
// write. The card is to this module what the drag is to `drag.ts` — all the
// rules as functions over a session VALUE, no state of its own and no DOM
// (spec: .scratch/picasso-activity-editor/, "Where the session lives").
//
// `store.ts` owns the session, the snapshot it will undo to and the single
// undo entry; `main.ts` turns physical keys into the intentions below and
// paints. This slice has one field, the name; the reference rows (Responsible,
// Category, Team) arrive as more `EditorField`s and more of `EditorSession`.

import type { Activity } from './model.ts'

export type EditorField = 'label'

export interface EditorSession {
  readonly activityIds: readonly string[]
  /** Opened by a create: Escape removes the activity too (notes 151). Not
   *  read yet — a created activity opening its card is its own ticket. */
  readonly created: boolean
  readonly field: EditorField
  /** What each field will write. */
  readonly draft: Readonly<Record<EditorField, string>>
  /** The activities disagree about this field: show `—` and write nothing
   *  unless it is touched (notes 162). */
  readonly mixed: Readonly<Record<EditorField, boolean>>
  readonly touched: ReadonlySet<EditorField>
}

/** What a key means to the card. The adapter holds one switch on
 *  `event.key` and nothing more; every rule is behind `press`. */
export type EditorPress =
  | { kind: 'text'; value: string }
  | { kind: 'move'; step: 1 | -1 }        // ↑ ↓
  | { kind: 'complete' }                   // →
  | { kind: 'field'; step: 1 | -1 }        // Tab / Shift+Tab
  | { kind: 'enter'; chain?: 1 | -1 }      // Enter / Ctrl+Enter / Shift+Enter
  | { kind: 'escape' }

/** What a press asks of the store: keep going, write the session and close
 *  it, or put everything back and close it. */
export type EditorOutcome = 'stay' | 'commit' | 'cancel'

/** A session over `activities` (at least one). */
export function openSession(activities: readonly Activity[], created = false): EditorSession {
  const labels = new Set(activities.map((a) => a.label))
  const mixed = labels.size > 1
  return {
    activityIds: activities.map((a) => a.id),
    created,
    field: 'label',
    draft: { label: mixed ? '' : activities[0].label },
    mixed: { label: mixed },
    touched: new Set(),
  }
}

/** The session after `press`, and what the store should do about it. */
export function press(session: EditorSession, key: EditorPress): { session: EditorSession; outcome: EditorOutcome } {
  switch (key.kind) {
    case 'text':
      return {
        session: { ...session, draft: { ...session.draft, label: key.value }, touched: new Set(session.touched).add('label') },
        outcome: 'stay',
      }
    case 'enter': return { session, outcome: 'commit' }
    case 'escape': return { session, outcome: 'cancel' }
    // one field, so Tab wraps onto itself; the arrows and → have no list to
    // work in yet
    case 'field':
    case 'move':
    case 'complete':
      return { session, outcome: 'stay' }
  }
}

/** The label the session would write, or null when it writes none: an
 *  untouched field writes nothing, whatever it shows. */
export function labelToWrite(session: EditorSession): string | null {
  return session.touched.has('label') ? session.draft.label : null
}
