// SPDX-License-Identifier: MIT
// What a file's embedded document text means — the decision the boot path
// makes before anything reaches the screen.
//
// Pure and DOM-free on purpose: this is where a corrupted file either gets
// caught or gets mounted over, so it is worth testing directly rather than
// only through a browser. The DOM half lives in main.ts.

import { createPlanning, upgradePlanning, validatePlanning } from './model.ts'
import type { PlanningDoc, ValidationProblem } from './model.ts'

/** Either the planning a file carries, or every reason it can't be trusted. */
export type BootResult =
  | { ok: true; doc: PlanningDoc }
  | { ok: false; problems: ValidationProblem[] }

/** The English source string for a new planning's title — the key callers
 *  hand to the kernel's t() before passing the result in. It lives here so
 *  there is one of it, and it is only ever a KEY: what reaches a document is
 *  whatever the caller resolved it to. */
export const UNTITLED = 'Untitled planning'

/**
 * Read a document block's text into a planning.
 *
 * Three outcomes, and the middle one is the reason this exists:
 *  - nothing there (a freshly downloaded shell) → a new planning of one Day
 *    and one unnamed Track, so the file is a working starting point rather
 *    than an error (there is no creation dialog yet to ask for more);
 *  - something there that isn't a planning we can trust → the problems, so
 *    the app can say what is wrong instead of mounting over broken data and
 *    letting the next save overwrite it;
 *  - a planning → exactly what the file held, fields this build has never
 *    heard of included (docs/PLATFORM.md §3).
 *
 * `untitled` is the title a fresh planning is born with, and the CALLER
 * translates it. A title is document data — it is shown as written and never
 * run through t(), because doing that to a leader's own title would rewrite
 * their words. So a French reader's new planning must arrive already saying
 * "Planning sans titre", rather than an English string nothing will ever
 * translate. Keeping the resolution outside also keeps this function pure:
 * the kernel's t() reads `navigator`, and this module must not.
 */
export function planningFrom(text: string | null, untitled: string): BootResult {
  const trimmed = text?.trim()
  if (!trimmed) return { ok: true, doc: createPlanning(untitled, { dayCount: 1 }) }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (err) {
    return { ok: false, problems: [{ path: '', message: `the document block is not valid JSON: ${String(err)}` }] }
  }

  // The model's own verdict, passed through unchanged: one source of truth
  // for what a valid planning is, rather than a second opinion here that
  // could drift from it.
  // an older build's file is folded into today's shape BEFORE it is judged:
  // this is the file boundary, the one place a legacy field is known about
  const upgraded = upgradePlanning(parsed)
  const verdict = validatePlanning(upgraded)
  if (!verdict.ok) return { ok: false, problems: verdict.problems }
  return { ok: true, doc: upgraded as PlanningDoc }
}
