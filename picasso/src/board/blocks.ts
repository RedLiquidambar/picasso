// SPDX-License-Identifier: MIT
// The legend, responsibles and metadata blocks — what makes a picasso
// explain itself — each with the placement the DOCUMENT gives it, so every
// reader and every printout sees it where it was designed (spec:
// .scratch/picasso-board-render/, ticket 06).

import { blocksInOrder, resolveView } from '../model.ts'
import { categoryPrefix, responsibleUsage, responsiblesInOrder } from '../model.ts'
import type { BlockPlace, PlanningDoc, PrintOn } from '../model.ts'
import { inkOn } from './ink.ts'
import type { Ink } from './ink.ts'
import type { Lookup } from './lookup.ts'

export interface LegendEntry {
  name: string
  /** What its activities start with ("SC") — null when it has no prefix; a
   *  Category that does not number still carries it (editors notes 347). */
  prefix: string | null
  color: string
  ink: Ink
}

export interface TeamEntry {
  name: string
  /** How many activities it is on — present only when the document asks for
   *  the counts, as for the responsibles. */
  count: number | null
}

export interface ResponsibleEntry {
  abbrev: string
  name: string
  role: string | null
  /** How many activities it is on, directly — present only when the document
   *  asks for the counts, and then always, a zero included (editors notes 329–331). */
  count: number | null
  /** A team of leaders' members, by abbreviation — one level deep, as the
   *  model reads them. Empty for a person. */
  members: string[]
}

export interface MetadataEntry {
  /** The planning field this is — what a cell typed in place writes to. */
  fieldId: string
  name: string
  /** Empty for a field with no value yet: on screen it is still listed, since
   *  a value is typed where it is read; on paper it is left out. */
  text: string
}

interface Placed {
  place: BlockPlace
  printOn: PrintOn
}

export type BoardBlock =
  | Placed & { kind: 'legend'; entries: LegendEntry[] }
  | Placed & { kind: 'responsibles'; entries: ResponsibleEntry[] }
  | Placed & { kind: 'metadata'; entries: MetadataEntry[] }
  /** The planning's note, raw: the text a leader wrote, '' when none. */
  | Placed & { kind: 'notes'; text: string }
  /** The participant teams, in the order the document lists them. */
  | Placed & { kind: 'teams'; entries: TeamEntry[] }

/** Where the blocs are wanted: on the screen, or on paper. */
export type Surface = 'screen' | 'paper'

/**
 * The blocks to draw, panel by panel in the order the document gives them
 * (`order`, then `VIEW_BLOCKS`). Which blocks are wanted is the surface's
 * own question: the screen follows `show`, paper follows `printOn` — the two
 * are independent, so a block masked while working is still on the printout
 * (notes 301). Whether a block with nothing to say is drawn depends on the
 * surface too, and this is the one place that says so (notes 298, 299): on paper every empty
 * block is dropped — a blank box on a printout reads as a mistake; on screen
 * a block you can type into shows even when empty, and only the two that
 * fill themselves — the legend, the responsibles — stay out until they have
 * entries.
 */
export function boardBlocks(doc: PlanningDoc, find: Lookup, surface: Surface = 'screen'): BoardBlock[] {
  const resolved = resolveView(doc)
  const { blocks: view } = resolved
  // where it sits depends on the surface: the screen's place, or the paper's own
  const placed = (kind: keyof typeof view): Placed => ({
    place: surface === 'paper' ? view[kind].paperPlace : view[kind].place, printOn: view[kind].printOn,
  })

  // every activity counts, including one on a Track its Day hides: it is
  // still in the camp, and its colour may yet be on screen again
  const used = new Set(doc.activities.map((a) => a.categoryId))
  const legend: LegendEntry[] = doc.categories
    .filter((c) => used.has(c.id))
    .map((c) => ({ name: c.name, prefix: categoryPrefix(c), color: c.color, ink: inkOn(c.color) }))

  // people first, then the teams of leaders, each in the editor's order
  const responsibles: ResponsibleEntry[] = responsiblesInOrder(doc).map((r) => ({
    abbrev: r.abbrev,
    name: r.name,
    role: r.role ?? null,
    count: resolved.responsibleCounts ? responsibleUsage(doc, r.id) : null,
    members: (r.members ?? []).flatMap((id) => { const m = find.responsible(id); return m === undefined ? [] : m.abbrev !== '' ? m.abbrev : m.name }),
  }))

  // a person by their full name: the block has the room the band hasn't.
  // A field with no value is listed on screen — it is where the value is
  // typed — and left out of the paper, where a printed "Coach :" with nothing
  // after it reads as a mistake
  const metadata: MetadataEntry[] = doc.planningFields
    .map((field) => ({ fieldId: field.id, name: field.name, text: find.fieldText(field.type, field.content, 'name') }))
    .filter((entry) => surface === 'screen' || entry.text !== '')

  const teams: TeamEntry[] = doc.teams.map((team) => ({
    name: team.name,
    count: resolved.responsibleCounts ? doc.activities.filter((a) => (a.teamIds ?? []).includes(team.id)).length : null,
  }))

  const all: Record<BoardBlock['kind'], BoardBlock> = {
    legend: { kind: 'legend', ...placed('legend'), entries: legend },
    responsibles: { kind: 'responsibles', ...placed('responsibles'), entries: responsibles },
    metadata: { kind: 'metadata', ...placed('metadata'), entries: metadata },
    notes: { kind: 'notes', ...placed('notes'), text: doc.notes ?? '' },
    teams: { kind: 'teams', ...placed('teams'), entries: teams },
  }
  const derived = (kind: BoardBlock['kind']) => kind === 'legend' || kind === 'responsibles' || kind === 'teams'
  const isEmpty = (b: BoardBlock) => b.kind === 'notes' ? b.text.trim() === '' : b.entries.length === 0
  return blocksInOrder(resolved)
    .map((kind) => all[kind])
    .filter((b) => (surface === 'screen' ? view[b.kind].show : view[b.kind].printOn !== 'none') && (!isEmpty(b) || (surface === 'screen' && !derived(b.kind))))
}
