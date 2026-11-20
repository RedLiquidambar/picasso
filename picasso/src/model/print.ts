// SPDX-License-Identifier: MIT
// How a picasso falls onto paper, as the document declares it: where the header
// band and the time axis repeat across the sheets, and the scale the days print
// at (print notes 358–366). Additive and optional like the paper beside it: no
// format version moves, and a file from before the slice reads as the defaults.

import type { PlanningDoc } from './types.ts'
import { VIEW_BLOCKS } from './view.ts'
import type { BlockPlace, ViewBlock } from './view.ts'

/** The header band repeats DOWN: on every row of sheets, or only on the first
 *  row — the top of the day. */
export const BAND_REPEATS = ['every-row', 'first-row'] as const
export type BandRepeat = (typeof BAND_REPEATS)[number]

/** The time axis repeats ACROSS: on every sheet, only on the first sheet of a
 *  row, or on both edges of every sheet. */
export const AXIS_REPEATS = ['every-sheet', 'first-sheet', 'both-edges'] as const
export type AxisRepeat = (typeof AXIS_REPEATS)[number]

/** « Échelle des jours », in percent of the board at 100 %. */
export const SCALE_RANGE = { min: 10, max: 400 } as const
export const isScale = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= SCALE_RANGE.min && v <= SCALE_RANGE.max

/** The families a slot may be set in: three the browser always has, and five
 *  the web-safe names a leader knows. */
export const FONT_FAMILIES = ['sans', 'serif', 'mono', 'arial', 'georgia', 'times', 'verdana', 'courier'] as const
export type FontFamily = (typeof FONT_FAMILIES)[number]
/** A slot's font size, in points. */
export const FONT_SIZE_RANGE = { min: 5, max: 48 } as const
export const isFontSize = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= FONT_SIZE_RANGE.min && v <= FONT_SIZE_RANGE.max
/** The air between a running band and the planning, in millimetres. */
export const GAP_RANGE = { min: 0, max: 30 } as const
export const isGap = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= GAP_RANGE.min && v <= GAP_RANGE.max
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)

/** What a slot may say besides words of its own: each token is replaced when a
 *  sheet is drawn. A slot holds free text, one token, or a mix of them. */
export const SLOT_TOKENS = ['{title}', '{date}', '{page}', '{pages}', '{sheet}', '{summary}'] as const

/** One of a running band's three slots: what it says and the type it says it in.
 *  The three of a band differ — the title wants a bigger font than the date. */
export interface Slot {
  text: string
  family: FontFamily
  size: number
  bold: boolean
  italic: boolean
  underline: boolean
  color: string
}
export type Slots = [Slot, Slot, Slot]

const PLAIN: Omit<Slot, 'text'> = { family: 'sans', size: 7, bold: false, italic: false, underline: false, color: '#444444' }
export const DEFAULT_HEADER_SLOTS: Slots = [
  { text: '{title}', ...PLAIN, size: 10, bold: true }, { text: '', ...PLAIN }, { text: '', ...PLAIN },
]
export const DEFAULT_FOOTER_SLOTS: Slots = [
  { text: '{date}', ...PLAIN }, { text: '{summary}', ...PLAIN }, { text: '{sheet}', ...PLAIN },
]

/** A paper panel's size, in the board's font-size unit `u` (12.8px at 100 %):
 *  its width for left and right, its height for top and bottom. Its own, apart
 *  from the screen's panels — a printout and a working view are two documents. */
export const PAPER_PANEL_RANGE = { min: 3, max: 120 } as const
export const isPaperPanel = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= PAPER_PANEL_RANGE.min && v <= PAPER_PANEL_RANGE.max
const PLACES: readonly BlockPlace[] = ['top', 'bottom', 'left', 'right']

/** Where a bloc stands on the annexe sheet, in whole millimetres from the margin. */
export interface AnnexePosition { x: number; y: number }
/** The annexe sheet as the file stores it: its presence is the sheet, and each
 *  bloc on it has a place. Absent = no annexe. */
export interface AnnexeSettings { blocs?: Partial<Record<ViewBlock, AnnexePosition>> }
export type Annexe = { blocs: Partial<Record<ViewBlock, AnnexePosition>> }
const isCoordinate = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0
export const isAnnexePosition = (v: unknown): v is AnnexePosition =>
  typeof v === 'object' && v !== null && isCoordinate((v as AnnexePosition).x) && isCoordinate((v as AnnexePosition).y)
/** Whether `v` is a stored annexe: an object whose blocs are known and placed in whole millimetres. */
export const isAnnexe = (v: unknown): boolean => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const blocs = (v as AnnexeSettings).blocs
  if (blocs === undefined) return true
  return typeof blocs === 'object' && blocs !== null && !Array.isArray(blocs)
    && Object.entries(blocs).every(([k, p]) => (VIEW_BLOCKS as readonly string[]).includes(k) && isAnnexePosition(p))
}

/** The print settings as the file stores them — sparse. */
export interface PrintSettings {
  band?: BandRepeat
  axis?: AxisRepeat
  /** « Échelle des jours », set by hand: read only when neither fit is on. */
  scale?: number
  /** All the camp's hours on one sheet's height; all its Days on one sheet's
   *  width (the two fit icons). Absent = hours fit, days free. */
  fitHours?: boolean
  fitDays?: boolean
  /** The running header and footer: each switchable, both on by default, each
   *  with three slots read left to right and a type of its own. */
  header?: boolean
  footer?: boolean
  /** The air between each band and the planning, in millimetres. */
  headerGap?: number
  footerGap?: number
  /** Each band's three slots, sparse: only what differs from the default. */
  headerSlots?: Partial<Slot>[]
  footerSlots?: Partial<Slot>[]
  panels?: Partial<Record<BlockPlace, number>>
  /** The annexe sheet, when there is one (print notes 377). */
  annexe?: AnnexeSettings
}

export interface ResolvedPrint {
  band: BandRepeat
  axis: AxisRepeat
  /** Percent — what a leader typed, which counts only when neither fit is on. */
  scale: number
  fitHours: boolean
  fitDays: boolean
  header: boolean
  footer: boolean
  headerGap: number
  footerGap: number
  headerSlots: Slots
  footerSlots: Slots
  /** Each paper panel's size in `u`, or null for the default. */
  panels: Record<BlockPlace, number | null>
  /** The annexe sheet and the blocs on it, or null for none. */
  annexe: Annexe | null
}

export const DEFAULT_PRINT: ResolvedPrint = {
  band: 'every-row', axis: 'every-sheet', scale: 100, fitHours: true, fitDays: false, header: true, footer: true,
  // the header names the camp; the footer says when it was printed, what the
  // sheets show of the picasso, and which sheet this is
  headerGap: 2, footerGap: 2, headerSlots: DEFAULT_HEADER_SLOTS, footerSlots: DEFAULT_FOOTER_SLOTS,
  panels: { top: null, bottom: null, left: null, right: null },
  annexe: null,
}

const FIELD_OK: { [K in keyof Slot]: (v: unknown) => boolean } = {
  text: (v) => typeof v === 'string',
  family: (v) => FONT_FAMILIES.includes(v as FontFamily),
  size: isFontSize,
  bold: (v) => typeof v === 'boolean',
  italic: (v) => typeof v === 'boolean',
  underline: (v) => typeof v === 'boolean',
  color: isHex,
}
const SLOT_FIELDS = Object.keys(FIELD_OK) as (keyof Slot)[]

/** Whether `v` is a stored band: three objects, each holding only valid fields. */
export const isSlotPatches = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 3 && v.every((p) => typeof p === 'object' && p !== null && !Array.isArray(p)
    && SLOT_FIELDS.every((f) => (p as Record<string, unknown>)[f] === undefined || FIELD_OK[f]((p as Record<string, unknown>)[f])))

/** A band's slots as stored, laid over the defaults field by field. */
const slotsOf = (v: unknown, defaults: Slots): Slots => {
  if (!Array.isArray(v)) return defaults
  const one = (patch: unknown, base: Slot): Slot => {
    const out = { ...base } as Record<string, unknown>
    if (typeof patch === 'object' && patch !== null) {
      for (const f of SLOT_FIELDS) {
        const x = (patch as Record<string, unknown>)[f]
        if (x !== undefined && FIELD_OK[f](x)) out[f] = x
      }
    }
    return out as unknown as Slot
  }
  return [one(v[0], defaults[0]), one(v[1], defaults[1]), one(v[2], defaults[2])]
}

/** What differs from the defaults, slot by slot — and nothing at all when
 *  nothing does, so that an untouched band leaves no trace in the file. */
const patchesOf = (slots: Slots, defaults: Slots): Partial<Slot>[] | null => {
  const patches = slots.map((slot, i) => {
    const patch: Record<string, unknown> = {}
    for (const f of SLOT_FIELDS) if (slot[f] !== defaults[i][f]) patch[f] = slot[f]
    return patch as Partial<Slot>
  })
  return patches.every((p) => Object.keys(p).length === 0) ? null : patches
}

/** The annexe as read: what is stored, less any bloc the model cannot place. */
const annexeOf = (v: unknown): Annexe | null => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const out: Annexe = { blocs: {} }
  const blocs = (v as AnnexeSettings).blocs
  if (typeof blocs === 'object' && blocs !== null) {
    for (const block of VIEW_BLOCKS) {
      const at = (blocs as Record<string, unknown>)[block]
      if (isAnnexePosition(at)) out.blocs[block] = { x: at.x, y: at.y }
    }
  }
  return out
}

/** The settings the document declares, field by field: a value out of its set
 *  (the validator reports it) reads as that field's default. */
export function resolvePrint(doc: PlanningDoc): ResolvedPrint {
  const own = doc.view?.print
  const panels = {} as Record<BlockPlace, number | null>
  for (const place of PLACES) panels[place] = isPaperPanel(own?.panels?.[place]) ? own!.panels![place]! : null
  return {
    band: BAND_REPEATS.includes(own?.band as BandRepeat) ? own!.band! : DEFAULT_PRINT.band,
    axis: AXIS_REPEATS.includes(own?.axis as AxisRepeat) ? own!.axis! : DEFAULT_PRINT.axis,
    scale: isScale(own?.scale) ? own!.scale! : DEFAULT_PRINT.scale,
    fitHours: typeof own?.fitHours === 'boolean' ? own.fitHours : DEFAULT_PRINT.fitHours,
    fitDays: typeof own?.fitDays === 'boolean' ? own.fitDays : DEFAULT_PRINT.fitDays,
    header: typeof own?.header === 'boolean' ? own.header : DEFAULT_PRINT.header,
    footer: typeof own?.footer === 'boolean' ? own.footer : DEFAULT_PRINT.footer,
    headerGap: isGap(own?.headerGap) ? own.headerGap : DEFAULT_PRINT.headerGap,
    footerGap: isGap(own?.footerGap) ? own.footerGap : DEFAULT_PRINT.footerGap,
    headerSlots: slotsOf(own?.headerSlots, DEFAULT_HEADER_SLOTS),
    footerSlots: slotsOf(own?.footerSlots, DEFAULT_FOOTER_SLOTS),
    panels,
    annexe: annexeOf(own?.annexe),
  }
}

/** What `setPrint` takes: any field, or null to give that field back. */
export type PrintChange = { [K in Exclude<keyof PrintSettings, 'panels' | 'headerSlots' | 'footerSlots' | 'annexe'>]?: PrintSettings[K] | null }
  & { annexe?: Annexe | null }
  & { headerSlots?: Slots | null; footerSlots?: Slots | null }
  & { panels?: { [P in BlockPlace]?: number | null } | null }

/** Change any of the settings — or give them all back to the default with
 *  null, leaving no trace in the file. A field set to null, or set to what the
 *  default already is, is given back on its own. Pure. */
export function setPrint(doc: PlanningDoc, change: PrintChange | null): PlanningDoc {
  const view: Record<string, unknown> = { ...(doc.view ?? {}) }
  if (change === null) delete view.print
  else {
    const bad = (what: string, value: unknown, says: string): never => {
      throw new Error(`picasso model: ${what} ${JSON.stringify(value)} is not ${says}`)
    }
    const checks: { [K in keyof PrintChange]?: (v: never) => boolean } = {
      band: (v: BandRepeat) => BAND_REPEATS.includes(v),
      axis: (v: AxisRepeat) => AXIS_REPEATS.includes(v),
      scale: isScale as (v: never) => boolean,
      fitHours: (v: unknown) => typeof v === 'boolean',
      fitDays: (v: unknown) => typeof v === 'boolean',
      header: (v: unknown) => typeof v === 'boolean',
      footer: (v: unknown) => typeof v === 'boolean',
      headerGap: isGap as (v: never) => boolean,
      footerGap: isGap as (v: never) => boolean,
    }
    const print: Record<string, unknown> = { ...((view.print ?? {}) as PrintSettings) }
    for (const key of Object.keys(checks) as (keyof typeof checks)[]) {
      const value = change[key]
      if (value === undefined) continue
      if (value === null) { delete print[key]; continue }
      if (!(checks[key] as (v: unknown) => boolean)(value)) bad(key, value, 'a value this setting can hold')
      // what the default already says leaves no trace in the file
      if (JSON.stringify(value) === JSON.stringify(DEFAULT_PRINT[key as keyof ResolvedPrint])) delete print[key]
      else print[key] = value
    }
    // a band's slots arrive whole and are kept as what differs from the default
    for (const [key, defaults] of [['headerSlots', DEFAULT_HEADER_SLOTS], ['footerSlots', DEFAULT_FOOTER_SLOTS]] as const) {
      const slots = change[key]
      if (slots === undefined) continue
      if (slots === null) { delete print[key]; continue }
      const whole = Array.isArray(slots) && slots.length === 3 && slots.every((sl) => SLOT_FIELDS.every((f) => FIELD_OK[f]((sl as unknown as Record<string, unknown>)[f])))
      if (!whole) bad(key, slots, 'three slots, each with a text and a valid type')
      const patches = patchesOf(slots, defaults)
      if (patches === null) delete print[key]
      else print[key] = patches
    }
    // the annexe arrives whole: present with its blocs, or null for none
    if (change.annexe === null) delete print.annexe
    else if (change.annexe !== undefined) {
      if (!isAnnexe(change.annexe)) bad('annexe', change.annexe, 'blocs placed in whole millimetres')
      print.annexe = change.annexe
    }
    if (change.panels === null) delete print.panels
    else if (change.panels !== undefined) {
      const panels: Record<string, number> = { ...((print.panels ?? {}) as Record<string, number>) }
      for (const place of PLACES) {
        const size = change.panels[place]
        if (size === undefined) continue
        if (size === null) delete panels[place]
        else if (!isPaperPanel(size)) bad(`${place} panel size`, size, `a size from ${PAPER_PANEL_RANGE.min} to ${PAPER_PANEL_RANGE.max}`)
        else panels[place] = size
      }
      if (Object.keys(panels).length === 0) delete print.panels
      else print.panels = panels
    }
    if (Object.keys(print).length === 0) delete view.print
    else view.print = print
  }
  const next = { ...doc }
  if (Object.keys(view).length === 0) delete next.view
  else next.view = view
  return next
}
