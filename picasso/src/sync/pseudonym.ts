// SPDX-License-Identifier: MIT
// A pseudonym is the one piece of text a stranger's presence puts on someone's
// screen. Shown through `textContent` only, so nothing in it can become markup;
// what remains to bound is its LENGTH and what lets a name pass for another
// (decisions 500, 503): characters that are invisible, that reorder what is
// around them, that stack without end, or that look like blanks. Pure; used
// where a name is typed, stored, and above all where a peer's is READ, since a
// hostile peer sends whatever it likes.
//
// What is kept, deliberately: emoji. A variation selector (U+FE0F) stays when
// it follows a pictograph and a zero-width joiner (U+200D) stays between two
// pictographs, so a family or a heart keeps its shape; everywhere else they
// are removed. The cut is by grapheme (`Intl.Segmenter`, code points where it
// is missing), so a flag or a family is never cut in two.

import { GUEST_NAME } from './offer.ts'

export const PSEUDONYM_MAX = 30
/** Combining marks allowed on one base character. */
const MARKS_MAX = 3

/** Removed wherever they stand: controls, zero-width and directional marks and
 *  isolates, the BOM, word joiners and invisible operators, tags, the
 *  variation selectors other than FE0F, soft hyphen, the grapheme joiner, the
 *  Arabic letter mark, Hangul and Braille fillers, interlinear annotation. */
const INVISIBLE = new RegExp(
  '[\\u0000-\\u001F\\u007F-\\u009F\\u00AD\\u034F\\u061C\\u115F\\u1160\\u180E\\u200B\\u200C\\u200E\\u200F'
  + '\\u202A-\\u202E\\u2060-\\u2064\\u2066-\\u206F\\u2800\\u3164\\uFE00-\\uFE0E\\uFEFF\\uFFA0\\uFFF9-\\uFFFB]'
  + '|[\\u{E0000}-\\u{E007F}\\u{E0100}-\\u{E01EF}]', 'u')
const PICTO = /\p{Extended_Pictographic}/u
const MARK = /\p{M}/u

/** Invisible characters out, marks bounded: what is left is what a person sees. */
function strip(raw: string): string {
  const chars = Array.from(raw)
  let out = ''
  let marks = 0
  let prev = ''
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (ch === '‍') {
      // a joiner only between two pictographs
      if (!(PICTO.test(prev) && i + 1 < chars.length && PICTO.test(chars[i + 1]))) continue
    } else if (ch === '️') {
      if (!PICTO.test(prev)) continue
    } else if (INVISIBLE.test(ch)) {
      continue
    }
    if (MARK.test(ch)) {
      marks += 1
      if (marks > MARKS_MAX) continue
    } else if (ch !== '‍' && ch !== '️') {
      marks = 0
    }
    out += ch
    prev = ch
  }
  return out
}

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null

/** At most `PSEUDONYM_MAX` graphemes (code points where there is no segmenter). */
function cap(text: string): string {
  const parts = segmenter === null ? Array.from(text) : Array.from(segmenter.segment(text), (s) => s.segment)
  return parts.length <= PSEUDONYM_MAX ? text : parts.slice(0, PSEUDONYM_MAX).join('')
}

/** What may be typed so far: invisible characters out and the length held, but
 *  spaces untouched — a name is typed with spaces in it. */
export function capPseudonym(raw: string): string {
  return cap(strip(raw))
}

/** Cleaned, whitespace reduced, cut to 30 graphemes; '' when nothing is left.
 *  Idempotent: cleaning a clean name changes nothing. */
export function cleanPseudonym(raw: string): string {
  return cap(strip(raw).replace(/\s+/g, ' ').trim()).trim()
}

/** The kernel's session reads the stored pseudonym RAW for the presence it
 *  sends, and the kernel is not ours to change here: so a value stored before
 *  these limits existed is rewritten, cleaned, once at start. Returns whether
 *  it changed anything. */
export function tidyStoredPseudonym(storage: { get(): string | null; set(value: string): void }): boolean {
  const stored = storage.get()
  if (stored === null) return false
  const cleaned = cleanPseudonym(stored)
  if (cleaned === stored) return false
  storage.set(cleaned)
  return true
}

/** A name as presence gave it, whatever it was: cleaned, or the guest's. */
export function peerName(raw: unknown): string {
  return (typeof raw === 'string' ? cleanPseudonym(raw) : '') || GUEST_NAME
}
