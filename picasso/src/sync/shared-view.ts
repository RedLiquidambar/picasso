// SPDX-License-Identifier: MIT
// What of the document's `view` is the CAMP'S and travels, and what is each
// person's own (sync spec, story 48; collab-design point 8; DECISIONS.md
// 2026-12-15, ticket 02).
//
// Shared — it is what the printed picasso looks like, and two leaders must
// print the same sheet: the paper, the print settings (repeats, fits, scale,
// header and footer, the annexe), the date format, the counts on the
// responsibles bloc, the axis width, the row height, the background, and for
// each bloc which sheets carry it and in which paper panel (`printOn`,
// `paperPlace`).
//
// Each person's own — how THEY arrange their screen: whether a bloc is shown,
// the panel it sits in on screen, its place in the panel (`show`, `place`,
// `order`) and the panels' sizes. Moving a bloc on one replica leaves every
// other's layout untouched.
//
// Pure, DOM-free. On the wire each shared setting is a register of its own:
// `view:<name>` for a scalar, `view:paper:<key>` and `view:print:<key>` for each
// top-level key of the paper and of the print settings, `view:bloc:<bloc>:<fact>`
// for a bloc's paper facts. Two people changing two different settings at once
// keep both; on the same setting the later write wins (`margins` and `annexe`
// are one value each).

import type { BlockView, View } from '../model/view.ts'
import { clone, same } from './equal.ts'

const PLAIN = ['dateFormat', 'responsibleCounts', 'axisWidth', 'rowHeight', 'background'] as const
/** Objects whose top-level keys are registers of their own. */
const SPLIT = ['paper', 'print'] as const
const BLOC_FACTS = ['printOn', 'paperPlace'] as const
const PREFIX = 'view:'
const BLOC = 'view:bloc:'

/** The shared parts of `view`, as wire properties. */
export function sharedViewToWire(view: View | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (view === undefined) return out
  const source = view as Record<string, unknown>
  for (const key of PLAIN) if (source[key] !== undefined) out[PREFIX + key] = clone(source[key])
  for (const group of SPLIT) {
    const own = source[group]
    if (typeof own !== 'object' || own === null) continue
    for (const [key, value] of Object.entries(own)) if (value !== undefined) out[`${PREFIX}${group}:${key}`] = clone(value)
  }
  for (const [bloc, own] of Object.entries(view.blocks ?? {})) {
    for (const key of BLOC_FACTS) if (own?.[key] !== undefined) out[`${BLOC}${bloc}:${key}`] = own[key]
  }
  return out
}

/**
 * `base`'s view with its shared parts replaced by what `wire` says and its own
 * parts kept. Returns `base` itself when nothing changes, and `undefined` when
 * nothing is left (a planning with no view carries none).
 */
export function mergeSharedView(base: View | undefined, wire: Record<string, unknown>): View | undefined {
  const next: Record<string, unknown> = { ...(base ?? {}) }
  const held = (base ?? {}) as Record<string, unknown>
  const keep = (old: unknown, value: unknown): unknown => (same(old, value) ? old : clone(value))
  for (const key of PLAIN) {
    const value = wire[PREFIX + key]
    if (value === undefined) delete next[key]
    else next[key] = keep(held[key], value)
  }
  for (const group of SPLIT) {
    const prefix = `${PREFIX}${group}:`
    const built: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(wire)) if (name.startsWith(prefix)) built[name.slice(prefix.length)] = clone(value)
    if (Object.keys(built).length === 0) delete next[group]
    else next[group] = keep(held[group], built)
  }
  const own = (base?.blocks ?? {}) as Record<string, BlockView>
  const facts: Record<string, Record<string, unknown>> = {}
  for (const [name, value] of Object.entries(wire)) {
    if (!name.startsWith(BLOC)) continue
    const [bloc, fact] = name.slice(BLOC.length).split(':')
    ;(facts[bloc] ??= {})[fact] = clone(value)
  }
  const blocks: Record<string, BlockView> = {}
  for (const name of new Set([...Object.keys(own), ...Object.keys(facts)])) {
    const kept = { ...(own[name] ?? {}) } as Record<string, unknown>
    for (const key of BLOC_FACTS) delete kept[key]
    Object.assign(kept, facts[name] ?? {})
    if (Object.keys(kept).length > 0) blocks[name] = same(own[name], kept) ? own[name] : (kept as BlockView)
  }
  if (Object.keys(blocks).length > 0) next.blocks = same(base?.blocks, blocks) ? base?.blocks : blocks
  else delete next.blocks
  if (Object.keys(next).length === 0) return undefined
  return same(base, next) ? base : (next as View)
}
