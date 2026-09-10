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
import { touchModified } from './model.ts'
import type { PlanningDoc } from './model.ts'

/**
 * What became of a save — the caller has to tell the reader which of two very
 * different things happened: the file was rewritten, or a copy went to
 * Downloads.
 *
 * DERIVED from the kernel rather than re-typed here. Its `SaveResult` is not
 * exported (kernel/src/save.ts), and a hand-copied union plus a cast would
 * compile happily the day the kernel gains an outcome — leaving a successful
 * save reported as a failure. Inference cannot drift.
 */
export type SaveOutcome = Awaited<ReturnType<typeof saveFile>>

export { canWriteInPlace }

/**
 * Write the planning back to its own file.
 *
 * Returns the document as it now exists on disk — the caller keeps that value
 * so a second save stamps from it rather than from a stale one. On `cancelled`
 * the ORIGINAL is returned: nothing was written, so claiming a modification
 * time would be a lie the next save would carry forward.
 */
export async function savePlanning(doc: PlanningDoc): Promise<{ doc: PlanningDoc; outcome: SaveOutcome }> {
  const stamped = touchModified(doc, new Date().toISOString())
  const outcome = await saveFile(stamped)
  return { doc: outcome === 'cancelled' ? doc : stamped, outcome }
}
