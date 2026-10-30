// SPDX-License-Identifier: MIT
// How far the board is zoomed, and where that is remembered.
//
// Reader-local, like the theme and the mode (docs/PLATFORM.md §3): a leader
// zooms to suit THEIR screen, so the number lives in this machine's storage
// under one global key — a zoom that suits a laptop suits every planning
// opened on it — and never in the file (notes 233). The storage is passed in,
// as `mode.ts` does, so this stays arithmetic a test can drive with a Map.

import type { ModeMemory } from './mode.ts'

/** The range and the step, in percent (notes 227). The floor is there for
 *  correctness — a zoom of zero would divide by zero in the metrics — not
 *  as a feature. */
export const ZOOM_MIN = 20
export const ZOOM_MAX = 300
export const ZOOM_STEP = 10
export const ZOOM_DEFAULT = 100

export const zoomKey = 'picasso-zoom'

/** `percent` as a zoom the board can show: a whole number of steps inside the
 *  range. Anything that is not a finite number reads as the default. */
export function clampZoom(percent: number): number {
  if (!Number.isFinite(percent)) return ZOOM_DEFAULT
  const stepped = Math.round(percent / ZOOM_STEP) * ZOOM_STEP
  return Math.min(Math.max(stepped, ZOOM_MIN), ZOOM_MAX)
}

/** The zoom this machine last chose; 100 when none was, or when what is
 *  stored is not a number — a value written by hand or by a later version. */
export function openingZoom(memory: ModeMemory): number {
  const stored = memory.get(zoomKey)
  if (stored === null || stored.trim() === '') return ZOOM_DEFAULT
  const percent = Number(stored)
  return Number.isFinite(percent) ? clampZoom(percent) : ZOOM_DEFAULT
}

/** Remember the zoom for the next opening on this machine. */
export function rememberZoom(memory: ModeMemory, percent: number): void {
  memory.set(zoomKey, String(clampZoom(percent)))
}
