// SPDX-License-Identifier: MIT
// What the Board shows for an id: a Responsible's abbreviation, a Team's
// name, a Category. Built once per layout, so a camp of a few hundred
// activities isn't a few hundred scans of each list.
//
// Every lookup answers undefined for an id nothing holds. validatePlanning
// reports a dangling reference in a hand-edited file; the Board's job is
// to keep drawing everything else.

import type { Category, FieldType, PlanningDoc, Responsible } from '../model.ts'

export interface Lookup {
  responsible: (id: string | null | undefined) => Responsible | undefined
  teamName: (id: string | null | undefined) => string | undefined
  category: (id: string | null | undefined) => Category | undefined
  /** A header field's stored value as text: a person by their
   *  abbreviation (the band's narrow cells) or full name (a block's room),
   *  a Team by its name, text as typed — '' when dangling or unset. */
  fieldText: (type: FieldType, value: string | null | undefined, person?: 'abbrev' | 'name') => string
}

/** A Map lookup that takes the `null`s a loaded file may hold. */
function finder<T>(entries: Iterable<[string, T]>): (id: string | null | undefined) => T | undefined {
  const map = new Map(entries)
  return (id) => (id == null ? undefined : map.get(id))
}

export function lookup(doc: PlanningDoc): Lookup {
  const responsible = finder(doc.responsibles.map((r): [string, Responsible] => [r.id, r]))
  const teamName = finder(doc.teams.map((t): [string, string] => [t.id, t.name]))
  const category = finder(doc.categories.map((c): [string, Category] => [c.id, c]))
  const fieldText: Lookup['fieldText'] = (type, value, person = 'abbrev') => {
    if (value == null) return ''
    switch (type) {
      case 'responsible': { const r = responsible(value); return r === undefined ? '' : r[person] || r.name }
      case 'team': return teamName(value) ?? ''
      default: return value
    }
  }
  return { responsible, teamName, category, fieldText }
}
