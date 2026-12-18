// SPDX-License-Identifier: MIT
// One colour per person in the room (sync spec, « Presence on the board »;
// stories 57 and 62).
//
// A colour is a hash of the session's identifier, SHIFTED ON COLLISION: the
// hash gives a person's wanted slot in the palette, and if another person
// already holds it the next free one is taken.
//
// A colour, once given, is KEPT while its person is present (`ColorBook`):
// neither a newcomer nor a departure changes anyone's colour. Newcomers heard
// together are served in the order they came (`since`, then actor).
//
// HONEST LIMIT: screens agree when they have seen the same arrivals and
// departures in the same order. A screen that opens later sees everyone at
// once and serves them in `seatOrder`, which can differ from a screen that
// watched someone leave and freed a slot. The rule is kept simple (no
// negotiation over the wire), so such a disagreement is rare — it needs a
// hash collision AND a departure — and costs only that two screens show one
// colleague in two colours; names and rings still say who is who.
//
// The relay sets no ceiling on the people in a room (it only counts them, up
// to « 5+ »): the palette holds twelve colours that are told apart, which is
// more than a camp's leaders will ever be together on one picasso; a
// thirteenth person repeats a colour rather than being refused one.

/** Twelve hues, each held to a narrow band of luminance: dark enough for white
 *  words in a bubble (contrast 4.5 or more) and light enough for a ring to be
 *  seen on the dark board (3 or more) — `tests/peer-colors.test.ts` computes
 *  both, against the light and the dark board. Not the activities' pastels. */
export const PEER_PALETTE: readonly string[] = [
  '#d03325', '#256cd0', '#167e53', '#9a3cdd', '#98641b', '#d0256c',
  '#177982', '#665ae2', '#6d7515', '#bf22b2', '#417e16', '#6b7280',
]

export interface Seat { actor: string; /** when they opened the file, epoch ms */ since?: number }

/** FNV-1a, 32 bits: stable across engines, which `% palette.length` is all that matters of. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

/** The order people are served in, and stacked in: earliest first. */
export function seatOrder(a: Seat, b: Seat): number {
  const x = a.since ?? Infinity, y = b.since ?? Infinity
  if (x !== y) return x < y ? -1 : 1
  return a.actor < b.actor ? -1 : a.actor > b.actor ? 1 : 0
}

/** What this screen remembers of who has which colour. */
export interface ColorBook {
  /** actor → colour for everyone in `people`. A colour given to someone is
   *  kept for as long as they stay; whoever has gone is forgotten. */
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
        let slot = hash(person.actor) % size
        // shift on collision; once every slot is held (a room bigger than the
        // palette) the colour repeats, from the wanted slot
        for (let tries = 0; tries < size && taken.has(slot); tries++) slot = (slot + 1) % size
        slots.set(person.actor, slot)
        taken.add(slot)
      }
      return new Map(people.map((p) => [p.actor, PEER_PALETTE[slots.get(p.actor)!]] as const))
    },
  }
}

/** One look at a room with nobody remembered: the colours it would have if
 *  everyone arrived in `seatOrder`. */
export function assignColors(people: readonly Seat[]): Map<string, string> {
  return createColorBook().assign(people)
}
