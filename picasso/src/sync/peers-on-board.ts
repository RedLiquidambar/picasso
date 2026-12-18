// SPDX-License-Identifier: MIT
// Who is where on the board, as plain data (sync spec, « Presence on the
// board »; stories 57-63, ticket 08).
//
// What presence says — a pseudonym, the identifiers a person has selected, a
// « tab in the background » flag, when they opened the file — goes in, and
// what the board and the list must show comes out: for each selected box the
// rings it wears, for each person the ONE box that carries their bubble, and
// the list of people with their colour. The painter does nothing else than
// copy it onto nodes; every rule is here, and tested without a browser.
//
//   - a ring on every box a colleague has selected, in their colour;
//   - their pseudonym in a bubble on the FIRST box of their selection in
//     reading order — so a lasso over a whole Day carries one bubble, not
//     forty — and on that box only;
//   - rings and bubbles of several people on one box stack in the order the
//     people came (earliest nearest the box), the same on every screen;
//   - a person never rings their own selection with a colleague's colour: the
//     selection ring is theirs already;
//   - a box that is not on the board (deleted meanwhile, on a hidden Track)
//     carries nothing, and a selection of only such boxes carries no bubble.

import { createColorBook, seatOrder } from './peer-colors.ts'
import type { ColorBook } from './peer-colors.ts'

/** What presence says about one person. */
export interface PresentPerson {
  actor: string
  name: string
  /** When they opened the file, epoch ms (the stamp's `o`). */
  since?: number
  /** The identifiers they have selected. */
  sel: readonly string[]
  /** Their tab is in the background: dimmed in the list, not gone. */
  away?: boolean
  /** This screen's own person. */
  me?: boolean
}

export interface PersonView {
  actor: string
  name: string
  color: string
  away: boolean
  me: boolean
}

export interface BoxMark {
  /** Whose ring this box wears, earliest person first. */
  rings: { actor: string; color: string }[]
  /** Whose bubble sits on this box, earliest person first (the one nearest the corner). */
  bubbles: { actor: string; name: string; color: string }[]
}

export interface BoardPeers {
  /** Everyone present, this screen's person first, then in order of arrival. */
  people: PersonView[]
  /** By box (activity or annotation) identifier; only boxes that carry something. */
  boxes: Map<string, BoxMark>
}

/** @param order the board's reading order (`readingOrder(layout)` ids) */
/** @param book remembers who has which colour between looks: hand the same one each time */
export function peersOnBoard(present: readonly PresentPerson[], order: readonly string[], book: ColorBook = createColorBook()): BoardPeers {
  const colors = book.assign(present)
  const rank = new Map(order.map((id, i) => [id, i] as const))
  const ordered = [...present].sort(seatOrder)
  const boxes = new Map<string, BoxMark>()
  const markOf = (id: string): BoxMark => {
    let mark = boxes.get(id)
    if (mark === undefined) boxes.set(id, mark = { rings: [], bubbles: [] })
    return mark
  }
  for (const person of ordered) {
    if (person.me === true) continue
    const color = colors.get(person.actor)!
    const held = [...new Set(person.sel)].filter((id) => rank.has(id)).sort((a, b) => rank.get(a)! - rank.get(b)!)
    held.forEach((id, i) => {
      const mark = markOf(id)
      mark.rings.push({ actor: person.actor, color })
      if (i === 0) mark.bubbles.push({ actor: person.actor, name: person.name, color })
    })
  }
  const view = (p: PresentPerson): PersonView => ({ actor: p.actor, name: p.name, color: colors.get(p.actor)!, away: p.away === true, me: p.me === true })
  return {
    people: [...ordered.filter((p) => p.me === true), ...ordered.filter((p) => p.me !== true)].map(view),
    boxes,
  }
}
