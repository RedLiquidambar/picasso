// SPDX-License-Identifier: MIT
// The activity card's rules: what a key means to it, and what it would
// write. The card is to this module what the drag is to `drag.ts` — all the
// rules as functions over a session VALUE, no state of its own and no DOM
// (spec: .scratch/picasso-activity-editor/, "Where the session lives").
//
// `store.ts` owns the session, the snapshot it will undo to and the single
// undo entry; `main.ts` turns physical keys into the intentions below and
// paints. Four fields: the name, which is free text, and three reference rows
// (Responsible, Category, Team) whose text only ever SELECTS an entry — or
// names one to mint, for a Responsible and a Team. A minted entry is written
// with the rest on commit, so abandoning a session leaves nothing behind.

import type { Activity, PlanningDoc, Responsible } from './model.ts'

export type EditorField = 'label' | 'responsible' | 'category' | 'team'

/** The Tab cycle, in the order the card shows its rows (notes 145). */
export const FIELDS: readonly EditorField[] = ['label', 'category', 'responsible', 'team']

type ReferenceField = Exclude<EditorField, 'label'>

/** What a reference row will write: an id, null to clear, a name to mint
 *  (Responsible and Team only), or undefined for no change. */
export type Choice = string | null | { readonly create: string } | undefined

export interface EditorSession {
  readonly activityIds: readonly string[]
  /** Opened by a create: Escape removes the activity too (notes 151). */
  readonly created: boolean
  readonly field: EditorField
  /** What each field shows. */
  readonly draft: Readonly<Record<EditorField, string>>
  /** What each field showed on open, for a reference row to fall back to. */
  readonly initial: Readonly<Record<EditorField, string>>
  /** The activities disagree about this field: show `—` and write nothing
   *  unless it is touched (notes 162). */
  readonly mixed: Readonly<Record<EditorField, boolean>>
  readonly touched: ReadonlySet<EditorField>
  /** The Category a chosen name suggestion or the Category row carries, to be
   *  written with the name: a string, or null for none (which clears it).
   *  Undefined = nothing chosen, and no Category is touched (notes 159). */
  readonly categoryId: string | null | undefined
  /** `categoryId` came from a name pick, so typing in the name again takes it
   *  back; one chosen on the Category row stays. */
  readonly categoryFromName: boolean
  readonly responsible: Choice
  readonly team: Choice
  /** The rows on offer. null = closed; [] = OPEN AND EMPTY, the distinction
   *  a refusal is built on (notes 191) — and one a list that vanishes on a
   *  bad search cannot make. */
  readonly suggestions: readonly Row[] | null
  /** -1 = nothing highlighted: nothing is ever accepted on its own (notes
   *  150), a lone match on a reference row apart (notes 192). */
  readonly highlighted: number
  /** Enter or Tab was just refused: a reference row's search found nothing
   *  (notes 191, 198). The next keystroke clears it. */
  readonly refused: boolean
}

/** A name already in the planning, with the Category it was given there. One
 *  row per distinct (label, Category) pair (notes 158). */
export interface Suggestion {
  readonly label: string
  readonly categoryId: string | null
  /** The Category's colour, for the row's chip. */
  readonly color: string | null
}

/** A row of a reference list. `clear` is the « aucune … » row, on an empty
 *  query only; `create` mints what was typed, for a Responsible or a Team. */
export interface Entry {
  readonly kind: 'entry' | 'clear' | 'create'
  readonly id: string | null
  readonly label: string
  /** A Category's colour; nothing else has one (notes 193). */
  readonly color: string | null
}

export type Row = Suggestion | Entry

const isEntry = (row: Row): row is Entry => 'kind' in row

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

/** How a Responsible reads in a list and in its field: the name written out
 *  in full, never the initials — those are only searched (see `entriesOf`).
 *  A Responsible with no name has only its abbreviation to show. */
const responsibleLabel = (r: Responsible): string => r.name === '' ? r.abbrev : r.name

/** Every entry of a reference field, with the short key that ranks first
 *  when it is a prefix of the query: a Category's `prefix`, a Responsible's
 *  `abbrev`. A team of leaders is just its own entry — its members are never
 *  searched (notes 160). */
function entriesOf(doc: PlanningDoc, field: ReferenceField): { entry: Entry; key: string; name: string }[] {
  const make = (id: string, label: string, color: string | null, key: string, name: string) =>
    ({ entry: { kind: 'entry', id, label, color } as Entry, key, name })
  if (field === 'category') return doc.categories.map((c) => make(c.id, c.name, c.color, c.prefix ?? '', c.name))
  if (field === 'responsible') return doc.responsibles.map((r) => make(r.id, responsibleLabel(r), null, r.abbrev, r.name))
  return doc.teams.map((x) => make(x.id, x.name, null, '', x.name))
}

/** The real entries `query` finds, by rank then alphabetically. */
export function suggestReferences(doc: PlanningDoc, field: ReferenceField, query: string): Entry[] {
  const q = fold(query).trim()
  return entriesOf(doc, field)
    .map((x) => ({ x, r: q !== '' && x.key !== '' && fold(x.key).startsWith(q) ? 0 : rank(x.name, query) }))
    .filter((m): m is { x: ReturnType<typeof entriesOf>[number]; r: number } => m.r !== null)
    .sort((a, b) => a.r - b.r || a.x.entry.label.localeCompare(b.x.entry.label, 'fr'))
    .map((m) => m.x.entry)
}

/** The whole list for a reference field's text: the « aucune … » row first on
 *  an empty query and ONLY then (it was stealing the lone-match rule by
 *  matching through its own words, notes 192); a « créer … » row when nothing
 *  matches a Responsible or a Team — never a Category (notes 161). */
function referenceRows(doc: PlanningDoc, field: ReferenceField, text: string): Entry[] {
  const found = suggestReferences(doc, field, text)
  if (text.trim() === '') return [{ kind: 'clear', id: null, label: '', color: null }, ...found]
  if (found.length === 0 && field !== 'category') return [{ kind: 'create', id: null, label: text.trim(), color: null }]
  return found
}

/** What a Responsible typed into the card becomes: a short text (three
 *  letters or fewer) is initials, a longer one is a name — which is how
 *  people write them. */
export function newResponsible(text: string): { abbrev: string; name: string } {
  const typed = text.trim()
  return [...typed].length > 3 ? { abbrev: '', name: typed } : { abbrev: typed, name: '' }
}

/** What a key means to the card. The adapter holds one switch on
 *  `event.key` and nothing more; every rule is behind `press`. */
export type EditorPress =
  | { kind: 'text'; value: string }
  | { kind: 'move'; step: 1 | -1 }        // ↑ ↓
  | { kind: 'complete' }                   // →
  | { kind: 'field'; step: 1 | -1 }        // Tab / Shift+Tab
  | { kind: 'focus'; field: EditorField; open?: boolean }  // a click into a field; `open` shows its whole list
  | { kind: 'pick'; index: number }        // a click on a row of the list
  | { kind: 'enter'; chain?: 1 | -1 }      // Enter / Ctrl+Enter / Shift+Enter
  | { kind: 'escape' }

/** What a press asks of the store: keep going, write the session and close
 *  it, or put everything back and close it. */
export type EditorOutcome = 'stay' | 'commit' | 'cancel'

/** The text a reference field shows for what it will write. */
function textOf(doc: PlanningDoc, session: EditorSession, field: ReferenceField): string {
  const choice = choiceOf(session, field)
  if (choice === undefined) return session.initial[field]
  if (choice === null) return ''
  if (typeof choice === 'object') return choice.create
  return entriesOf(doc, field).find((x) => x.entry.id === choice)?.entry.label ?? ''
}

export function choiceOf(session: EditorSession, field: ReferenceField): Choice {
  return field === 'category' ? session.categoryId : session[field]
}

function withChoice(session: EditorSession, field: ReferenceField, choice: Choice): EditorSession {
  return field === 'category'
    ? { ...session, categoryId: choice as string | null | undefined }
    : { ...session, [field]: choice }
}

/** A session over `activities` (at least one). */
export function openSession(doc: PlanningDoc, activities: readonly Activity[], created = false): EditorSession {
  const mixedOf = (value: (a: Activity) => string | undefined) => new Set(activities.map(value)).size > 1
  // a list is one value to the card until ticket 02 gives it rows: the same
  // set of ids, however ordered, is the same value
  const setOf = (ids: readonly string[] | undefined) => ids === undefined ? undefined : [...ids].sort().join('\n')
  const label = (f: ReferenceField, ids: string | readonly string[] | undefined) =>
    [ids ?? []].flat().map((id) => entriesOf(doc, f).find((x) => x.entry.id === id)?.entry.label ?? '').join(', ')
  const mixed = {
    label: mixedOf((a) => a.label),
    responsible: mixedOf((a) => setOf(a.responsibleIds)),
    category: mixedOf((a) => a.categoryId),
    team: mixedOf((a) => setOf(a.teamIds)),
  }
  const [first] = activities
  const draft = {
    label: mixed.label ? '' : first.label,
    responsible: mixed.responsible ? '' : label('responsible', first.responsibleIds),
    category: mixed.category ? '' : label('category', first.categoryId),
    team: mixed.team ? '' : label('team', first.teamIds),
  }
  return {
    activityIds: activities.map((a) => a.id),
    created,
    field: 'label',
    draft,
    initial: draft,
    mixed,
    touched: new Set(),
    categoryId: undefined,
    categoryFromName: false,
    responsible: undefined,
    team: undefined,
    suggestions: null,
    highlighted: -1,
    refused: false,
  }
}

/** The session after `press`, and what the store should do about it. */
export function press(
  doc: PlanningDoc,
  session: EditorSession,
  key: EditorPress,
): { session: EditorSession; outcome: EditorOutcome } {
  const stay = (next: EditorSession) => ({ session: next, outcome: 'stay' as const })
  const field = session.field
  const reference = field !== 'label'
  /** A reference list is open even when empty — that is its refusal. The name's
   *  is open only with rows: free text matching nothing is normal. */
  const open = session.suggestions !== null && (session.suggestions.length > 0 || reference)
  /** The row `→` or `Enter` would take, if any. */
  const chosen = (): Row | undefined => session.suggestions?.[session.highlighted]
  // any key but a refused one clears a refusal
  const base: EditorSession = { ...session, refused: false }
  const closed = (s: EditorSession): EditorSession => ({ ...s, suggestions: null, highlighted: -1 })
  const touch = (s: EditorSession): EditorSession => ({ ...s, touched: new Set(s.touched).add(field) })

  /** Close the list on a reference field, putting its text back to what it
   *  will write: nothing was chosen, so nothing typed survives. */
  const revert = (s: EditorSession): EditorSession => {
    const next = closed(s)
    return reference ? { ...next, draft: { ...next.draft, [field]: textOf(doc, next, field) } } : next
  }

  const take = (row: Row): EditorSession => {
    if (isEntry(row)) {
      const choice: Choice = row.kind === 'clear' ? null : row.kind === 'create' ? { create: row.label } : row.id
      const next = withChoice({ ...base, categoryFromName: field === 'category' ? false : base.categoryFromName }, field as ReferenceField, choice)
      return closed(touch({ ...next, draft: { ...next.draft, [field]: row.kind === 'clear' ? '' : row.label } }))
    }
    // a name: always overwrites the Category, never the duration (notes 159)
    return closed({
      ...base,
      draft: { ...base.draft, label: row.label, category: doc.categories.find((c) => c.id === row.categoryId)?.name ?? '' },
      touched: new Set(base.touched).add('label'),
      categoryId: row.categoryId,
      categoryFromName: true,
    })
  }

  /** What Tab and Enter do to a reference field's open list: the row it
   *  settles on — the highlighted one, else the FIRST real entry of the
   *  search (the hand that typed `Re` and pressed Enter meant « Repas »), else
   *  the « créer … » row of a Responsible or a Team that matches nothing — or
   *  a refusal when there is nothing at all, a Category that does not exist. */
  const settle = (): Row | 'refuse' => {
    const rows = session.suggestions ?? []
    if (rows.length === 0) return 'refuse'
    const row = chosen()
    if (row !== undefined) return row
    // an emptied field, left, is a cleared one: the « aucune … » row leads
    if (session.draft[field].trim() === '') return rows[0]
    return rows.find((r) => isEntry(r) && r.kind === 'entry') ?? rows[0]
  }
  const refuse = () => stay({ ...session, refused: true })
  const walk = (s: EditorSession, step: number): EditorSession =>
    ({ ...closed(s), field: FIELDS[(FIELDS.indexOf(s.field) + step + FIELDS.length) % FIELDS.length] })

  switch (key.kind) {
    case 'text': {
      const value = key.value
      if (!reference) {
        // typing again un-chooses a name pick: the text is no longer that pair
        const unchoose = base.categoryFromName
        return stay(touch({
          ...base,
          draft: { ...base.draft, label: value, ...(unchoose ? { category: base.initial.category } : {}) },
          categoryId: unchoose ? undefined : base.categoryId,
          categoryFromName: false,
          // opens with the first keystroke and closes when the field empties
          suggestions: value.trim() === '' ? null : suggestNames(doc, value),
          highlighted: -1,
        }))
      }
      // the list of a reference row stays open on an empty field too: the
      // « aucune … » row is how a value is taken away. Typing chooses nothing:
      // Escape puts the field back, and an emptied field is cleared only when
      // the hand leaves it (see `settle`)
      return stay(touch({
        ...base,
        draft: { ...base.draft, [field]: value },
        suggestions: referenceRows(doc, field, value),
        highlighted: -1,
      }))
    }
    case 'move': {
      if (!open || session.suggestions === null || session.suggestions.length === 0) return stay(session)
      const n = session.suggestions.length
      const from = session.highlighted
      return stay({ ...session, highlighted: from < 0 ? (key.step > 0 ? 0 : n - 1) : (from + key.step + n) % n })
    }
    case 'complete': {
      if (!open || session.suggestions === null || session.suggestions.length === 0) return stay(session)
      // → on a reference row's empty query takes nothing on its own: the first
      // entry would be arbitrary and « aucune … » has to be highlighted
      const row = chosen() ?? (reference && session.draft[field].trim() === '' ? undefined : session.suggestions[0])
      return stay(row === undefined ? session : take(row))
    }
    // two-stage, like Escape: with the list open it chooses (or, with nothing
    // to choose, only closes it); with it closed it validates (notes 180)
    case 'enter': {
      if (!open) return { session: base, outcome: 'commit' }
      // a chain is a power key and stays one-shot: it takes the row the plain
      // Enter would, then validates (a refusal still refuses)
      const chained = (s: EditorSession) => (key.chain === undefined ? stay(s) : { session: s, outcome: 'commit' as const })
      if (!reference) {
        const row = chosen()
        return chained(row === undefined ? closed(base) : take(row))
      }
      const settled = settle()
      if (settled === 'refuse') return refuse()
      return chained(take(settled))
    }
    case 'escape':
      return open ? stay(revert(base)) : { session: base, outcome: 'cancel' }
    // Tab takes what Enter would, and moves on; it refuses where Enter does
    // (notes 198)
    case 'field': {
      if (!open) return stay(walk(base, key.step))
      if (!reference) {
        const row = chosen()
        return stay(walk(row === undefined ? closed(base) : take(row), key.step))
      }
      const settled = settle()
      if (settled === 'refuse') return refuse()
      return stay(walk(take(settled), key.step))
    }
    // a click on a row takes it, as Enter on the highlighted one would, and
    // leaves the hand where it is
    case 'pick': {
      const row = session.suggestions?.[key.index]
      return stay(row === undefined ? session : take(row))
    }
    // the pointer went to another field: leave this one as Tab would, except
    // that a click cannot be refused
    case 'focus': {
      // a click into a reference field shows what it can hold, whole; Tab
      // moves the focus and shows nothing, and so does the focus event that
      // follows a click (`open` is what tells them apart)
      const showing = (s: EditorSession): EditorSession => key.open === true && key.field !== 'label'
        ? { ...s, suggestions: referenceRows(doc, key.field, ''), highlighted: -1 }
        : s
      if (key.field === field) return stay(open || !key.open ? session : showing(session))
      const settled = open && reference ? settle() : undefined
      const left = settled === undefined || settled === 'refuse' ? revert(base) : take(settled)
      return stay(showing({ ...left, field: key.field }))
    }
  }
}

/** The label the session would write, or null when it writes none: an
 *  untouched field writes nothing, whatever it shows. */
export function labelToWrite(session: EditorSession): string | null {
  return session.touched.has('label') ? session.draft.label : null
}
