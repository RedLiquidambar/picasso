// SPDX-License-Identifier: MIT
// Undo among other people (sync spec, « Undo by rebasing the stacks »;
// collab-design point 2). Each leader's stack of snapshots is local and never
// sent. When a remote batch lands, what the current document ADOPTED is
// written into every snapshot of both stacks, where the node exists; a remote
// creation is added to all of them and a remote deletion removed from all. No
// conflict rule is replayed on a snapshot: the values are copied. An undo is
// then an ordinary edit, diffed against the current document and sent like any
// other, and a property someone else changed since is, by construction, already
// equal in the snapshot, so the undo leaves it alone.
//
// Everything here is on the wire's own terms (`wire.ts`): a node is a property
// bag, a place is the single property `geo`, a header cell is a property of
// its own. So « what the batch changed » is a per-node, per-property diff of
// the two wires on either side of it, and a snapshot is rebased by patching its
// wire and reading it back. Pure and DOM-free; never modifies what it is given.

import type { PlanningDoc } from '../model/types.ts'
import { clone, same } from './equal.ts'
import { repairPlanning } from './repair.ts'
import { fromWire, toWire } from './wire.ts'
import type { WireDoc, WireNode } from './wire.ts'

/** What one remote batch changed, as the wire sees it. */
export interface RemoteDiff {
  /** Nodes the batch created, in the order `after` holds them. */
  created: { node: WireNode; before: string | null }[]
  /** Ids of the nodes it deleted. */
  deleted: Set<string>
  /** Per surviving node, per property: the value now (`undefined`: removed). */
  changed: Map<string, Map<string, unknown>>
  /** The same, for the document's own properties (title, grid, shared view…). */
  docChanged: Map<string, unknown>
  /** Per kind, the order of its nodes when the batch reordered them. */
  reordered: Map<string, string[]>
}

const wires = new WeakMap<PlanningDoc, WireDoc>()
/** A planning's wire, kept while the planning (immutable) lives. */
export function wireOf(doc: PlanningDoc): WireDoc {
  let wire = wires.get(doc)
  if (wire === undefined) { wire = toWire(doc); wires.set(doc, wire) }
  return wire
}

const propsOf = (node: WireNode): string[] => Object.keys(node).filter((key) => key !== 'id' && key !== 'k')
const docKeys = (wire: WireDoc): string[] => Object.keys(wire).filter((key) => key !== 'nodes' && key !== 'docId' && key !== 'collab')

/** The properties on which two versions of one node differ. */
function propDiff(old: WireNode, now: WireNode): string[] {
  return [...new Set([...propsOf(old), ...propsOf(now)])].filter((key) => !same(old[key], now[key]))
}

/** The key of one property of one node (`''` for the document's own). */
const keyOf = (id: string, property: string): string => `${id}\u0000${property}`

/** What changed from `before` to `after`; `null` when nothing travelled. */
export function remoteDiff(before: PlanningDoc, after: PlanningDoc): RemoteDiff | null {
  const a = wireOf(before)
  const b = wireOf(after)
  const was = new Map(a.nodes.map((n) => [n.id, n]))
  const is = new Map(b.nodes.map((n) => [n.id, n]))
  const diff: RemoteDiff = { created: [], deleted: new Set(), changed: new Map(), docChanged: new Map(), reordered: new Map() }
  const lastOfKind = new Map<string, string>()
  for (const node of b.nodes) {
    const previous = lastOfKind.get(node.k) ?? null
    lastOfKind.set(node.k, node.id)
    const old = was.get(node.id)
    if (old === undefined) { diff.created.push({ node, before: previous }); continue }
    const props = new Map<string, unknown>(propDiff(old, node).map((key) => [key, node[key]]))
    if (props.size > 0) diff.changed.set(node.id, props)
  }
  for (const node of a.nodes) if (!is.has(node.id)) diff.deleted.add(node.id)
  for (const key of new Set([...docKeys(a), ...docKeys(b)])) {
    if (!same(a[key], b[key])) diff.docChanged.set(key, b[key])
  }
  // a kind whose surviving nodes are not in the order they were in
  const kinds = new Set(b.nodes.map((n) => n.k))
  for (const k of kinds) {
    const common = (wire: WireDoc, other: Map<string, WireNode>) => wire.nodes.filter((n) => n.k === k && other.has(n.id)).map((n) => n.id)
    if (common(a, is).join('\u0000') !== common(b, was).join('\u0000')) diff.reordered.set(k, b.nodes.filter((n) => n.k === k).map((n) => n.id))
  }
  const empty = diff.created.length === 0 && diff.deleted.size === 0 && diff.changed.size === 0
    && diff.docChanged.size === 0 && diff.reordered.size === 0
  return empty ? null : diff
}

/** `snapshot` with the batch written into it: the values the current document
 *  adopted wherever the node exists, the creations and deletions, the order a
 *  kind was given — and then put right the way a merged planning is, so that
 *  no snapshot is ever a planning the model would refuse. */
export function rebaseSnapshot(snapshot: PlanningDoc, diff: RemoteDiff): PlanningDoc {
  const wire = wireOf(snapshot)
  let nodes: WireNode[] = wire.nodes.filter((n) => !diff.deleted.has(n.id)).map((n) => {
    const props = diff.changed.get(n.id)
    if (props === undefined) return n
    const next: WireNode = { ...n }
    for (const [key, value] of props) {
      if (value === undefined) delete next[key]
      else next[key] = clone(value)
    }
    return next
  })
  const have = new Set(nodes.map((n) => n.id))
  for (const { node, before } of diff.created) {
    if (have.has(node.id)) continue
    let at = before === null ? -1 : nodes.findIndex((n) => n.id === before)
    if (at >= 0) at += 1
    else {
      at = nodes.findIndex((n) => n.k === node.k)
      if (at < 0) at = nodes.length
    }
    nodes = [...nodes.slice(0, at), clone(node), ...nodes.slice(at)]
    have.add(node.id)
  }
  for (const [k, order] of diff.reordered) {
    // the nodes the current document orders go back into the slots they
    // already hold, in its order; any other (one I have since deleted) stays put
    const rank = new Map(order.map((id, i) => [id, i]))
    const slots = nodes.flatMap((n, i) => (n.k === k && rank.has(n.id) ? [i] : []))
    const ordered = slots.map((i) => nodes[i]).sort((x, y) => (rank.get(x.id) as number) - (rank.get(y.id) as number))
    nodes = nodes.slice()
    slots.forEach((slot, i) => { nodes[slot] = ordered[i] })
  }
  const patched: WireDoc = { ...wire, nodes }
  for (const [key, value] of diff.docChanged) {
    if (value === undefined) delete patched[key]
    else patched[key] = clone(value)
  }
  return repairPlanning(fromWire(patched, snapshot))
}

/** What restoring a snapshot would have brought back and the batch changed
 *  since: the property, and the value the snapshot held before the batch was
 *  written into it. */
export interface Shadow { id: string; property: string; was: unknown }

/**
 * For the step `from` → `to` (one of mine), restored to `restored` (the side it
 * returns to, as it was before the batch): the properties the step touched,
 * that the batch also changed, and where `restored` differed from what the
 * current document now says. Whether they are STILL left alone is read when
 * the undo happens (`countLeft`), not here.
 */
export function leftAlone(from: PlanningDoc, to: PlanningDoc, restored: PlanningDoc, diff: RemoteDiff): Map<string, Shadow> {
  const a = wireOf(from)
  const b = wireOf(to)
  const was = new Map(a.nodes.map((n) => [n.id, n]))
  const mine = new Set<string>()
  for (const node of b.nodes) {
    const old = was.get(node.id)
    if (old !== undefined) for (const key of propDiff(old, node)) mine.add(keyOf(node.id, key))
  }
  for (const key of new Set([...docKeys(a), ...docKeys(b)])) if (!same(a[key], b[key])) mine.add(keyOf('', key))
  const old = wireOf(restored)
  const nodes = new Map(old.nodes.map((n) => [n.id, n]))
  const out = new Map<string, Shadow>()
  const check = (id: string, property: string, was: unknown, now: unknown): void => {
    const key = keyOf(id, property)
    if (mine.has(key) && !same(was, now)) out.set(key, { id, property, was })
  }
  for (const [id, props] of diff.changed) {
    const node = nodes.get(id)
    if (node === undefined) continue
    for (const [property, now] of props) check(id, property, node[property], now)
  }
  for (const [property, now] of diff.docChanged) check('', property, old[property], now)
  return out
}

/** How many of `shadows` the restored snapshot really leaves as someone else
 *  set them, judged now: the value the step would have brought back differs
 *  from the one in `current`, and the node still exists. */
export function countLeft(shadows: ReadonlyMap<string, Shadow>, current: PlanningDoc): number {
  const wire = wireOf(current)
  const nodes = new Map(wire.nodes.map((n) => [n.id, n]))
  let n = 0
  for (const { id, property, was } of shadows.values()) {
    const value = id === '' ? wire[property] : nodes.get(id)?.[property]
    if (id !== '' && !nodes.has(id)) continue
    if (!same(was, value)) n += 1
  }
  return n
}
