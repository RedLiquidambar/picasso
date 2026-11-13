// SPDX-License-Identifier: MIT
// Picasso's save façade over kernel/src/save.ts.
//
// The kernel does the actual work — clone the pristine shell, swap the
// document block, rewrite the same file through the File System Access API
// or hand back a download. None of that is reimplemented here. This module
// exists to decide the two things the kernel deliberately leaves to the app:
// WHEN the document is stamped as modified, and what a save means when the
// user cancels the picker.

import { canWriteInPlace, saveFile } from '../../kernel/src/save.ts'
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
