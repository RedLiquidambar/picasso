// SPDX-License-Identifier: MIT
// Activity numbering ("AC 6.2"): a property of the Category, computed from
// the document on every call and stored nowhere, so reordering a Day can
// never leave a stale number (DECISIONS.md 2026-09-06). The strategies and
// scopes are closed sets the Board knows how to draw.

import { compareActivity } from './order.ts'
import type { Activity, PlanningDoc } from './types.ts'

/** How a Category counts: per Day in digits (`AC 6.2`) or letters
 *  (`AC 6.B`), or across the whole camp in letters (`AC C`) or digits
 *  (`CDF 9`). */
export const NUMBERING_STRATEGIES = ['day-number', 'day-letter', 'camp-letter', 'camp-number'] as const
export type NumberingStrategy = (typeof NUMBERING_STRATEGIES)[number]

/** Whether the count restarts on each Track (two patrols each have their
 *  own "AC 6.1") or runs across the Day's Tracks together. */
export const NUMBERING_SCOPES = ['day', 'track'] as const
export type NumberingScope = (typeof NUMBERING_SCOPES)[number]

export interface Numbering {
  strategy: NumberingStrategy
  scope: NumberingScope
  /** The Day the count starts from, so pre-camp Days don't shift every
   *  number. Absent = the planning's first Day. */
  anchorDayId?: string
}

/** 1 → A, 26 → Z, 27 → AA: bijective base 26, the way spreadsheet
 *  columns run, so a long camp never runs out of letters. A count below
 *  zero keeps its sign — "-A" — see `signed`. */
function letters(n: number): string {
  let text = ''
  for (let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    text = String.fromCharCode(65 + ((rest - 1) % 26)) + text
  }
  return text
}

/** The Track an activity counts on: its own, or — for a common activity —
 *  the first Track its Day shows, so its number agrees with the column it
 *  is drawn over. Undefined when that Day shows none. */
function trackCountedOn(doc: PlanningDoc, activity: Activity): string | undefined {
  // `!= null`: a loaded file may spell "no Track" as null
  if (activity.trackId != null) return activity.trackId
  const hidden = doc.days.find((d) => d.id === activity.dayId)?.hiddenTrackIds ?? []
  return doc.tracks.find((t) => !hidden.includes(t.id))?.id
}

/** A count before the starting Day is user error, and must LOOK wrong
 *  rather than vanish: it keeps a minus sign, in digits or letters. */
function signed(n: number, format: (n: number) => string): string {
  return n < 0 ? `-${format(-n)}` : format(n)
}

/** The longest prefix a Category may be given: it sits in a swatch and in front
 *  of a number. Asked of whoever writes one; a longer one already in a file is
 *  read as it is. */
export const PREFIX_MAX = 5

/** The prefix a Category shows, or null: an empty one is none (editors 347). */
export function categoryPrefix(category: { prefix?: string }): string | null {
  return category.prefix ? category.prefix : null
}

/** The 1-based position of `index` counted from `anchor`, skipping zero:
 *  the anchor is 1, the one just before it -1. */
function fromAnchor(index: number, anchor: number): number {
  return index >= anchor ? index - anchor + 1 : index - anchor
}

/**
 * The number an Activity displays, with its Category's prefix ("AC 2.1"),
 * or null when its Category has neither a number nor a prefix (or it has
 * none); a prefix alone is shown by itself. Computed LIVE
 * from the current document, so the grid, the phone view and the PDF share
 * one source of truth.
 *
 * Activities are counted in the order the picasso reads: by Day, then by
 * start time — "HH:MM" strings compare correctly as text — then by name, Category and identifier
 * for a tie (never document order: two replicas may list the same
 * activities in two orders). Days count from the Category's starting Day; so
 * does a camp-wide count, and what comes before it counts backwards, never through
 * zero.
 */
export function computeActivityPrefix(doc: PlanningDoc, activityId: string): string | null {
  const activity = doc.activities.find((a) => a.id === activityId)
  if (!activity) throw new Error(`picasso model: no Activity with id ${activityId}`)
  if (activity.categoryId === undefined) return null
  const category = doc.categories.find((c) => c.id === activity.categoryId)
  if (!category) return null
  const numbering = category.numbering
  // prefix and numbering are independent (editors notes 347): a prefix with
  // no numbering is the one short tag every box of the Category carries
  if (!numbering) return categoryPrefix(category)

  const dayIndex = (dayId: string) => doc.days.findIndex((d) => d.id === dayId)
  // a dangling anchor falls back like an absent one — validatePlanning
  // reports it; a number here is still better than a crash in the Board
  const anchor = Math.max(0, doc.days.findIndex((d) => d.id === numbering.anchorDayId))
  const perDay = numbering.strategy === 'day-number' || numbering.strategy === 'day-letter'
  const perTrack = numbering.scope === 'track'
  const track = trackCountedOn(doc, activity)
  const peers = doc.activities
    .filter((a) => a.categoryId === category.id
      && (!perDay || a.dayId === activity.dayId)
      && (!perTrack || trackCountedOn(doc, a) === track))
    .sort((a, b) => dayIndex(a.dayId) - dayIndex(b.dayId) || (a.start < b.start ? -1 : a.start > b.start ? 1 : 0) || compareActivity(a, b))
  // camp-wide, the count splits at the starting Day; per Day, the whole Day
  // is on one side of it
  const before = peers.filter((a) => dayIndex(a.dayId) < anchor).length
  const rank = fromAnchor(peers.findIndex((a) => a.id === activityId), perDay ? 0 : before)
  const day = fromAnchor(dayIndex(activity.dayId), anchor)

  const number = {
    'day-number': () => `${day}.${rank}`,
    'day-letter': () => `${day}.${letters(rank)}`,
    'camp-letter': () => signed(rank, letters),
    'camp-number': () => String(rank),
  }[numbering.strategy]()
  const prefix = categoryPrefix(category)
  return prefix === null ? number : `${prefix} ${number}`
}
