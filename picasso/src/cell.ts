// SPDX-License-Identifier: MIT
// A header cell edited in place: what a key means to it, and what it would
// write. The cell is to this module what the card is to `editor.ts` — rules
// as functions over a session VALUE, no state and no DOM; `store.ts` owns the
// session and the single undo entry, `main.ts` paints it.
//
// A `text` field (and a Track's name) takes what is typed. A `responsible` or
// `team` field takes an id through the card's own search, `suggestReferences`:
// the text only ever SELECTS an entry — or names one to mint, written with
// the value when the cell commits, so abandoning leaves nothing behind.

import { lookup } from './board/lookup.ts'
import type { CellTarget } from './board/header.ts'
import { newResponsible, suggestReferences } from './editor.ts'
import type { Entry, Item } from './editor.ts'
import { addResponsible, addTeam, renameHeaderField, renameTrack, setDayFieldValue, setPlanningFieldValue, setTrackFieldValue } from './model.ts'
import type { FieldType, PlanningDoc } from './model.ts'

export interface CellSession {
  readonly target: CellTarget
  /** What the cell holds: free text, or the id of a Responsible or a Team. */
  readonly kind: FieldType
  /** What the cell shows. */
  readonly draft: string
  /** What it showed on open, for a reference cell to fall back to. */
  readonly initial: string
  /** A reference cell's choice: an id, a name to mint, null for none —
   *  undefined while nothing was chosen, and nothing is then written. */
  readonly choice: Item | null | undefined
  /** The rows on offer; null = closed. A reference cell's list opens on
   *  typing and stays open on an empty text, where « none » is how a value is
   *  taken away. A text cell has none. */
  readonly suggestions: readonly Entry[] | null
  /** -1 = nothing highlighted: nothing is accepted on its own. */
  readonly highlighted: number
}

/** What a key means to the cell. */
export type CellPress =
  | { kind: 'text'; value: string }
  | { kind: 'move'; step: 1 | -1 }   // ↑ ↓
  | { kind: 'tab'; step: 1 | -1 }
  | { kind: 'enter' }
  | { kind: 'escape' }
  | { kind: 'pick'; index: number }

/** What a press asks of the store: keep going, write the session and close
 *  it (and, for Tab, open the cell `walk` away), or put everything back. */
export interface CellOutcome {
  session: CellSession
  outcome: 'stay' | 'commit' | 'cancel'
  walk?: 1 | -1
}

/** The field type a target holds; a Track's name is text. Undefined when the
 *  planning no longer holds the field, the Day or the Track. */
function kindOf(doc: PlanningDoc, target: CellTarget): FieldType | undefined {
  switch (target.kind) {
    case 'day': {
      const field = doc.dayFields.find((f) => f.id === target.fieldId)
      return field !== undefined && doc.days.some((d) => d.id === target.dayId) ? field.type : undefined
    }
    case 'track-field': {
      const field = doc.trackFields.find((f) => f.id === target.fieldId)
      return field !== undefined && doc.days.some((d) => d.id === target.dayId)
        && doc.tracks.some((t) => t.id === target.trackId) ? field.type : undefined
    }
    case 'track': return doc.tracks.some((t) => t.id === target.trackId) ? 'text' : undefined
    case 'field-name': return [...doc.dayFields, ...doc.trackFields, ...doc.planningFields].some((f) => f.id === target.fieldId) ? 'text' : undefined
    case 'planning': return doc.planningFields.find((f) => f.id === target.fieldId)?.type
  }
}

/** The value the target holds now: text, an id, or undefined for none. */
function valueOf(doc: PlanningDoc, target: CellTarget): string | undefined {
  const own = <V>(map: Record<string, V>, key: string): V | undefined => (Object.hasOwn(map, key) ? map[key] : undefined)
  switch (target.kind) {
    case 'day': return own(doc.dayFields.find((f) => f.id === target.fieldId)!.content, target.dayId)
    case 'track-field': {
      const byTrack = own(doc.trackFields.find((f) => f.id === target.fieldId)!.content, target.dayId)
      return byTrack === undefined ? undefined : own(byTrack, target.trackId)
    }
    case 'track': return doc.tracks.find((t) => t.id === target.trackId)!.label
    case 'field-name': return [...doc.dayFields, ...doc.trackFields, ...doc.planningFields].find((f) => f.id === target.fieldId)!.name
    case 'planning': return doc.planningFields.find((f) => f.id === target.fieldId)!.content
  }
}

/** A session on `target`, or null when the planning holds no such cell. */
export function openCellSession(doc: PlanningDoc, target: CellTarget): CellSession | null {
  const kind = kindOf(doc, target)
  if (kind === undefined) return null
  const value = valueOf(doc, target)
  const shown = value === undefined ? '' : kind === 'text' ? value : lookup(doc).fieldText(kind, value, 'name')
  return { target, kind, draft: shown, initial: shown, choice: undefined, suggestions: null, highlighted: -1 }
}

/** The text a choice shows. */
function textOf(doc: PlanningDoc, session: CellSession): string {
  const { choice } = session
  if (choice === undefined) return session.initial
  if (choice === null) return ''
  return typeof choice === 'string' ? lookup(doc).fieldText(session.kind, choice, 'name') : choice.create
}

/** The choice a reference cell would write: the one made, or — when text was
 *  typed since — the one Tab would make from it: the « none » of an emptied
 *  text, the first real match, or the name to mint. A click away is a Tab that
 *  goes nowhere, and must not lose what was typed. */
function effectiveChoice(doc: PlanningDoc, session: CellSession): Item | null | undefined {
  if (session.kind === 'text' || session.draft === textOf(doc, session)) return session.choice
  if (session.draft.trim() === '') return null
  const [first] = suggestReferences(doc, session.kind, session.draft)
  return first?.id ?? { create: session.draft.trim() }
}

/** The rows for `text`: « none » then everything on an empty text; the real
 *  matches; or, for a name matching nothing, the one row that mints it. */
function rowsFor(doc: PlanningDoc, kind: 'responsible' | 'team', text: string): Entry[] {
  const found = suggestReferences(doc, kind, text)
  if (text.trim() === '') return [{ kind: 'clear', id: null, label: '', color: null }, ...found]
  return found.length > 0 ? found : [{ kind: 'create', id: null, label: text.trim(), color: null }]
}

/** The session after `press`, and what the store should do about it. */
export function pressCell(doc: PlanningDoc, session: CellSession, key: CellPress): CellOutcome {
  const stay = (next: CellSession): CellOutcome => ({ session: next, outcome: 'stay' })
  const reference = session.kind !== 'text'
  const rows = session.suggestions ?? []
  const open = session.suggestions !== null
  const closed = (s: CellSession): CellSession => ({ ...s, suggestions: null, highlighted: -1 })
  const revert = (s: CellSession): CellSession => ({ ...closed(s), draft: textOf(doc, s) })

  /** The row a click, Tab or Enter settles on: the highlighted one, else the
   *  « none » row of an emptied text, else the FIRST real entry — the hand
   *  that typed `so` and pressed Enter meant Soline — else the row that mints. */
  const settled = (): Entry | undefined => {
    const lit = rows[session.highlighted]
    if (lit !== undefined) return lit
    if (session.draft.trim() === '') return rows[0]
    return rows.find((r) => r.kind === 'entry') ?? rows[0]
  }
  const take = (row: Entry): CellSession => {
    const choice: Item | null = row.kind === 'clear' ? null : row.kind === 'create' ? { create: row.label } : row.id!
    return closed({ ...session, choice, draft: row.kind === 'clear' ? '' : row.label })
  }

  switch (key.kind) {
    case 'text': {
      const next = { ...session, draft: key.value, highlighted: -1 }
      return stay(reference ? { ...next, suggestions: rowsFor(doc, session.kind as 'responsible' | 'team', key.value) } : next)
    }
    case 'move': {
      if (rows.length === 0) return stay(session)
      const from = session.highlighted
      return stay({ ...session, highlighted: from < 0 ? (key.step > 0 ? 0 : rows.length - 1) : (from + key.step + rows.length) % rows.length })
    }
    // two-stage, as the card's: with the list open it chooses; closed, it validates
    case 'enter': {
      if (!open) return { session, outcome: 'commit' }
      const row = settled()
      return stay(row === undefined ? revert(session) : take(row))
    }
    case 'tab': {
      const row = open ? settled() : undefined
      return { session: row === undefined ? closed(session) : take(row), outcome: 'commit', walk: key.step }
    }
    case 'escape':
      return open ? stay(revert(session)) : { session, outcome: 'cancel' }
    case 'pick': {
      const row = rows[key.index]
      return stay(row === undefined ? session : take(row))
    }
  }
}

/** The planning with the session written, or `doc` itself when it changes
 *  nothing — which is how the store knows a cell left alone costs no undo
 *  entry. A name to mint is minted here, so it arrives with the value. */
export function writeCell(doc: PlanningDoc, session: CellSession): PlanningDoc {
  const { target } = session
  if (kindOf(doc, target) === undefined) return doc
  const held = valueOf(doc, target)
  if (target.kind === 'track') return session.draft === held ? doc : renameTrack(doc, target.trackId, session.draft)
  // a row needs a name: an emptied one is left as it was
  if (target.kind === 'field-name') {
    const name = session.draft.trim()
    return name === '' || name === held ? doc : renameHeaderField(doc, target.fieldId, name)
  }
  let next = doc
  let value: string | null
  if (session.kind === 'text') {
    value = session.draft.trim() === '' ? null : session.draft.trim()
  } else {
    const choice = effectiveChoice(doc, session)
    if (choice === undefined) return doc
    if (choice === null) value = null
    else if (typeof choice === 'string') {
      // gone since (a restore): left alone rather than lost to the model's throw
      const known = (session.kind === 'responsible' ? doc.responsibles : doc.teams).some((e) => e.id === choice)
      if (!known) return doc
      value = choice
    } else if (session.kind === 'responsible') {
      next = addResponsible(next, newResponsible(choice.create))
      value = next.responsibles[next.responsibles.length - 1].id
    } else {
      next = addTeam(next, { name: choice.create })
      value = next.teams[next.teams.length - 1].id
    }
  }
  if (value === (held ?? null)) return doc
  if (target.kind === 'planning') return setPlanningFieldValue(next, target.fieldId, value)
  return target.kind === 'day'
    ? setDayFieldValue(next, target.fieldId, target.dayId, value)
    : setTrackFieldValue(next, target.fieldId, target.dayId, (target as { trackId: string }).trackId, value)
}
