// SPDX-License-Identifier: MIT
// Reading a document written by an older build — the one place a legacy field
// is known about. Pure, and applied where a file is read (boot.ts), so the rest
// of the app never sees the old shape and carries no compatibility code.

import { FORMAT_VERSION } from './types.ts'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * `doc` in today's shape. Takes and returns `unknown` — it runs before
 * validation, on whatever came off disk — and never modifies its input.
 *
 * Version 1 → 2: an Activity's `responsibleId` and `teamId` become one-element
 * `responsibleIds` and `teamIds` (a legacy `null` meaning none). A document
 * already in the new shape comes back unchanged, and so does anything that is
 * not a planning at all, left for validation to report. A version above this
 * build's is untouched: it is a newer app's file (docs/PLATFORM.md §3).
 *
 * Whatever the version, an entry of `responsibles` that lists members and
 * carries no `isTeam` is a team of leaders: the flag arrived without a version
 * bump, and an absent one must not demote an Équipe Thème to a person.
 */
export function upgradePlanning(doc: unknown): unknown {
  if (!isObject(doc) || typeof doc.version !== 'number' || doc.version > FORMAT_VERSION) return doc
  const responsibles = foldTeams(doc.responsibles)
  const withTeams = responsibles === doc.responsibles ? doc : { ...doc, responsibles }
  if (doc.version === FORMAT_VERSION) return withTeams
  const activities = Array.isArray(doc.activities)
    ? doc.activities.map((a) => (isObject(a) ? upgradeActivity(a) : a))
    : doc.activities
  return { ...withTeams, version: FORMAT_VERSION, activities }
}

/** `responsibles` with `isTeam: true` on each that lists members and has no
 *  flag; the same array back when nothing changes. */
function foldTeams(responsibles: unknown): unknown {
  if (!Array.isArray(responsibles)) return responsibles
  let changed = false
  const folded = responsibles.map((r) => {
    if (!isObject(r) || r.isTeam !== undefined || !Array.isArray(r.members) || r.members.length === 0) return r
    changed = true
    return { ...r, isTeam: true }
  })
  return changed ? folded : responsibles
}

function upgradeActivity(activity: Record<string, unknown>): Record<string, unknown> {
  const { responsibleId, teamId, ...rest } = activity
  const fold = (key: string, legacy: unknown) =>
    rest[key] === undefined && typeof legacy === 'string' ? { [key]: [legacy] } : {}
  return { ...rest, ...fold('responsibleIds', responsibleId), ...fold('teamIds', teamId) }
}
