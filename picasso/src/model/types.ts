// SPDX-License-Identifier: MIT
// The picasso/planning document's shape — types only, no code. Schema:
// docs/format.md.

import type { DayField, PlanningField, TrackField } from './fields.ts'
import type { Numbering } from './numbering.ts'
import type { View } from './view.ts'

/** "HH:MM", 24-hour. Times are hours, never pixels or slot indexes, so the
 *  same activity renders on a wide editor and a compressed phone grid. */
export type TimeOfDay = string

/** A parallel timeline, created once for the whole camp and available to
 *  every Day — so Tuesday's `2B` IS Monday's `2B` (DECISIONS.md 2026-09-26).
 *  The label may be empty: a single-timeline planning needn't name it. */
export interface Track {
  id: string
  label: string
  /** Its column's width in CHARACTER WIDTHS (`ch`) of the board's font —
   *  Excel's own unit, so « wide enough for a patrol's name » stays true when
   *  the font changes. Absent = the default width. The same on every Day,
   *  since Tracks live at planning level; a new Track never inherits its
   *  neighbour's (notes 222, 234). Read it through `trackWidthOf`. */
  width?: number
}

/** One day of the planning. It carries no date and no title: its date comes
 *  from the planning's `startDate` plus its position, and all it holds is
 *  which Tracks it doesn't show. Absent or empty = every Track visible, which
 *  is what lets a Track created later appear everywhere with no migration. */
export interface Day {
  id: string
  hiddenTrackIds?: string[]
}

/** The time axis, shared by every Day: one axis for the whole board is what
 *  lets the eye read across days. */
export interface Grid {
  startTime: TimeOfDay
  endTime: TimeOfDay
  /** Snap step for drag/resize, in minutes. */
  slotMinutes: number
}

/** A time-boxed item on a Track (or across its whole Day, see trackId),
 *  always within ONE Day: an activity that runs past midnight is entered as
 *  two activities, one per Day (DECISIONS.md 2026-09-09).
 *  Overlaps within a Track are legal (parallel/optional activities).
 *  `label` is the free text only — a numbered Category's prefix is
 *  computed, never stored (DECISIONS.md 2026-09-06). */
export interface Activity {
  id: string
  dayId: string
  /** A Track of the camp — any of them, hidden on `dayId` or not: hiding
   *  a Track keeps what sits on it, it just isn't displayed. Absent = a
   *  common activity, concerning the whole Day and drawn across it. */
  trackId?: string
  start: TimeOfDay
  end: TimeOfDay
  label: string
  categoryId?: string
  /** The Responsibles leading it, in the order they were added. Absent =
   *  none: never empty, never listing one twice, and no element is the
   *  "first among equals" (activity-says notes 201, 202). */
  responsibleIds?: string[]
  /** The participant Teams doing it (the Sunday dishes to the Lynx), under
   *  the same rules (notes 207). */
  teamIds?: string[]
}

/** Where an Annotation's text sits in its box. */
export type Alignment = 'left' | 'center' | 'right'

/** Free text on the board: no box, no background, drawn on top of the
 *  Activities and never changing how they are drawn (.scratch/picasso-annotations/).
 *  Anchored like an Activity — one Day, one Track or the whole Day — and
 *  snapped to the grid's step, but it holds no Category, Responsible or Team. */
export interface Annotation {
  id: string
  dayId: string
  /** A Track of the camp, hidden on `dayId` or not. Absent = across the whole Day. */
  trackId?: string
  start: TimeOfDay
  end: TimeOfDay
  text: string
  /** Absent = left. Vertically the text is always at the top. */
  align?: Alignment
}

/** Color-coding taxonomy — NOT a preset (that's LibraryEntry) — which also
 *  decides how its activities are numbered. `id` is an opaque slug that
 *  activities hold; `prefix` is the editable text shown before a number, so
 *  renaming it moves no activity out of the Category. */
export interface Category {
  id: string
  name: string
  color: string
  prefix?: string
  /** How its activities are numbered. Absent = no number at all: they show
   *  their name exactly as typed, and a number Picasso can't compute is
   *  typed into that name (DECISIONS.md 2026-09-26). */
  numbering?: Numbering
}

/** A reusable preset that prefills a new Activity's label/duration/Category.
 *  Embedded in the document — never shared between files. */
export interface LibraryEntry {
  id: string
  label: string
  categoryId: string
  defaultDurationMinutes: number
}

/** A person — or a team of leaders, see `members` — activities can
 *  reference by id; renaming here shows through every referencing Activity.
 *  `abbrev` is the leader's choice, not an initial: "EThème" and "CdJ" are
 *  as good as "JG". */
export interface Responsible {
  id: string
  abbrev: string
  name: string
  /** The camp role printed in the responsibles list ("Intendance"). */
  role?: string
  /** True for a team of leaders ("Équipe Thème"), assigned to an Activity
   *  exactly like a person. The FLAG decides, not the members — which reverses
   *  the 2026-09-26 rule — so a team emptied of its members stays a team.
   *  Absent = a person. A file written before it existed reads it from
   *  `members` (upgradePlanning). */
  isTeam?: boolean
  /** Other Responsibles' ids, of a team of leaders. Absent when there are
   *  none (never empty), never listing itself. Read ONE level deep: a member
   *  that is itself a team shows by its name, never expanded — so two entries
   *  listing each other is legal and harmless (DECISIONS.md 2026-09-26). */
  members?: string[]
}

/** A participant team an Activity can be handed to — a name and nothing
 *  else, deliberately. Not a Responsible (who LEADS an activity) and not a
 *  Track, even when a Track's label names the same patrol. */
export interface Team {
  id: string
  name: string
}

/** The format version this build writes. 2: an Activity holds lists of
 *  Responsibles and Teams (`responsibleIds`, `teamIds`) where version 1 held
 *  one id each — upgradePlanning folds the one into the other. 3: the document
 *  holds `annotations`, and the old « Texte » Category is gone — its Activities
 *  became Annotations. */
export const FORMAT_VERSION = 3

/** The picasso/planning document root. Satisfies kernel/src/doc.ts's
 *  KernelDoc (docId, title) structurally — never by import: the dependency
 *  direction is app → kernel, and this module needs none of the kernel. */
export interface PlanningDoc {
  docId: string
  title: string
  format: 'picasso/planning'
  version: number
  /** Last-modified timestamp, ISO 8601. */
  modified: string
  grid: Grid
  /** "YYYY-MM-DD", the date of the first Day. Absent = a generic planning,
   *  whose Days have no dates. */
  startDate?: string
  /** Order here is meaningful: a Day's position gives its date, and its
   *  ordinal in numbered-category prefixes ("AC 2.1"). */
  days: Day[]
  /** Never empty: there is always somewhere to place an activity. */
  tracks: Track[]
  activities: Activity[]
  annotations: Annotation[]
  categories: Category[]
  library: LibraryEntry[]
  responsibles: Responsible[]
  teams: Team[]
  /** Header fields (fields.ts), one list per thing they describe. */
  dayFields: DayField[]
  trackFields: TrackField[]
  planningFields: PlanningField[]
  /** Display theme of the planning itself (docs/format.md). Optional and
   *  additive — absent on a fresh document. */
  theme?: { background?: string; color?: string; accent?: string }
  /** Layout intent the document owns — date format, where the legend /
   *  responsibles / metadata blocks sit and how they print. Optional and
   *  sparse: read it through resolveView, which applies the defaults. */
  view?: View
  /** The planning's one free note, in the markdown subset the Notes bloc
   *  renders. Optional and additive — absent when nothing was written. */
  notes?: string
  /** Collaboration wiring (docs/collab-design.md) — an opaque passthrough
   *  here: the model preserves it, the sync layer owns its shape. */
  collab?: unknown
}
