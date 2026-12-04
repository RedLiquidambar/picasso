// SPDX-License-Identifier: MIT
// Picasso's save façade over kernel/src/save.ts.
//
// The kernel does the actual work — clone the pristine shell, swap the
// document block, rewrite the same file through the File System Access API
// or hand back a download. None of that is reimplemented here. This module
// exists to decide the two things the kernel deliberately leaves to the app:
// WHEN the document is stamped as modified, and what a save means when the
// user cancels the picker.

import { canWriteInPlace, saveFile, serializeAuto, suggestedFileName, writeUpdatedFileAs } from '../../kernel/src/save.ts'
import type { SaveResult } from '../../kernel/src/save.ts'
import { touchModified } from './model.ts'
import type { PlanningDoc } from './model.ts'

/**
 * What became of a save — the caller has to tell the reader which of two very
 * different things happened: the file was rewritten, or a copy went to
 * Downloads.
 *
 * The kernel's own type, under the app's vocabulary — never re-typed here. A
 * hand-copied union plus a cast would still compile the day the kernel gains an
 * outcome, and it would fail in the worst direction: the exhaustive mapping in
 * main.ts would fall through, and a save that SUCCEEDED would be reported to
 * the reader as a failure.
 *
 * This was inferred with `Awaited<ReturnType<typeof saveFile>>` for as long as
 * the kernel kept the type private. It exports it now, so the name is used
 * directly — which is also what the kernel asks callers to do.
 */
export type SaveOutcome = SaveResult

export { canWriteInPlace }

/**
 * Write the planning back to its own file — or, with `forcePicker`, to a file
 * the leader picks, which is then its own.
 *
 * Returns the document as it now exists on disk — the caller keeps that value
 * so a second save stamps from it rather than from a stale one. On `cancelled`
 * the ORIGINAL is returned: nothing was written, so claiming a modification
 * time would be a lie the next save would carry forward.
 */
export async function savePlanning(doc: PlanningDoc, forcePicker = false): Promise<{ doc: PlanningDoc; outcome: SaveOutcome }> {
  const stamped = touchModified(doc, new Date().toISOString())
  // `forcePicker` is a copy's first save: a file of its own is chosen, and it
  // becomes the one every later save rewrites
  const outcome = await saveFile(stamped, forcePicker)
  return { doc: outcome === 'cancelled' ? doc : stamped, outcome }
}

/**
 * Write a planning this window has just minted — a « nouveau picasso », a
 * copy — to a file the leader picks, and make that file the one every later
 * save rewrites (notes 409).
 *
 * Not `savePlanning(doc, true)`, and the difference matters: the kernel's
 * picker offers the name of the file ALREADY OPEN when it is asked for a
 * save, which for a brand-new planning would propose last year's camp as the
 * file to write — one confirmed overwrite away from losing it. So the name
 * offered is the new planning's own, derived from its title.
 *
 * `cancelled` means the picker was closed: nothing was written anywhere, and
 * the planning on screen must be left exactly as it was. On a browser with no
 * picker at all the file goes to the downloads folder and the outcome says
 * so — the planning still happens, and the caller says what that costs
 * (notes 412).
 */
export async function writeNewPlanning(doc: PlanningDoc): Promise<{ doc: PlanningDoc; outcome: SaveOutcome }> {
  const stamped = touchModified(doc, new Date().toISOString())
  const html = await serializeAuto(stamped)
  const written = await writeUpdatedFileAs(html, stamped, {
    // the file picked IS this planning's file from now on — the whole point
    keepHandle: true,
    // « a second file the author chooses », which is what a host must be told
    // this is: not an overwrite of the document that was open
    purpose: 'copy',
    suggestedName: suggestedFileName(stamped),
  })
  if (!written) return { doc, outcome: 'cancelled' }
  return { doc: stamped, outcome: canWriteInPlace() ? 'saved-as' : 'downloaded' }
}
