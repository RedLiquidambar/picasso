// SPDX-License-Identifier: MIT
// One icon as an SVG node, from the shapes in `glyphs.ts`: monochrome on
// `currentColor`, 16px by default, and never an image the file would have to
// carry (notes 277). Built with `createElementNS` and attributes only.

import { GLYPHS } from './glyphs.ts'
import type { GlyphName } from './glyphs.ts'

const NS = 'http://www.w3.org/2000/svg'

export function icon(name: GlyphName): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('class', 'picasso-icon')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  for (const d of GLYPHS[name]) {
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}
