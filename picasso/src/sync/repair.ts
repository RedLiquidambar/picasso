// SPDX-License-Identifier: MIT
// Putting a planning right after other people's changes landed in it (sync
// spec, « The adapter »; collab-design point 5). Two leaders each edit validly
// and the MERGE is not valid: one adds an activity on a Track the other has
// just deleted. The engine settles who wins; this settles what the planning
// then looks like, by the model's own deletion rules, applied to ids that are
// already gone:
//   - an Activity or Annotation on a Day or Track that no longer exists goes,
//     silently (removeDay / removeTrack cascade the same way);
//   - a Category that no longer exists is let go of by the Activities holding
//     it, and by the library (removeCategory);
//   - a Responsible or Team that no longer exists is let go of the same way
//     (removeResponsible / removeTeam), in activities, teams of leaders and
//     typed header fields;
//   - header values keyed by a Day or Track that is gone go.
//
// DETERMINISTIC, because every replica runs it on the same merged document and
// whatever it produces is minted as an ordinary change: a random identifier
// here would be two of the same thing, kept by the merge (session.ts `heal`).
// So it creates an identifier in exactly one case — a planning left with no
// Track or no Day, which must always have one — and derives it from the file's
// `docId`. It also never reorders anything.
//
// Pure, DOM-free; returns the very object it was given when nothing needed
// repair, which is how the caller knows.

import type { Activity, Annotation, Day, PlanningDoc, Responsible } from '../model/types.ts'

/** A short, stable hex digest of a string (two FNV-1a-style passes with different primes):
 *  an identifier's uniqueness only has to hold within one planning. */
function digest(text: string): string {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0
    b = Math.imul(b ^ text.charCodeAt(i), 0x811c9dc5) >>> 0
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

const withoutKey = <T extends object>(object: T, key: keyof T): T => {
  const next = { ...object }
  delete next[key]
  return next
}

/** `list` without the ids `known` lacks — absent, never empty, as the format
 *  has it. The same list when nothing goes. */
function pruneIds(list: string[] | undefined, known: Set<string>, self?: string): string[] | undefined {
  if (list === undefined) return undefined
  const kept = list.filter((id) => known.has(id) && id !== self)
  if (kept.length === list.length) return list
  return kept.length === 0 ? undefined : kept
}

export function repairPlanning(doc: PlanningDoc): PlanningDoc {
  let next: PlanningDoc = doc
  const set = (change: Partial<PlanningDoc>): void => { next = { ...next, ...change } }

  // Somewhere to be, always. Derived, not minted.
  if (next.tracks.length === 0) set({ tracks: [{ id: `track-${digest(`${doc.docId}/track`)}`, label: '' }] })
  if (next.days.length === 0) set({ days: [{ id: `day-${digest(`${doc.docId}/day`)}` }] })

  const dayIds = new Set(next.days.map((d) => d.id))
  const trackIds = new Set(next.tracks.map((t) => t.id))
  const categoryIds = new Set(next.categories.map((c) => c.id))
  const responsibleIds = new Set(next.responsibles.map((r) => r.id))
  const teamIds = new Set(next.teams.map((t) => t.id))

  const placed = <T extends Activity | Annotation>(entry: T): boolean =>
    dayIds.has(entry.dayId) && (entry.trackId === undefined || trackIds.has(entry.trackId))

  // Activities: gone with their Day or Track; let go of what no longer exists.
  const activities = next.activities.filter(placed).map((a) => {
    let out = a
    if (out.categoryId !== undefined && !categoryIds.has(out.categoryId)) out = withoutKey(out, 'categoryId')
    for (const [key, known] of [['responsibleIds', responsibleIds], ['teamIds', teamIds]] as const) {
      const kept = pruneIds(out[key], known)
      if (kept !== out[key]) out = kept === undefined ? withoutKey(out, key) : { ...out, [key]: kept }
    }
    return out
  })
  if (activities.length !== next.activities.length || activities.some((a, i) => a !== next.activities[i])) set({ activities })
  const annotations = next.annotations.filter(placed)
  if (annotations.length !== next.annotations.length) set({ annotations })

  // Days no longer hide a Track that is gone.
  const days: Day[] = next.days.map((d) => {
    const kept = pruneIds(d.hiddenTrackIds, trackIds)
    return kept === d.hiddenTrackIds ? d : kept === undefined ? withoutKey(d, 'hiddenTrackIds') : { ...d, hiddenTrackIds: kept }
  })
  if (days.some((d, i) => d !== next.days[i])) set({ days })

  // Categories: an anchor Day that is gone counts from the first Day again;
  // the library lets go of the Category it prefilled.
  const categories = next.categories.map((c) => {
    const anchor = c.numbering?.anchorDayId
    if (c.numbering === undefined || anchor === undefined || dayIds.has(anchor)) return c
    return { ...c, numbering: withoutKey(c.numbering, 'anchorDayId') }
  })
  if (categories.some((c, i) => c !== next.categories[i])) set({ categories })
  const library = next.library.filter((e) => categoryIds.has(e.categoryId))
  if (library.length !== next.library.length) set({ library })

  // Teams of leaders: members that are gone, and none of their own.
  const responsibles: Responsible[] = next.responsibles.map((r) => {
    const kept = pruneIds(r.members, responsibleIds, r.id)
    return kept === r.members ? r : kept === undefined ? withoutKey(r, 'members') : { ...r, members: kept }
  })
  if (responsibles.some((r, i) => r !== next.responsibles[i])) set({ responsibles })

  // Header fields: values of a Day or Track that is gone, and references that are.
  const refKnown = { responsible: responsibleIds, team: teamIds, text: null } as const
  const dayFields = next.dayFields.map((f) => {
    const known = refKnown[f.type]
    const content = Object.fromEntries(Object.entries(f.content).filter(([day, value]) =>
      dayIds.has(day) && (known === null || known.has(value))))
    return Object.keys(content).length === Object.keys(f.content).length ? f : { ...f, content }
  })
  if (dayFields.some((f, i) => f !== next.dayFields[i])) set({ dayFields })
  const trackFields = next.trackFields.map((f) => {
    const known = refKnown[f.type]
    const content: Record<string, Record<string, string>> = {}
    let changed = false
    for (const [day, row] of Object.entries(f.content)) {
      if (!dayIds.has(day)) { changed = true; continue }
      const kept = Object.fromEntries(Object.entries(row).filter(([track, value]) =>
        trackIds.has(track) && (known === null || known.has(value))))
      if (Object.keys(kept).length !== Object.keys(row).length) changed = true
      if (Object.keys(kept).length > 0) content[day] = kept
      else if (Object.keys(row).length > 0) changed = true
    }
    return changed ? { ...f, content } : f
  })
  if (trackFields.some((f, i) => f !== next.trackFields[i])) set({ trackFields })
  const planningFields = next.planningFields.map((f) => {
    const known = refKnown[f.type]
    return f.content !== undefined && known !== null && !known.has(f.content) ? withoutKey(f, 'content') : f
  })
  if (planningFields.some((f, i) => f !== next.planningFields[i])) set({ planningFields })

  return next
}
