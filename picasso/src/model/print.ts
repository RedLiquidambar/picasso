// SPDX-License-Identifier: MIT
// How a picasso falls onto paper, as the document declares it: where the header
// band and the time axis repeat across the sheets, and the scale the days print
// at (print notes 358–366). Additive and optional like the paper beside it: no
// format version moves, and a file from before the slice reads as the defaults.

import type { PlanningDoc } from './types.ts'
import type { BlockPlace } from './view.ts'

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

/** The running bands' type: three families the browser always has. */
export const FONT_FAMILIES = ['sans', 'serif', 'mono'] as const
export type FontFamily = (typeof FONT_FAMILIES)[number]
/** A band's font size, in points. */
export const FONT_SIZE_RANGE = { min: 5, max: 24 } as const
export const isFontSize = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= FONT_SIZE_RANGE.min && v <= FONT_SIZE_RANGE.max

/** What a slot may say besides words of its own: each token is replaced when a
 *  sheet is drawn. A slot holds free text, one token, or a mix of them. */
export const SLOT_TOKENS = ['{title}', '{date}', '{sheet}', '{summary}'] as const

/** A paper panel's size, in the board's font-size unit `u` (12.8px at 100 %):
 *  its width for left and right, its height for top and bottom. Its own, apart
 *  from the screen's panels — a printout and a working view are two documents. */
export const PAPER_PANEL_RANGE = { min: 3, max: 120 } as const
export const isPaperPanel = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= PAPER_PANEL_RANGE.min && v <= PAPER_PANEL_RANGE.max
const PLACES: readonly BlockPlace[] = ['top', 'bottom', 'left', 'right']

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
  headerSlots?: string[]
  footerSlots?: string[]
  headerSize?: number
  footerSize?: number
  headerFamily?: FontFamily
  footerFamily?: FontFamily
  panels?: Partial<Record<BlockPlace, number>>
}

export type Slots = [string, string, string]

export interface ResolvedPrint {
  band: BandRepeat
  axis: AxisRepeat
  /** Percent — what a leader typed, which counts only when neither fit is on. */
  scale: number
  fitHours: boolean
  fitDays: boolean
  header: boolean
  footer: boolean
  headerSlots: Slots
  footerSlots: Slots
  headerSize: number
  footerSize: number
  headerFamily: FontFamily
  footerFamily: FontFamily
  /** Each paper panel's size in `u`, or null for the default. */
  panels: Record<BlockPlace, number | null>
}

export const DEFAULT_PRINT: ResolvedPrint = {
  band: 'every-row', axis: 'every-sheet', scale: 100, fitHours: true, fitDays: false, header: true, footer: true,
  // the header names the camp; the footer says when it was printed, what the
  // sheets show of the picasso, and which sheet this is
  headerSlots: ['{title}', '', ''], footerSlots: ['{date}', '{summary}', '{sheet}'],
  headerSize: 7, footerSize: 7, headerFamily: 'sans', footerFamily: 'sans',
  panels: { top: null, bottom: null, left: null, right: null },
}

const isSlots = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'string')
const slotsOf = (v: unknown, fallback: Slots): Slots =>
  isSlots(v) ? [(v as string[])[0], (v as string[])[1], (v as string[])[2]] : fallback

/** The settings the document declares, field by field: a value out of its set
 *  (the validator reports it) reads as that field's default. */
export function resolvePrint(doc: PlanningDoc): ResolvedPrint {
  const own = doc.view?.print
  const family = (v: unknown, fallback: FontFamily) => FONT_FAMILIES.includes(v as FontFamily) ? v as FontFamily : fallback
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
    headerSlots: slotsOf(own?.headerSlots, DEFAULT_PRINT.headerSlots),
    footerSlots: slotsOf(own?.footerSlots, DEFAULT_PRINT.footerSlots),
    headerSize: isFontSize(own?.headerSize) ? own.headerSize : DEFAULT_PRINT.headerSize,
    footerSize: isFontSize(own?.footerSize) ? own.footerSize : DEFAULT_PRINT.footerSize,
    headerFamily: family(own?.headerFamily, DEFAULT_PRINT.headerFamily),
    footerFamily: family(own?.footerFamily, DEFAULT_PRINT.footerFamily),
    panels,
  }
}

/** What `setPrint` takes: any field, or null to give that field back. */
export type PrintChange = { [K in Exclude<keyof PrintSettings, 'panels'>]?: PrintSettings[K] | null }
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
      headerSlots: isSlots,
      footerSlots: isSlots,
      headerSize: isFontSize as (v: never) => boolean,
      footerSize: isFontSize as (v: never) => boolean,
      headerFamily: (v: FontFamily) => FONT_FAMILIES.includes(v),
      footerFamily: (v: FontFamily) => FONT_FAMILIES.includes(v),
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
