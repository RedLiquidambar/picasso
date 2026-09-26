// SPDX-License-Identifier: MIT
// Which text colour reads on a Category's colour. Computed with the rest of
// the geometry, not left to each surface: a Category colour is the leader's
// free choice, and the phone view and the printout must make the same call
// the screen does.

/** Dark text or light text. */
export type Ink = 'dark' | 'light'

/** "#rgb" or "#rrggbb" as three 0–255 channels, or null for anything else
 *  (a CSS name, a typo): the Board can still paint it, it just can't
 *  measure it. */
function channels(color: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1]
  if (!hex) return null
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.04045) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/**
 * The ink with the higher WCAG contrast on `color`. Dark when the colour
 * can't be measured — Category colours are mostly the pale fills of a
 * spreadsheet, so that is the likelier right answer.
 */
export function inkOn(color: string): Ink {
  const rgb = channels(color)
  if (!rgb) return 'dark'
  const l = luminance(rgb)
  const onBlack = (l + 0.05) / 0.05
  const onWhite = 1.05 / (l + 0.05)
  return onBlack >= onWhite ? 'dark' : 'light'
}
