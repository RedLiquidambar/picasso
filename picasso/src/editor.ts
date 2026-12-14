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

/** The two reference fields that hold SEVERAL entries, one row each, with a
 *  blank row at the end (notes 205). Category holds one. */
export type ListField = 'responsible' | 'team'

export const isList = (field: EditorField): field is ListField => field === 'responsible' || field === 'team'

/** One row of a list field: the id of an entry that exists, or the name of one
 *  to mint when the session is written. */
export type Item = string | { readonly create: string }

export interface EditorSession {
  readonly activityIds: readonly string[]
  /** Subjects another person has deleted since the card opened (sync, ticket
   *  02): the card stays open and says so, and writes nothing to them. Absent
   *  = none. */
  readonly removed?: readonly string[]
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
  /** What each list field will write, in order — meaningful once the field is
   *  touched. A list changes the touch only by actually changing (notes 210). */
  readonly lists: Readonly<Record<ListField, readonly Item[]>>
  /** The row each list field is on; the length of its list is the blank row
   *  (notes 221). */
  readonly rows: Readonly<Record<ListField, number>>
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
 *  query only and never for a list field (notes 211); `create` mints what was
 *  typed, for a Responsible or a Team. */
export interface Entry {
  readonly kind: 'entry' | 'clear' | 'create' | 'alias'
  readonly id: string | null
  readonly label: string
  /** A Category's colour; nothing else has one (notes 193). */
  readonly color: string | null
  /** A team of leaders, listed after the people with a rule between. */
  readonly team?: true
}

export type Row = Suggestion | Entry

/** The Category list's one fixed row that is not a Category: « Text →
 *  annotation ». Choosing it turns the activity into an Annotation when the
 *  card is written; its id is a sentinel no Category can have. */
export const TEXT_ALIAS = '\u0000text-alias'
export const TEXT_ALIAS_LABEL = 'Text → annotation'
const ALIAS_ROW: Entry = { kind: 'alias', id: TEXT_ALIAS, label: TEXT_ALIAS_LABEL, color: null }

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
  const make = (id: string, label: string, color: string | null, key: string, name: string, team = false) =>
    ({ entry: { kind: 'entry', id, label, color, ...(team ? { team: true } : {}) } as Entry, key, name })
  if (field === 'category') return doc.categories.map((c) => make(c.id, c.name, c.color, c.prefix ?? '', c.name))
  if (field === 'responsible') return doc.responsibles.map((r) => make(r.id, responsibleLabel(r), null, r.abbrev, r.name, r.isTeam === true))
  return doc.teams.map((x) => make(x.id, x.name, null, '', x.name))
}

/** The real entries `query` finds, by rank then alphabetically. */
export function suggestReferences(doc: PlanningDoc, field: ReferenceField, query: string): Entry[] {
  const q = fold(query).trim()
  const ranked = entriesOf(doc, field)
    .map((x) => ({ x, r: q !== '' && x.key !== '' && fold(x.key).startsWith(q) ? 0 : rank(x.name, query) }))
    .filter((m): m is { x: ReturnType<typeof entriesOf>[number]; r: number } => m.r !== null)
    .sort((a, b) => a.r - b.r || a.x.entry.label.localeCompare(b.x.entry.label, 'fr'))
    .map((m) => m.x.entry)
  // the teams of leaders come after the people, whatever their rank (the card
  // draws a rule between)
  return field === 'responsible' ? [...ranked.filter((e) => e.team !== true), ...ranked.filter((e) => e.team === true)] : ranked
}

/** The whole list for a reference field's text: the « aucune … » row first on
 *  an empty query and ONLY then (it was stealing the lone-match rule by
 *  matching through its own words, notes 192); a « créer … » row when nothing
 *  matches a Responsible or a Team — never a Category (notes 161). */
function referenceRows(doc: PlanningDoc, session: EditorSession, field: ReferenceField, text: string): Entry[] {
  const found = suggestReferences(doc, field, text)
  if (!isList(field)) {
    // the alias closes a Category list, where « Texte » used to be one of its rows
    const alias = field === 'category' && [TEXT_ALIAS_LABEL, 'Texte'].some((name) => rank(name, text) !== null) ? [ALIAS_ROW] : []
    if (text.trim() === '') return [{ kind: 'clear', id: null, label: '', color: null }, ...found, ...alias]
    if (found.length === 0 && field !== 'category') return [{ kind: 'create', id: null, label: text.trim(), color: null }]
    return [...found, ...alias]
  }
  // what the Activity already has is on screen in the rows: not offered again
  // (notes 209). The row being edited does not count against itself.
  const others = session.lists[field].filter((_, i) => i !== session.rows[field])
  const offered = found.filter((e) => !others.includes(e.id!))
  if (text.trim() === '' || offered.length > 0) return offered
  // nothing left to offer: either a new name, or the name of someone already
  // there — which would mint a second one, so it refuses by offering nothing
  const typed = fold(text).trim()
  const names = others.flatMap((item) => typeof item !== 'string' ? [item.create] : entryNames(doc, field, item))
  if (names.some((n) => fold(n).trim() === typed)) return []
  return [{ kind: 'create', id: null, label: text.trim(), color: null }]
}

/** Every way an entry is written: what it shows, its name, its initials. */
function entryNames(doc: PlanningDoc, field: ListField, id: string): string[] {
  if (field === 'team') return doc.teams.filter((x) => x.id === id).map((x) => x.name)
  return doc.responsibles.filter((r) => r.id === id).flatMap((r) => [responsibleLabel(r), r.name, r.abbrev]).filter((n) => n !== '')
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
  | { kind: 'focus'; field: EditorField; open?: boolean; row?: number | 'end' }  // a click into a field (a list field's row, or its blank 'end'); `open` shows its whole list
  | { kind: 'remove'; field?: ListField; row?: number }  // Delete on a row, or the ✕ of one
  | { kind: 'pick'; index: number }        // a click on a row of the list
  | { kind: 'enter'; chain?: 1 | -1 }      // Enter / Ctrl+Enter / Ctrl+Shift+Enter
  | { kind: 'escape' }

/** What a press asks of the store: keep going, write the session and close
 *  it, or put everything back and close it. */
export type EditorOutcome = 'stay' | 'commit' | 'cancel'

/** The text of a list field's row `row`: the entry's full name, or the name
 *  about to be minted; nothing on the blank row. */
function rowText(doc: PlanningDoc, items: readonly Item[], field: ListField, row: number): string {
  const item = items[row]
  if (item === undefined) return ''
  return typeof item !== 'string' ? item.create : entriesOf(doc, field).find((x) => x.entry.id === item)?.entry.label ?? ''
}

/** The text a reference field shows for what it will write. */
function textOf(doc: PlanningDoc, session: EditorSession, field: ReferenceField): string {
  if (isList(field)) return rowText(doc, session.lists[field], field, session.rows[field])
  const choice = session.categoryId
  if (choice === undefined) return session.initial[field]
  if (choice === null) return ''
  if (choice === TEXT_ALIAS) return TEXT_ALIAS_LABEL
  return entriesOf(doc, field).find((x) => x.entry.id === choice)?.entry.label ?? ''
}

/** A session over `activities` (at least one). */
export function openSession(doc: PlanningDoc, activities: readonly Activity[], created = false): EditorSession {
  const mixedOf = (value: (a: Activity) => string | undefined) => new Set(activities.map(value)).size > 1
  // two Activities holding the same ids in another order do not disagree
  const setOf = (ids: readonly string[] | undefined) => ids === undefined ? undefined : [...ids].sort().join('\n')
  const mixed = {
    label: mixedOf((a) => a.label),
    responsible: mixedOf((a) => setOf(a.responsibleIds)),
    category: mixedOf((a) => a.categoryId),
    team: mixedOf((a) => setOf(a.teamIds)),
  }
  const [first] = activities
  // a field the Activities disagree about starts empty, showing `—`
  const lists = {
    responsible: mixed.responsible ? [] : first.responsibleIds ?? [],
    team: mixed.team ? [] : first.teamIds ?? [],
  }
  const categoryLabel = first.categoryId === undefined ? '' : entriesOf(doc, 'category').find((x) => x.entry.id === first.categoryId)?.entry.label ?? ''
  const base = {
    activityIds: activities.map((a) => a.id),
    created,
    field: 'label' as const,
    mixed,
    touched: new Set<EditorField>(),
    categoryId: undefined,
    categoryFromName: false,
    lists,
    rows: { responsible: 0, team: 0 },
    suggestions: null,
    highlighted: -1,
    refused: false,
  }
  const draft = {
    label: mixed.label ? '' : first.label,
    responsible: rowText(doc, lists.responsible, 'responsible', 0),
    category: mixed.category ? '' : categoryLabel,
    team: rowText(doc, lists.team, 'team', 0),
  }
  return { ...base, draft, initial: draft }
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
  const lf = isList(field) ? field : null
  /** A reference list is open even when empty — that is its refusal. The name's
   *  is open only with rows: free text matching nothing is normal. */
  const open = session.suggestions !== null && (session.suggestions.length > 0 || reference)
  /** The row `→` or `Enter` would take, if any. */
  const chosen = (): Row | undefined => session.suggestions?.[session.highlighted]
  // any key but a refused one clears a refusal
  const base: EditorSession = { ...session, refused: false }
  const closed = (s: EditorSession): EditorSession => ({ ...s, suggestions: null, highlighted: -1 })
  const touch = (s: EditorSession, which: EditorField = field): EditorSession => ({ ...s, touched: new Set(s.touched).add(which) })
  /** `s` with the list field `f` holding `items` and on `row`, its text to match. */
  const withList = (s: EditorSession, f: ListField, items: readonly Item[], row: number): EditorSession => ({
    ...s,
    lists: { ...s.lists, [f]: items },
    rows: { ...s.rows, [f]: row },
    draft: { ...s.draft, [f]: rowText(doc, items, f, row) },
  })
  /** `s` arriving on `target`: a list field starts on a row, with its text. */
  const arrive = (s: EditorSession, target: EditorField, row: number | 'end' = 0): EditorSession => {
    if (!isList(target)) return { ...s, field: target }
    const at = row === 'end' ? s.lists[target].length : Math.min(row, s.lists[target].length)
    return withList({ ...s, field: target }, target, s.lists[target], at)
  }

  /** Close the list on a reference field, putting its text back to what it
   *  will write: nothing was chosen, so nothing typed survives. */
  const revert = (s: EditorSession): EditorSession => {
    const next = closed(s)
    return reference ? { ...next, draft: { ...next.draft, [field]: textOf(doc, next, field) } } : next
  }

  const take = (row: Row): EditorSession => {
    if (lf !== null && isEntry(row) && row.kind !== 'clear') {
      // a row of the list: it replaces the entry on the row being edited, or
      // joins the end from the blank one — which then moves on to a new blank
      const item: Item = row.kind === 'create' ? { create: row.label } : row.id!
      const items = base.lists[lf]
      const at = base.rows[lf]
      return closed(touch(at < items.length
        ? withList(base, lf, items.map((x, i) => (i === at ? item : x)), at)
        : withList(base, lf, [...items, item], items.length + 1)))
    }
    if (isEntry(row)) {
      // a Category: its id, or null for « aucune catégorie »
      const next = { ...base, categoryFromName: false, categoryId: row.kind === 'clear' ? null : row.id }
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
  const settle = (): Row | 'refuse' | 'none' => {
    const rows = session.suggestions ?? []
    if (rows.length === 0) return 'refuse'
    const row = chosen()
    if (row !== undefined) return row
    // a row of a list that was not typed on is left alone — opened by a click,
    // it must not be replaced by the first of the list — and so is an emptied
    // one: removing is Delete's job
    if (lf !== null && (session.draft[field].trim() === '' || session.draft[field] === rowText(doc, session.lists[lf], lf, session.rows[lf]))) return 'none'
    // an emptied field, left, is a cleared one: the « aucune … » row leads
    if (session.draft[field].trim() === '') return rows[0]
    return rows.find((r) => isEntry(r) && r.kind === 'entry') ?? rows[0]
  }
  const refuse = () => stay({ ...session, refused: true })
  const walk = (s: EditorSession, step: number): EditorSession =>
    arrive(closed(s), FIELDS[(FIELDS.indexOf(s.field) + step + FIELDS.length) % FIELDS.length])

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
      const typed = { ...base, draft: { ...base.draft, [field]: value }, highlighted: -1 }
      // typing on a list's row chooses nothing, so it touches nothing: only a
      // row taken or removed makes the list the card's to write
      return stay({ ...(lf === null ? touch(typed) : typed), suggestions: referenceRows(doc, typed, field, value) })
    }
    case 'move': {
      // closed, a list field's arrows walk its rows and wrap through the
      // blank one; open, they walk the list as everywhere (notes 208)
      if (lf !== null && (!open || session.suggestions === null || session.suggestions.length === 0)) {
        const n = session.lists[lf].length + 1
        const at = (session.rows[lf] + key.step + n) % n
        return stay(arrive(closed(base), lf, at))
      }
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
      return chained(settled === 'none' ? revert(base) : take(settled))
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
      return stay(walk(settled === 'none' ? revert(base) : take(settled), key.step))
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
        ? { ...s, suggestions: referenceRows(doc, s, key.field, ''), highlighted: -1 }
        : s
      // another row of the same list is another place to be, as a field is
      const elsewhere = lf !== null && key.field === field && key.row !== undefined
        && (key.row === 'end' ? session.rows[lf] < session.lists[lf].length : key.row !== session.rows[lf])
      if (key.field === field && !elsewhere) return stay(open || !key.open ? session : showing(session))
      const settled = open && reference ? settle() : undefined
      const left = settled === undefined || settled === 'refuse' || settled === 'none' ? revert(base) : take(settled)
      return stay(showing(arrive(left, key.field, key.row)))
    }
    // Delete on a row, or its ✕: the entry goes, and the row after it takes
    // its place. Nothing on the blank row, and nothing from the list's own
    // text (the adapter only sends this with the list closed)
    case 'remove': {
      const target = key.field ?? lf
      if (target === null) return stay(session)
      const at = key.row ?? session.rows[target]
      const items = session.lists[target]
      if (at >= items.length || (key.row === undefined && open)) return stay(session)
      const left = target === field ? closed(base) : revert(base)
      const removed = withList({ ...left, field: target }, target, items.filter((_, i) => i !== at), at)
      return stay(touch(removed, target))
    }
  }
}

/** The label the session would write, or null when it writes none: an
 *  untouched field writes nothing, whatever it shows. */
export function labelToWrite(session: EditorSession): string | null {
  return session.touched.has('label') ? session.draft.label : null
}
