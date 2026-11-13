// SPDX-License-Identifier: MIT
// Where a bloc dropped on the page lands — the inverse of the panels' layout,
// for the « Modifier la disposition » mode, written once and apart from the
// DOM for the reason `landing.ts` is: where a drop goes is not the DOM's
// business. A point and the panels' measured rectangles in, a panel and a
// position out (ruban notes 305).
//
// Pure and DOM-free. Rectangles are whatever space the caller measured in.

import { PANEL_CAPACITY } from '../model.ts'
import type { BlockPlace, ViewBlock } from '../model.ts'

export interface Rect { left: number; top: number; right: number; bottom: number }

/** One panel as the screen shows it: its own rectangle — an empty one is a
 *  drop zone while the mode is on — and the blocs it holds, in order. */
export interface PanelRect extends Rect {
  place: BlockPlace
  blocs: { kind: ViewBlock; rect: Rect }[]
}

/** Where the bloc would go: `index` counts the blocs of that panel the
 *  dragged one is not, as `placeBloc` reads it. `full` is a panel that holds
 *  as many as it may, so a drop there is refused. */
export type BlocLanding =
  | { kind: 'land'; place: BlockPlace; index: number }
  | { kind: 'full'; place: BlockPlace }

const inside = (p: { x: number; y: number }, r: Rect): boolean =>
  p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom

/**
 * The landing for a pointer at `point`, or null over the board and anywhere
 * else that is no panel. The position is read along the panel's own axis — a
 * top or bottom panel is a row, a side one a column (the place implies the
 * orientation) — as the number of the OTHER blocs whose centre the point has
 * passed.
 */
export function landBloc(point: { x: number; y: number }, panels: readonly PanelRect[], dragged: ViewBlock): BlocLanding | null {
  const panel = panels.find((p) => inside(point, p))
  if (panel === undefined) return null
  const others = panel.blocs.filter((b) => b.kind !== dragged)
  if (others.length >= PANEL_CAPACITY) return { kind: 'full', place: panel.place }
  const row = panel.place === 'top' || panel.place === 'bottom'
  const passed = others.filter((b) => row
    ? point.x > (b.rect.left + b.rect.right) / 2
    : point.y > (b.rect.top + b.rect.bottom) / 2)
  return { kind: 'land', place: panel.place, index: passed.length }
}
