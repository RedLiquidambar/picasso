// SPDX-License-Identifier: MIT
// One colour per person in the room (sync spec, « Presence on the board »;
// stories 57 and 62).
//
// Each person takes the first free place of a palette ordered so that the
// first people get hues far apart (red, green, violet, amber, cyan, magenta...),
// and keeps it while they are present (`ColorBook`): a departure changes
// nobody's colour, and the place it frees goes to the next arrival. The book
// is this screen's own: two screens may show one colleague in two colours,
// by choice (DECISIONS, 2026-12-18) — names and rings still say who is who.
// Twelve colours are told apart; from the thirteenth person on they repeat.

/** Twelve vivid hues, in the order they are handed out: far-apart hues first,
 *  the nearest neighbours of each other (rose after red, blue after cyan) last,
 *  no grey. Each is held to a luminance band — light enough to be seen as a
 *  ring on the dark board (contrast 3 or more) and dark enough to be seen on
 *  the white one — which `tests/peer-colors.test.ts` computes, along with the
 *  distance between every pair. The words of a bubble are black or white,
 *  whichever reads better (`inkFor`). */
export const PEER_PALETTE: readonly string[] = [
  '#f95040', '#00a81c', '#ad68fb', '#b28900', '#009fb8', '#e810e8',
  '#e06400', '#00a37a', '#7c7cf8', '#699e00', '#3d8af7', '#f84891',
]

const channel = (c: number): number => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** WCAG relative luminance of `#rrggbb`. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** WCAG contrast ratio of two `#rrggbb` colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** The words on a coloured chip: black or white, whichever reads better. */
export function inkFor(background: string): '#000000' | '#ffffff' {
  return contrast(background, '#000000') >= contrast(background, '#ffffff') ? '#000000' : '#ffffff'
}

export interface Seat { actor: string; /** when they opened the file, epoch ms */ since?: number }

/** The order people are served in, and stacked in: earliest first. */
export function seatOrder(a: Seat, b: Seat): number {
  // a moment that is not known comes after every one that is
  if ((a.since === undefined) !== (b.since === undefined)) return a.since === undefined ? 1 : -1
  if (a.since !== undefined && b.since !== undefined && a.since !== b.since) return a.since < b.since ? -1 : 1
  return a.actor < b.actor ? -1 : a.actor > b.actor ? 1 : 0
}

/** What this screen remembers of who has which colour. */
export interface ColorBook {
  /** actor → colour for everyone in `people`; whoever has gone is forgotten. */
  assign(people: readonly Seat[]): Map<string, string>
}

export function createColorBook(): ColorBook {
  const size = PEER_PALETTE.length
  const slots = new Map<string, number>()
  return {
    assign(people) {
      const present = new Set(people.map((p) => p.actor))
      for (const actor of [...slots.keys()]) if (!present.has(actor)) slots.delete(actor)
      const taken = new Set(slots.values())
      for (const person of [...people].sort(seatOrder)) {
        if (slots.has(person.actor)) continue
        let slot = 0
        while (taken.has(slot)) slot++
        slots.set(person.actor, slot % size)
        taken.add(slot)
      }
      return new Map(people.map((p) => [p.actor, PEER_PALETTE[slots.get(p.actor)!]] as const))
    },
  }
}
