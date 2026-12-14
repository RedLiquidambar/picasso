// SPDX-License-Identifier: MIT
// « The file changed on disk » — except when it changed to what is on screen
// (sync spec, ticket 03; collab-design point 10).
//
// The kernel refuses to overwrite a file another program touched. With live
// collaboration a colleague's save is a WANTED change, and it very often leaves
// exactly the planning this window already shows (their edits reached us as
// they were made). Asking « load theirs or keep mine? » about two identical
// plannings is a question with no answer, so before the dialog the shell reads
// the disk and asks this: when the content is the screen's, the disk's file is
// the new baseline and nothing is asked. Any other change is judged as ever.

import { planningFrom } from './boot.ts'
import { sameContent } from './model/same-content.ts'
import type { PlanningDoc } from './model.ts'

/** The planning in `diskText` (an embedded document block) when it reads
 *  exactly as `screen` — the `modified` stamp left out, identity kept in — and
 *  null when it differs, cannot be read, or is not a valid planning. */
export function diskEqualsScreen(diskText: string | null, screen: PlanningDoc, untitled: string): PlanningDoc | null {
  if (diskText === null || diskText.trim() === '') return null
  const verdict = planningFrom(diskText, untitled)
  if (!verdict.ok) return null
  return sameContent(verdict.doc, screen) ? verdict.doc : null
}
