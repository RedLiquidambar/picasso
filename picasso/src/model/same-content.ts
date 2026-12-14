// SPDX-License-Identifier: MIT
// Do two plannings say the same thing? — the question « saved » and the disk
// guard both ask (sync spec, ticket 03; collab-design points 6 and 10).
//
// What a file holds and what is on screen are never the same object: a save
// stamps `modified`, a collaborator's change arrives as a new object. What
// counts is what a leader would read — so the comparison is by content, with
// the modification stamp left out, and key order ignored.

import type { PlanningDoc } from './types.ts'

export interface ContentOptions {
  /** Leave the `collab` section a file may still carry out too: what the
   *  store asks, since it is the session's and not the planning's. The `docId`
   *  always counts: a new identity makes the file differ — « replace this
   *  file at the next save » must show as unsaved. The disk guard keeps both. */
  withoutCollab?: boolean
}

const sorted = (_key: string, value: unknown): unknown =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : value

/** The planning as a string that equals another's exactly when they say the same. */
export function contentKey(doc: PlanningDoc, options: ContentOptions = {}): string {
  const { modified: _modified, ...rest } = doc
  if (options.withoutCollab === true) {
    const { collab: _collab, ...content } = rest
    return JSON.stringify(content, sorted)
  }
  return JSON.stringify(rest, sorted)
}

export function sameContent(a: PlanningDoc, b: PlanningDoc, options: ContentOptions = {}): boolean {
  return a === b || contentKey(a, options) === contentKey(b, options)
}
