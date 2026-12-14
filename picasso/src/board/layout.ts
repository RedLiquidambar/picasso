// SPDX-License-Identifier: MIT
// The Board's geometry as plain data — the one seam every surface shares.
//
// What the editor, phone mode and the print path have in common is the
// ARITHMETIC — which columns there are, where the gridlines fall, where
// each activity sits, what the header band says — not the DOM: each wants
// different markup. So this answers every geometric question in MINUTES
// and COLUMN INDICES, never in pixels, and each surface multiplies by its
// own scale (spec: .scratch/picasso-board-render/; docs/adr/0001).
//
// Compiled under the DOM-free project, so its purity is the compiler's to
// enforce, and tested in node (tests/board*.test.ts). The header band and
// the blocks have their own modules beside this one; this is the only
// entry point.

import { compareActivity, compareAnnotation, compareId, sortedBy } from '../model/order.ts'
import { computeActivityPrefix, isWidth, resolveView, visibleTracks } from '../model.ts'
import type { Alignment, BlockPlace, PlanningDoc, TimeOfDay } from '../model.ts'
import { annexeBlocks, boardBlocks } from './blocks.ts'
import { minutesOf, timeOf } from './clock.ts'
import type { AnnexeBloc, BoardBlock, Surface } from './blocks.ts'
import { ENGLISH_NAMES, headerRows } from './header.ts'
import type { DateNames, HeaderRow } from './header.ts'
import { inkOn } from './ink.ts'
import type { Ink } from './ink.ts'
import { assignLanes, overlaps } from './lanes.ts'
import type { Span } from './lanes.ts'
import { lookup } from './lookup.ts'

export type { AnnexeBloc, BoardBlock, LegendEntry, MetadataEntry, ResponsibleEntry } from './blocks.ts'
export { ENGLISH_NAMES } from './header.ts'
export type { DateNames, HeaderCell, HeaderRow } from './header.ts'
// the forward half of the board's geometry: where a box is drawn, at a
// scale its surface owns. Its inverse joins it here when the drag needs it.
export { boxRect, boxRows, footprintOf, hitBoard } from './hit.ts'
export type { BoardMetrics, BoardPoint, BoardSpot, BoxRect, Footprint } from './hit.ts'
export type { Ink } from './ink.ts'

/**
 * Which mode the Board is drawn in: `show` reads a planning, `edit` changes
 * one. (`print` joins them with the print path, and phone mode never will —
 * it gets its own entry point beside this one, notes 36.)
 *
 * The geometry is the SAME geometry in both, and the invariant is graded by
 * how much that matters (notes 34, 35): `show ≡ print` is strict, because
 * WYSIWYG is a promise about what prints; `edit ⊇ show` is **add-only**.
 * Everything edit mode will put on screen — the phantom Day with its `+`,
 * the hidden-Track marker, drop hints — arrives in FIELDS OF ITS OWN and
 * never moves, widens or re-lanes anything the document contains.
 * `tests/mode.test.ts` holds that to be true; it was written before the
 * first affordance existed, so the rule precedes anything that could break
 * it.
 */
export type BoardMode = 'show' | 'edit'

/** What the reader's surface decides, as opposed to what the document owns
 *  (which is read from the document's own `view`). */
export interface ViewOptions {
  mode: BoardMode
  /** The reader's words for dates. Absent = English. */
  names?: DateNames
  /** Whose blocs are wanted: the screen's (`show`, where they sit) or the
   *  paper's (`printOn`, its own panels, no empty one). Absent = the screen. */
  surface?: Surface
}

/** One column of the grid: one Track, on one Day. */
export interface BoardColumn {
  /** Position across the whole board, from 0. */
  index: number
  dayId: string
  /** The Day's position in the planning, from 1. */
  dayOrdinal: number
  trackId: string
  trackLabel: string
  /** The Track's width in `ch`, or null for the default (notes 222). */
  width: number | null
  /** The first column of its Day: where the Day's edge is drawn. */
  dayStart: boolean
}

/** One Day's group of adjacent columns. */
export interface BoardDay {
  dayId: string
  /** The Day's position in the planning, from 1. */
  ordinal: number
  /** Index of its first column — where it WOULD start when it has none. */
  firstColumn: number
  /** How many Tracks it shows; 0 when it hides every one. */
  columnCount: number
}

/** One horizontal line of the time axis, at the start of a step. */
export interface Gridline {
  /** Minutes from the top of the grid. */
  offset: number
  time: TimeOfDay
  /** On the hour: drawn heavier and labelled. */
  hour: boolean
}

/** One Activity drawn on the grid. `boxes` lists them in DRAWING order:
 *  the bands first, so what sits on a timeline is never hidden under one. */
export interface BoardBox {
  activityId: string
  /** Its first column… */
  column: number
  /** …and how many it spans: 1 on a timeline, every column its Day shows
   *  for a common activity. */
  span: number
  /** A common activity, drawn once across its Day as a band. */
  common: boolean
  /** On a timeline, overlapping a band of its Day in time: drawn on top of
   *  it, inset, so the band still shows around it. */
  inset: boolean
  /** Which of its span's columns its text starts over, from 0: a band's
   *  name moves right, past a timeline box that would sit on it, to the
   *  first column nothing covers. 0 for a timeline box. */
  labelColumn: number
  /** Its lane within its span, from 0 at the left… */
  lane: number
  /** …out of this many, which its group of overlapping activities needs:
   *  it is 1/lanes of its span wide. Bands share lanes among themselves,
   *  timelines among their own boxes — never across. */
  lanes: number
  /** Minutes from the top of the grid to the activity's start. */
  offset: number
  /** Its duration, in minutes. */
  height: number
  /** Its Category's computed number ("AC 6.2"), or null. */
  number: string | null
  /** Its name exactly as typed. */
  label: string
  /** Its Category's colour, or null for the Board's neutral one. */
  color: string | null
  /** The text colour that reads on `color` — null with it, since the
   *  neutral colour is each surface's own and so is its text. */
  ink: Ink | null
  /** Its Responsibles' abbreviations, in the order the Activity lists them —
   *  the name of one minted without initials. Empty for none. */
  responsibles: string[]
  /** Its participant Teams' names, in order. Empty for none. */
  teams: string[]
}

/** One Annotation drawn on the grid: text with no box, painted over the
 *  activities. Kept apart from `boxes` on purpose — it takes part in no lane,
 *  and never changes where an activity is. */
export interface BoardAnnotation {
  annotationId: string
  /** Its first column… */
  column: number
  /** …and how many it spans: 1 on a Track, every column its Day shows when
   *  it is across the whole Day. */
  span: number
  /** Across the whole Day rather than on one Track. */
  common: boolean
  /** Minutes from the top of the grid, and its height in minutes. */
  offset: number
  height: number
  text: string
  align: Alignment
}

export interface BoardLayout {
  startTime: TimeOfDay
  endTime: TimeOfDay
  /** The grid's height, in minutes. */
  spanMinutes: number
  /** Minutes in one row of the grid: the planning's step, or an hour where
   *  a hand-edited file carries one that cannot be a step. */
  slotMinutes: number
  /** The time axis's width in `ch`, and a row's height in `em` of the board's
   *  font; each null for the stylesheet's own default. */
  axisWidth: number | null
  rowHeight: number | null
  /** `#rrggbb` the planning is painted on, or null for the default. */
  background: string | null
  days: BoardDay[]
  columns: BoardColumn[]
  gridlines: Gridline[]
  /** Top to bottom, in the order the band draws them. */
  headerRows: HeaderRow[]
  boxes: BoardBox[]
  /** Painted after the boxes, so over them. */
  annotations: BoardAnnotation[]
  blocks: BoardBlock[]
  /** Paper only: the blocs on the annexe sheet, with their places in millimetres,
   *  or absent when the planning has no annexe. */
  annexe?: AnnexeBloc[]
  /** Each panel's size the document chose — `ch` wide for left and right, `em`
   *  high for top and bottom — or null for the stylesheet's own. */
  panels: Record<BlockPlace, number | null>
  /** Activities reaching past the grid's hours, which the reader must be
   *  told about — in reading order. Only those that would otherwise be on
   *  screen: an activity on a hidden Track is drawn nowhere anyway. */
  outOfBounds: OutOfBounds[]
  /** Edit mode only: where a hidden Track is said to be hidden. Absent in
   *  show mode, so that `show ≡ print` stays strict. */
  hiddenMarkers?: HiddenMarker[]
  /** Edit mode only: the stubs at both ends of the camp. */
  phantomDays?: PhantomDay[]
}

/** A grey stub of a Day at one end of the board, carrying a `+`: an edit-mode
 *  affordance in a field of its own. It is never a column — no `columns` index,
 *  no box, no measured edge — so nothing the document holds is moved by it. */
export interface PhantomDay {
  place: 'before' | 'after'
}

/** What a Day does not show, said at the end of its Track row — an edit-mode
 *  affordance, in a field of its own: it moves nothing (notes 258). */
export interface HiddenMarker {
  dayId: string
  /** The Day's last column: the marker sits inside its header cell. */
  column: number
  /** The Tracks it hides, in the camp's order. */
  tracks: { trackId: string; label: string }[]
}

/** An activity the grid can't show whole, named so a reader can find it. */
export interface OutOfBounds {
  activityId: string
  dayOrdinal: number
  /** Its timeline's label — '' for an unnamed one — or null for a common
   *  activity, so two same-named activities on one Day can be told apart. */
  trackLabel: string | null
  number: string | null
  label: string
  start: TimeOfDay
  end: TimeOfDay
}

/**
 * The gridlines from `start` (inclusive) to `end` (exclusive): one at the
 * grid's first minute, then one on every step OF THE CLOCK — a grid opening at
 * 06:10 has lines at 06:10, 06:15, 06:30, 06:45, 07:00…, not 06:10, 06:25…. The
 * hours stay where a reader expects them whatever the camp's first minute, and
 * only the first row is shorter.
 * The validator only checks that `slotMinutes` is a number, so a hand-edited
 * step under a minute (0, negative, 0.01) falls back to one line an hour rather than looping
 * forever — a board with coarser lines beats a frozen tab.
 */
function stepOf(slotMinutes: number): number {
  return Number.isFinite(slotMinutes) && slotMinutes >= 1 ? slotMinutes : 60
}

function gridlines(start: number, end: number, step: number): Gridline[] {
  const lines: Gridline[] = []
  for (let at = start; at < end; at = (Math.floor(at / step) + 1) * step) {
    // A step of an hour or more labels every line: on a grid that opens at
    // 07:30 no line would fall on the hour, and the axis would have no times.
    lines.push({ offset: at - start, time: timeOf(at), hour: at % 60 === 0 || step >= 60 })
  }
  return lines
}

const spanOf = (box: BoardBox): Span => ({ start: box.offset, end: box.offset + box.height })

/** True when `box` sits in one of `band`'s columns and meets it in time. */
const liesOn = (box: BoardBox, band: BoardBox): boolean =>
  box.column >= band.column && box.column < band.column + band.span && overlaps(spanOf(box), spanOf(band))

/**
 * The Board's geometry for `doc`: every Day side by side in the planning's
 * order, each showing its visible Tracks in the camp's order, over one time
 * axis shared by all of them. Pure: reads the document, never changes it.
 */
export function layoutBoard(doc: PlanningDoc, options: ViewOptions): BoardLayout {
  const days: BoardDay[] = []
  const columns: BoardColumn[] = []
  doc.days.forEach((day, i) => {
    const ordinal = i + 1
    const tracks = visibleTracks(doc, day.id)
    days.push({ dayId: day.id, ordinal, firstColumn: columns.length, columnCount: tracks.length })
    tracks.forEach((track, t) => {
      columns.push({
        index: columns.length, dayId: day.id, dayOrdinal: ordinal,
        trackId: track.id, trackLabel: track.label, // an out-of-range width is reported by validation, never drawn
        width: isWidth(track.width) ? track.width : null, dayStart: t === 0,
      })
    })
  })

  const resolved = resolveView(doc)
  const start = minutesOf(doc.grid.startTime)
  const find = lookup(doc)

  // nothing orders the bounds: an inverted axis is an empty one, not a
  // negative height
  const end = Math.max(start, minutesOf(doc.grid.endTime))

  // keyed by the id PAIR, never a joined string: a hand-edited id holding
  // the separator could otherwise land an activity in another column
  const columnOf = new Map(columns.map((c) => [JSON.stringify([c.dayId, c.trackId]), c.index]))
  const dayOf = new Map(days.map((d) => [d.dayId, d]))
  const boxes: BoardBox[] = []
  const outOfBounds: OutOfBounds[] = []
  // by content then identifier (model/order.ts), not in the order the document lists them: two replicas may
  // hold the same activities in two orders, and the board must not show it
  // (sync, ticket 02 — lanes, drawing order and every walk read this order)
  for (const activity of sortedBy(doc.activities, compareActivity)) {
    const day = dayOf.get(activity.dayId)
    // One on a Track its Day hides has no column: kept in the document,
    // drawn nowhere — and so nothing to report either. A common one (no
    // Track) is on screen whenever its Day shows any column.
    const column = activity.trackId == null ? undefined : columnOf.get(JSON.stringify([activity.dayId, activity.trackId]))
    const shown = activity.trackId == null ? (day?.columnCount ?? 0) > 0 : column !== undefined
    if (!day || !shown) continue

    const from = minutesOf(activity.start)
    const to = minutesOf(activity.end)
    const number = computeActivityPrefix(doc, activity.id)
    // Past either edge, the reader is TOLD rather than left believing the
    // camp is all there; what does fall on the grid is still drawn.
    if (from < start || to > end) {
      outOfBounds.push({
        activityId: activity.id, dayOrdinal: day.ordinal,
        trackLabel: column === undefined ? null : columns[column].trackLabel,
        number, label: activity.label, start: activity.start, end: activity.end,
      })
    }
    const top = Math.max(from, start)
    const bottom = Math.min(to, end)
    if (bottom <= top) continue

    const color = find.category(activity.categoryId)?.color ?? null
    boxes.push({
      activityId: activity.id,
      // a band spans every column its Day shows — so never into the next Day
      ...(column === undefined
        ? { column: day.firstColumn, span: day.columnCount, common: true }
        : { column, span: 1, common: false }),
      inset: false,
      labelColumn: 0,
      lane: 0,
      lanes: 1,
      offset: top - start,
      height: bottom - top,
      number,
      label: activity.label,
      color,
      ink: color === null ? null : inkOn(color),
      // a Responsible with only a name (a long one was typed in the card) has
      // no initials to print: its name stands in
      responsibles: (activity.responsibleIds ?? []).flatMap((id) => {
        const r = find.responsible(id)
        return r === undefined ? [] : r.abbrev !== '' ? r.abbrev : r.name
      }),
      teams: (activity.teamIds ?? []).flatMap((id) => find.teamName(id) ?? []),
    })
  }
  // in the order the picasso reads: by Day, then by time
  // then the column, then the identifier: never the document's own order
  const reportedColumn = new Map<string, number>()
  for (const o of outOfBounds) {
    const own = doc.activities.find((a) => a.id === o.activityId)
    const c = own?.trackId == null ? undefined : columnOf.get(JSON.stringify([own.dayId, own.trackId]))
    reportedColumn.set(o.activityId, c ?? -1)
  }
  outOfBounds.sort((a, b) => a.dayOrdinal - b.dayOrdinal || minutesOf(a.start) - minutesOf(b.start)
    || reportedColumn.get(a.activityId)! - reportedColumn.get(b.activityId)!
    || compareId({ id: a.activityId }, { id: b.activityId }))

  // then the overlaps, settled within each group that shares a width: a
  // timeline's own boxes, or a Day's bands
  const groups = new Map<string, BoardBox[]>()
  for (const box of boxes) {
    const key = `${box.common ? 'band' : 'column'} ${box.column}`
    const group = groups.get(key)
    if (group) group.push(box)
    else groups.set(key, [box])
  }
  for (const group of groups.values()) {
    const lanes = assignLanes(group.map(spanOf))
    group.forEach((box, i) => Object.assign(box, lanes[i]))
  }

  // a timeline's box meeting a band of its Day is drawn over it, inset
  const bands = boxes.filter((box) => box.common)
  const onTimelines = boxes.filter((box) => !box.common)
  for (const box of onTimelines) box.inset = bands.some((band) => liesOn(box, band))
  // …and a band's name starts over the first of its columns nothing sits
  // on, or it would be hidden under what was lifted to stay readable
  for (const band of bands) {
    const covered = new Set(onTimelines.filter((box) => liesOn(box, band)).map((box) => box.column))
    const free = Array.from({ length: band.span }, (_, i) => i).find((i) => !covered.has(band.column + i))
    band.labelColumn = free ?? 0
  }
  // bands first: drawing order is list order
  boxes.sort((a, b) => Number(b.common) - Number(a.common))

  // the annotations, which join nothing above: no lane, no inset, no number
  const annotations: BoardAnnotation[] = []
  for (const annotation of sortedBy(doc.annotations, compareAnnotation)) {
    const day = dayOf.get(annotation.dayId)
    const column = annotation.trackId == null ? undefined : columnOf.get(JSON.stringify([annotation.dayId, annotation.trackId]))
    const shown = annotation.trackId == null ? (day?.columnCount ?? 0) > 0 : column !== undefined
    if (!day || !shown) continue
    const top = Math.max(minutesOf(annotation.start), start)
    const bottom = Math.min(minutesOf(annotation.end), end)
    if (bottom <= top) continue
    annotations.push({
      annotationId: annotation.id,
      ...(column === undefined
        ? { column: day.firstColumn, span: day.columnCount, common: true }
        : { column, span: 1, common: false }),
      offset: top - start,
      height: bottom - top,
      text: annotation.text,
      align: annotation.align ?? 'left',
    })
  }

  return {
    startTime: doc.grid.startTime,
    endTime: doc.grid.endTime,
    spanMinutes: end - start,
    slotMinutes: stepOf(doc.grid.slotMinutes),
    axisWidth: resolved.axisWidth,
    rowHeight: resolved.rowHeight,
    background: resolved.background,
    days,
    columns,
    gridlines: gridlines(start, end, stepOf(doc.grid.slotMinutes)),
    headerRows: headerRows(doc, days, columns, find, options.names ?? ENGLISH_NAMES),
    boxes,
    annotations,
    blocks: boardBlocks(doc, find, options.surface),
    ...(options.surface === 'paper' && resolved.print.annexe !== null ? { annexe: annexeBlocks(doc, find) } : {}),
    panels: resolved.panels,
    outOfBounds,
    ...(options.mode === 'edit' ? { hiddenMarkers: hiddenMarkers(doc, days), phantomDays: [{ place: 'before' }, { place: 'after' }] satisfies PhantomDay[] } : {}),
  }
}

/** The marker of every Day that shows some Tracks and hides others. A Day
 *  showing none has no column to carry one. */
function hiddenMarkers(doc: PlanningDoc, days: BoardDay[]): HiddenMarker[] {
  return days.flatMap((day) => {
    const hidden = doc.days.find((d) => d.id === day.dayId)?.hiddenTrackIds ?? []
    const tracks = doc.tracks.filter((t) => hidden.includes(t.id)).map((t) => ({ trackId: t.id, label: t.label }))
    return day.columnCount > 0 && tracks.length > 0 ? [{ dayId: day.dayId, column: day.firstColumn + day.columnCount - 1, tracks }] : []
  })
}
