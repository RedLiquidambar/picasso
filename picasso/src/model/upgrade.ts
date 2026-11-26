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
 * Version 2 → 3: every Activity whose Category is the old « Texte » (that
 * name, a transparent colour) becomes an Annotation — same id, its label as the
 * text — and that Category is removed, since « Texte » is now an alias the
 * editor offers and no longer a Category of the document.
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
  return toAnnotations({ ...withTeams, version: FORMAT_VERSION, activities })
}

const isTexte = (c: unknown): boolean =>
  isObject(c) && typeof c.id === 'string' && typeof c.name === 'string'
  && c.name.trim().toLowerCase() === 'texte' && c.color === 'transparent'

/** `doc` with its « Texte » Activities moved to `annotations`, and that
 *  Category removed; a document with none is only given an empty list. */
function toAnnotations(doc: Record<string, unknown>): Record<string, unknown> {
  const texte = Array.isArray(doc.categories) ? doc.categories.filter(isTexte) as { id: string }[] : []
  const ids = new Set(texte.map((c) => c.id))
  const activities = Array.isArray(doc.activities) ? doc.activities : []
  const moved = activities.filter((a) => isObject(a) && typeof a.categoryId === 'string' && ids.has(a.categoryId))
  const annotations = Array.isArray(doc.annotations) ? doc.annotations : []
  return {
    ...doc,
    ...(Array.isArray(doc.activities) ? { activities: activities.filter((a) => !moved.includes(a)) } : {}),
    ...(Array.isArray(doc.categories) ? { categories: doc.categories.filter((c) => !isTexte(c)) } : {}),
    // a library entry presets a Category: one that preset « Texte » has none left
    ...(Array.isArray(doc.library) ? { library: doc.library.filter((e) => !(isObject(e) && typeof e.categoryId === 'string' && ids.has(e.categoryId))) } : {}),
    annotations: [...annotations, ...moved.map(annotationOf)],
  }
}

function annotationOf(activity: unknown): Record<string, unknown> {
  const { label, categoryId: _c, responsibleIds: _r, teamIds: _t, ...rest } = activity as Record<string, unknown>
  return { ...rest, text: typeof label === 'string' ? label : '' }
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
