// SPDX-License-Identifier: MIT
// How a picasso falls onto paper, as the document declares it: where the header
// band and the time axis repeat across the sheets, and the scale the days print
// at (print notes 358–366). Additive and optional like the paper beside it: no
// format version moves, and a file from before the slice reads as the defaults.

import type { PlanningDoc } from './types.ts'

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
  /** The running header and footer: each switchable, both on by default. The
   *  header's first slot is the camp's title and the footer's are the date of
   *  printing and « feuille x / y »; only the header's other two are free text. */
  header?: boolean
  footer?: boolean
  headerTexts?: { center?: string; right?: string }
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
  headerTexts: { center: string; right: string }
}

export const DEFAULT_PRINT: ResolvedPrint = { band: 'every-row', axis: 'every-sheet', scale: 100, fitHours: true, fitDays: false, header: true, footer: true, headerTexts: { center: '', right: '' } }

/** The settings the document declares, field by field: a value out of its set
 *  (the validator reports it) reads as that field's default. */
export function resolvePrint(doc: PlanningDoc): ResolvedPrint {
  const own = doc.view?.print
  return {
    band: BAND_REPEATS.includes(own?.band as BandRepeat) ? own!.band! : DEFAULT_PRINT.band,
    axis: AXIS_REPEATS.includes(own?.axis as AxisRepeat) ? own!.axis! : DEFAULT_PRINT.axis,
    scale: isScale(own?.scale) ? own!.scale! : DEFAULT_PRINT.scale,
    fitHours: typeof own?.fitHours === 'boolean' ? own.fitHours : DEFAULT_PRINT.fitHours,
    fitDays: typeof own?.fitDays === 'boolean' ? own.fitDays : DEFAULT_PRINT.fitDays,
    header: typeof own?.header === 'boolean' ? own.header : DEFAULT_PRINT.header,
    footer: typeof own?.footer === 'boolean' ? own.footer : DEFAULT_PRINT.footer,
    headerTexts: {
      center: typeof own?.headerTexts?.center === 'string' ? own.headerTexts.center : '',
      right: typeof own?.headerTexts?.right === 'string' ? own.headerTexts.right : '',
    },
  }
}

/** Change any of the settings — or give them all back to the default with
 *  null, leaving no trace in the file. A field set to null is given back on its
 *  own. Pure. */
export function setPrint(doc: PlanningDoc, change: { [K in Exclude<keyof PrintSettings, 'headerTexts'>]?: PrintSettings[K] | null } & { headerTexts?: { center?: string; right?: string } | null } | null): PlanningDoc {
  const view: Record<string, unknown> = { ...(doc.view ?? {}) }
  if (change === null) delete view.print
  else {
    if (change.band != null && !BAND_REPEATS.includes(change.band)) {
      throw new Error(`picasso model: band repeat ${JSON.stringify(change.band)} is not one of ${BAND_REPEATS.join(', ')}`)
    }
    if (change.axis != null && !AXIS_REPEATS.includes(change.axis)) {
      throw new Error(`picasso model: axis repeat ${JSON.stringify(change.axis)} is not one of ${AXIS_REPEATS.join(', ')}`)
    }
    if (change.scale != null && !isScale(change.scale)) {
      throw new Error(`picasso model: scale ${JSON.stringify(change.scale)} is not a percentage from ${SCALE_RANGE.min} to ${SCALE_RANGE.max}`)
    }
    for (const key of ['fitHours', 'fitDays', 'header', 'footer'] as const) {
      if (change[key] != null && typeof change[key] !== 'boolean') {
        throw new Error(`picasso model: ${key} ${JSON.stringify(change[key])} is not true or false`)
      }
    }
    const print: Record<string, unknown> = { ...((view.print ?? {}) as PrintSettings) }
    for (const key of ['band', 'axis', 'scale', 'fitHours', 'fitDays', 'header', 'footer'] as const) {
      if (change[key] === null) delete print[key]
      else if (change[key] !== undefined) print[key] = change[key]
    }
    // the two free slots: a text is kept as typed, an empty one is the default
    // and leaves no trace
    if (change.headerTexts === null) delete print.headerTexts
    else if (change.headerTexts !== undefined) {
      const texts: Record<string, string> = { ...((print.headerTexts ?? {}) as Record<string, string>) }
      for (const slot of ['center', 'right'] as const) {
        const text = change.headerTexts[slot]
        if (text === undefined) continue
        if (typeof text !== 'string') throw new Error(`picasso model: header text ${slot} is not a string`)
        if (text === '') delete texts[slot]
        else texts[slot] = text
      }
      if (Object.keys(texts).length === 0) delete print.headerTexts
      else print.headerTexts = texts
    }
    if (Object.keys(print).length === 0) delete view.print
    else view.print = print
  }
  const next = { ...doc }
  if (Object.keys(view).length === 0) delete next.view
  else next.view = view
  return next
}
