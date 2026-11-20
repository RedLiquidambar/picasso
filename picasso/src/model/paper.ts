// SPDX-License-Identifier: MIT
// The paper a picasso is printed on, as the document declares it: a size from
// A1 to A5, an orientation and four margins in millimetres, so that a
// co-leader prints the picasso as it was designed and a PDF does not depend on
// who exported it (print notes 367–369). Additive and optional: no format
// version moves, and a file from before this slice reads as the defaults.

import type { PlanningDoc } from './types.ts'

export const PAPER_SIZES = ['A1', 'A2', 'A3', 'A4', 'A5'] as const
export type PaperSize = (typeof PAPER_SIZES)[number]

export const ORIENTATIONS = ['landscape', 'portrait'] as const
export type Orientation = (typeof ORIENTATIONS)[number]

export const MARGIN_SIDES = ['top', 'right', 'bottom', 'left'] as const
export type MarginSide = (typeof MARGIN_SIDES)[number]

/** The margins as the file stores them: any side may be missing. */
export type Margins = Partial<Record<MarginSide, number>>

/** The paper as the file stores it — sparse. */
export interface Paper {
  size?: PaperSize
  orientation?: Orientation
  margins?: Margins
}

/** The paper with every default applied: what a renderer reads. */
export interface ResolvedPaper {
  size: PaperSize
  orientation: Orientation
  margins: Record<MarginSide, number>
}

export const DEFAULT_PAPER: ResolvedPaper = {
  size: 'A4',
  orientation: 'landscape',
  margins: { top: 10, right: 10, bottom: 10, left: 10 },
}

/** The ISO dimensions, portrait, in millimetres. */
const PORTRAIT_MM: Record<PaperSize, { width: number; height: number }> = {
  A1: { width: 594, height: 841 },
  A2: { width: 420, height: 594 },
  A3: { width: 297, height: 420 },
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
}

/** What a margin may be: a hand-edited file holding more is reported rather
 *  than drawn. */
export const MARGIN_RANGE = { min: 0, max: 100 } as const

export const isMargin = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= MARGIN_RANGE.min && v <= MARGIN_RANGE.max

/** The sheet's width and height in millimetres, orientation applied. */
export function paperMillimetres(paper: ResolvedPaper): { width: number; height: number } {
  const { width, height } = PORTRAIT_MM[paper.size]
  return paper.orientation === 'portrait' ? { width, height } : { width: height, height: width }
}

/** The paper the document declares, field by field: a value out of its set
 *  (the validator reports it) reads as that field's default. */
export function resolvePaper(doc: PlanningDoc): ResolvedPaper {
  const own = doc.view?.paper
  const margins = {} as Record<MarginSide, number>
  for (const side of MARGIN_SIDES) {
    const m = own?.margins?.[side]
    margins[side] = isMargin(m) ? m : DEFAULT_PAPER.margins[side]
  }
  return {
    size: PAPER_SIZES.includes(own?.size as PaperSize) ? own!.size! : DEFAULT_PAPER.size,
    orientation: ORIENTATIONS.includes(own?.orientation as Orientation) ? own!.orientation! : DEFAULT_PAPER.orientation,
    margins,
  }
}

/**
 * Change any of the paper's size, orientation and margins — or give the whole
 * paper back to the default with null, leaving no trace in the file. Only what
 * is given is written; the rest keeps what the file held. Pure.
 */
export function setPaper(doc: PlanningDoc, change: Paper | null): PlanningDoc {
  const view: Record<string, unknown> = { ...(doc.view ?? {}) }
  if (change === null) delete view.paper
  else {
    if (change.size !== undefined && !PAPER_SIZES.includes(change.size)) {
      throw new Error(`picasso model: paper size ${JSON.stringify(change.size)} is not one of ${PAPER_SIZES.join(', ')}`)
    }
    if (change.orientation !== undefined && !ORIENTATIONS.includes(change.orientation)) {
      throw new Error(`picasso model: orientation ${JSON.stringify(change.orientation)} is not one of ${ORIENTATIONS.join(', ')}`)
    }
    for (const side of MARGIN_SIDES) {
      const m = change.margins?.[side]
      if (m !== undefined && !isMargin(m)) {
        throw new Error(`picasso model: margin ${side} ${JSON.stringify(m)} is not a number of millimetres from ${MARGIN_RANGE.min} to ${MARGIN_RANGE.max}`)
      }
    }
    const held = (view.paper ?? {}) as Paper
    const paper: Paper = { ...held }
    if (change.size !== undefined) paper.size = change.size
    if (change.orientation !== undefined) paper.orientation = change.orientation
    if (change.margins !== undefined) {
      const margins: Margins = { ...(held.margins ?? {}) }
      for (const side of MARGIN_SIDES) if (change.margins[side] !== undefined) margins[side] = change.margins[side]
      paper.margins = margins
    }
    if (paper.margins !== undefined && Object.keys(paper.margins).length === 0) delete paper.margins
    if (Object.keys(paper).length === 0) delete view.paper
    else view.paper = paper
  }
  const next = { ...doc }
  if (Object.keys(view).length === 0) delete next.view
  else next.view = view
  return next
}
