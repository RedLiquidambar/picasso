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

import type { Activity, PlanningDoc } from './model.ts'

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
  /** The Category a chosen name suggestion carries, to be written with the
   *  name: a string, or null for a pair with no Category (which clears it).
   *  Undefined = no suggestion was chosen, and no Category is touched
   *  (notes 159). */
  readonly categoryId: string | null | undefined
  /** The name suggestions on offer. null = closed; [] = OPEN AND EMPTY, the
   *  distinction a refusal is built on (notes 191) — and one a list that
   *  vanishes on a bad search cannot make. */
  readonly suggestions: readonly Suggestion[] | null
  /** -1 = nothing highlighted: nothing is ever accepted on its own (notes
   *  150). */
  readonly highlighted: number
}

/** A name already in the planning, with the Category it was given there. One
 *  row per distinct (label, Category) pair (notes 158). */
export interface Suggestion {
  readonly label: string
  readonly categoryId: string | null
  /** The Category's colour, for the row's chip. */
  readonly color: string | null
}

/** How many rows a list shows at most; the room on screen caps it too, and
 *  that half is the adapter's. */
export const LIST_ROWS = 8

/** Lowercase, accents stripped: `equipe` finds « Équipe ». */
const fold = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** How well `query` matches `text`: 0 a prefix of the text, 1 a prefix of one
 *  of its words, 2 the acronym of its words, 3 a fragment; null for none. No
 *  fuzzy matching — `Sorti` must not find « Sport de Camp » (notes 160). */
function rank(text: string, query: string): number | null {
  const t = fold(text)
  const q = fold(query).trim()
  if (q === '') return 0
  const words = t.split(/[^\p{L}\p{N}]+/u).filter((w) => w !== '')
  if (t.startsWith(q)) return 0
  if (words.some((w) => w.startsWith(q))) return 1
  if (words.map((w) => w[0]).join('').startsWith(q)) return 2
  if (t.includes(q)) return 3
  return null
}

/** The names `query` finds: by rank, then alphabetically — plain alphabetical
 *  on an empty query. Unnamed activities offer nothing. */
export function suggestNames(doc: PlanningDoc, query: string): Suggestion[] {
  const seen = new Map<string, Suggestion>()
  for (const a of doc.activities) {
    if (a.label === '') continue
    const key = `${a.categoryId ?? ''}\u0000${a.label}`
    if (seen.has(key)) continue
    const color = doc.categories.find((c) => c.id === a.categoryId)?.color ?? null
    seen.set(key, { label: a.label, categoryId: a.categoryId ?? null, color })
  }
  return [...seen.values()]
    .map((s) => ({ s, r: rank(s.label, query) }))
    .filter((x): x is { s: Suggestion; r: number } => x.r !== null)
    .sort((x, y) => x.r - y.r || x.s.label.localeCompare(y.s.label, 'fr') || (x.s.categoryId ?? '').localeCompare(y.s.categoryId ?? ''))
    .map((x) => x.s)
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
    categoryId: undefined,
    suggestions: null,
    highlighted: -1,
  }
}

/** The session after `press`, and what the store should do about it. */
export function press(
  doc: PlanningDoc,
  session: EditorSession,
  key: EditorPress,
): { session: EditorSession; outcome: EditorOutcome } {
  const stay = (next: EditorSession) => ({ session: next, outcome: 'stay' as const })
  const open = session.suggestions !== null && session.suggestions.length > 0
  /** The row `→` or `Enter` would take, if any. */
  const chosen = (): Suggestion | undefined => session.suggestions?.[session.highlighted]
  const take = (suggestion: Suggestion): EditorSession => ({
    ...session,
    draft: { ...session.draft, label: suggestion.label },
    touched: new Set(session.touched).add('label'),
    // always overwrites the Category, never the duration (notes 159)
    categoryId: suggestion.categoryId,
    suggestions: null,
    highlighted: -1,
  })
  switch (key.kind) {
    case 'text':
      return stay({
        ...session,
        draft: { ...session.draft, label: key.value },
        touched: new Set(session.touched).add('label'),
        // typing again un-chooses: the text is no longer that pair
        categoryId: undefined,
        // opens with the first keystroke and closes when the field empties
        suggestions: key.value === '' ? null : suggestNames(doc, key.value),
        highlighted: -1,
      })
    case 'move': {
      if (!open || session.suggestions === null) return stay(session)
      const n = session.suggestions.length
      const from = session.highlighted
      return stay({ ...session, highlighted: from < 0 ? (key.step > 0 ? 0 : n - 1) : (from + key.step + n) % n })
    }
    case 'complete': {
      if (!open || session.suggestions === null) return stay(session)
      return stay(take(chosen() ?? session.suggestions[0]))
    }
    // two-stage, like Escape: with the list open it chooses (or, with nothing
    // highlighted, only closes it); with it closed it validates (notes 180)
    case 'enter': {
      if (!open) return { session, outcome: 'commit' }
      const row = chosen()
      return stay(row === undefined ? { ...session, suggestions: null, highlighted: -1 } : take(row))
    }
    case 'escape':
      return open ? stay({ ...session, suggestions: null, highlighted: -1 }) : { session, outcome: 'cancel' }
    // one field, so Tab wraps onto itself
    case 'field':
      return stay(session)
  }
}

/** The label the session would write, or null when it writes none: an
 *  untouched field writes nothing, whatever it shows. */
export function labelToWrite(session: EditorSession): string | null {
  return session.touched.has('label') ? session.draft.label : null
}
