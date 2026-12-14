// SPDX-License-Identifier: MIT
// The planning as the sync engine sees it — on the wire only (sync spec, « The
// adapter »). The file and the memory keep their arrays; the engine, which
// understands one list of parented nodes, is shown ONE flat list of nodes, each
// the planning's own object under a composite id (`activity:<id>`), with a
// `k` naming its kind. Nothing here touches the engine or the store: it is two
// pure functions, `toWire` and `fromWire`, and what is true of them is that
// `fromWire(toWire(p), p)` is `p` (what does not travel is read back from the
// base planning given to `fromWire`).
//
// What travels as ONE value matters more than what travels at all. An
// Activity's or Annotation's place (Day, Track, start, end) is a single `geo`
// property, so a move and a resize made at the same moment give one of the two
// whole gestures and never a mix of both (point 4): the engine's registers are
// per property, and a place is one property. Everything else is its own
// property, so two people editing different things of one activity both keep
// their edit.
//
// What does NOT travel: `format`, `version`, `modified` (the file's own),
// `collab` (the file carries none — spec, « Rooms and keys »), and `view`,
// which holds the layout of this person's blocs and is theirs (story 48); the
// shared parts of `view` (paper, print) join in ticket 02.

import type { PlanningDoc } from '../model/types.ts'

/** The seven lists of objects with identifiers that travel as nodes. */
const KINDS = ['day', 'track', 'activity', 'annotation', 'category', 'responsible', 'team'] as const
export type Kind = (typeof KINDS)[number]

const LISTS = {
  day: 'days', track: 'tracks', activity: 'activities', annotation: 'annotations',
  category: 'categories', responsible: 'responsibles', team: 'teams',
} as const satisfies Record<Kind, keyof PlanningDoc>

/** The keys that make an Activity's or Annotation's place. */
const GEO_KEYS = ['dayId', 'trackId', 'start', 'end'] as const

/** One node: `id` is `<kind>:<planning id>`, `k` its kind, the rest its own
 *  properties (a place under `geo`). */
export interface WireNode { id: string; k: Kind; [property: string]: unknown }

/** The document the engine is shown. The `nodes` order is the engine's to
 *  keep (it materialises it by position): only the order WITHIN a kind means
 *  anything, and that is Days' and Tracks' order. */
export interface WireDoc {
  docId: string
  nodes: WireNode[]
  [property: string]: unknown
}

/** The document-level properties that travel, one register each. */
const SHARED = ['title', 'grid', 'startDate', 'theme', 'notes', 'library', 'dayFields', 'trackFields', 'planningFields'] as const

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

const hasPlace = (k: Kind): boolean => k === 'activity' || k === 'annotation'

/** Where the engine has put a node, as the key it orders by — `undefined` for a
 *  node it has not seen yet (a local creation). */
export type OrderOf = (nodeId: string) => string | undefined

/**
 * `grouped` (kind by kind, each in the planning's own order) arranged the way
 * the engine will have it: nodes it knows keep the order of its position
 * keys, so that the differ sees no reordering where nobody reordered; where a
 * kind's own order was changed (a Track moved) the kind's nodes are dealt back
 * into the slots that kind already holds, in the planning's order; a node the
 * engine has not seen goes right after the one before it in its kind, or
 * before the kind's first, or last when the kind is new.
 */
function arranged(grouped: WireNode[], orderOf: OrderOf): WireNode[] {
  const key = (n: WireNode): string => `${orderOf(n.id) ?? ''}\u0000${n.id}`
  const known = grouped.filter((n) => orderOf(n.id) !== undefined).sort((a, b) => (key(a) < key(b) ? -1 : 1))
  const held: Record<string, WireNode[]> = {}
  for (const n of grouped) if (orderOf(n.id) !== undefined) (held[n.k] ??= []).push(n)
  const taken: Record<string, number> = {}
  const out = known.map((n) => held[n.k][(taken[n.k] = (taken[n.k] ?? -1) + 1)])
  for (const k of KINDS) {
    const mine = grouped.filter((n) => n.k === k)
    mine.forEach((n, i) => {
      if (orderOf(n.id) !== undefined) return
      const before = mine.slice(0, i).reverse().find((m) => out.includes(m))
      let at = before !== undefined ? out.indexOf(before) + 1 : out.findIndex((m) => m.k === k)
      if (at < 0) at = out.length
      out.splice(at, 0, n)
    })
  }
  return out
}

export function toWire(doc: PlanningDoc, orderOf?: OrderOf): WireDoc {
  const nodes: WireNode[] = []
  for (const k of KINDS) {
    for (const entry of doc[LISTS[k]] as unknown as Record<string, unknown>[]) {
      const { id, ...rest } = entry
      const node: WireNode = { id: `${k}:${String(id)}`, k }
      if (hasPlace(k)) {
        const geo: Record<string, unknown> = {}
        for (const key of GEO_KEYS) if (rest[key] !== undefined) geo[key] = rest[key]
        node.geo = clone(geo)
        for (const key of GEO_KEYS) delete rest[key]
      }
      for (const [key, value] of Object.entries(rest)) if (value !== undefined) node[key] = clone(value)
      nodes.push(node)
    }
  }
  const wire: WireDoc = { docId: doc.docId, nodes: orderOf === undefined ? nodes : arranged(nodes, orderOf) }
  const source = doc as unknown as Record<string, unknown>
  for (const key of SHARED) if (source[key] !== undefined) wire[key] = clone(source[key])
  return wire
}

/** Equal as data, whatever the order their keys were written in. */
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
      : value)
const same = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b)

/**
 * The planning `wire` describes, built on `base` for everything that does not
 * travel (the file's version, its `modified`, the layout of blocs). An object
 * `base` already holds, equal to the one the wire describes, is kept as the
 * same object, so the painter and the selection see no change where there is
 * none. `base` is never modified.
 */
export function fromWire(wire: WireDoc, base: PlanningDoc): PlanningDoc {
  const built: Record<Kind, Record<string, unknown>[]> = {
    day: [], track: [], activity: [], annotation: [], category: [], responsible: [], team: [],
  }
  for (const node of wire.nodes) {
    const { id, k, geo, ...rest } = node
    if (!(KINDS as readonly string[]).includes(k)) continue // a kind a newer build adds
    const entry: Record<string, unknown> = { id: String(id).slice(k.length + 1) }
    if (hasPlace(k) && typeof geo === 'object' && geo !== null) Object.assign(entry, clone(geo))
    Object.assign(entry, clone(rest))
    built[k].push(entry)
  }
  const next: Record<string, unknown> = { ...base }
  for (const k of KINDS) {
    const old = base[LISTS[k]] as unknown as Record<string, unknown>[]
    const byId = new Map(old.map((o) => [String(o.id), o]))
    const list = built[k].map((entry) => {
      const had = byId.get(String(entry.id))
      return had !== undefined && same(had, entry) ? had : entry
    })
    next[LISTS[k]] = list.length === old.length && list.every((o, i) => o === old[i]) ? old : list
  }
  for (const key of SHARED) {
    if (wire[key] === undefined) delete next[key]
    else next[key] = same((base as unknown as Record<string, unknown>)[key], wire[key]) ? (base as unknown as Record<string, unknown>)[key] : clone(wire[key])
  }
  return next as unknown as PlanningDoc
}
