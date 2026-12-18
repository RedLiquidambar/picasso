// SPDX-License-Identifier: MIT
// What the first row says about who is here (sync, ticket 08, follow-up): one
// round badge per person, in their colour, holding the first two letters of
// their pseudonym; and, on hover or focus, a vertical list with the whole
// names. Pure data: the bar only copies it onto nodes.
//
// Two people with the same initials stay apart by colour (the palette hands
// out distinct ones), and by the list.

import { inkFor } from './peer-colors.ts'
import type { PersonView } from './peers-on-board.ts'
import { GUEST_NAME } from './offer.ts'

/** The first two letters of a name, in capitals. Cut by user-perceived
 *  character, never inside an astral character or a letter and its accent;
 *  signs and spaces in front are skipped (« J-P » reads « JP »). A name of one
 *  letter gives one. */
export function initialsOf(name: string): string {
  // `toUpperCase`, never `toLocaleUpperCase`: the machine's language must not
  // decide what a colleague's badge says (« ilker » is « IL » everywhere, not
  // « İL » on a Turkish one). Done BEFORE cutting, so « ß » (« SS ») is two
  // letters at most, never the third that would spill out of the badge.
  const parts = graphemes(name.trim().toUpperCase())
  const letters = parts.filter((c) => /^[\p{L}\p{N}]/u.test(c))
  return (letters.length > 0 ? letters : parts.filter((c) => c.trim() !== '')).slice(0, 2).join('')
}

/** User-perceived characters: a letter keeps its accent, an astral character
 *  stays whole. Without `Intl.Segmenter`, a letter and the combining marks
 *  that follow it. */
function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
  }
  return text.match(/\P{M}\p{M}*/gu) ?? []
}

export interface Badge {
  initials: string
  color: string
  /** The words on the badge: black or white, whichever reads better. */
  ink: string
  away: boolean
}

export interface ListRow {
  color: string
  /** The whole name, « (vous) » added on oneself. */
  label: string
  away: boolean
  /** The hover hint: says when the tab is in the background. */
  title: string
}

export interface PeersBar { badges: Badge[]; rows: ListRow[] }

/** `words` are the translated texts the pure side cannot fetch. One's own
 *  badge shows even when alone; nothing before one has said yes (`people` is
 *  empty then). */
export function peersBar(people: readonly PersonView[], words: { guest: string; you: string; away: string }): PeersBar {
  const named = (p: PersonView): string => (p.name.trim() === '' || p.name === GUEST_NAME ? words.guest : p.name)
  return {
    badges: people.map((p) => ({ initials: initialsOf(named(p)), color: p.color, ink: inkFor(p.color), away: p.away })),
    rows: people.map((p) => {
      const name = named(p)
      return {
        color: p.color, away: p.away,
        label: p.me ? `${name} (${words.you})` : name,
        title: p.away ? `${name} — ${words.away}` : name,
      }
    }),
  }
}
