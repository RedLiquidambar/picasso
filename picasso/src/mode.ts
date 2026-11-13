// SPDX-License-Identifier: MIT
// Which mode a document opens in, and where that choice is remembered.
//
// SUPERSEDED for the app by `gate.ts` (ruban slice, notes 281): a file now
// ALWAYS opens in show mode, and what this machine remembers is a timestamp,
// not a mode. Nothing in the shell calls `openingMode` or `rememberMode` any
// more; they stay, unchanged, because `tests/mode.test.ts` holds beside them
// the invariant that matters — Édition's layout is a superset of Lecture's —
// and that file is not to be edited by a change to WHEN Édition is entered.
//
// Two rules. The first is a safety property, not a comfort:
//
//  · a file opens in SHOW mode unless this machine last left THIS document in
//    edit mode (notes 38). A picasso gets sent around, and whoever opens one
//    is usually reading it; a stray drag on a file opened to consult is a
//    corruption nobody notices until it has been saved over. So nothing that
//    happened to another document, and nothing a co-leader did on their
//    machine, can make this one editable before its reader asks.
//  · the choice is reader-local and never document data — like the theme and
//    the interface language (docs/PLATFORM.md §3), and for the same reason:
//    my habit must not travel inside the file to a co-leader who only wants
//    to read.
//
// The storage is passed IN rather than imported. `kernel/src/storage.ts` is
// typed against the DOM (`Storage`, `globalThis.localStorage`), and this
// module is compiled under the DOM-free project so that the precedence rule
// above stays arithmetic the compiler can keep pure and a test can drive with
// a plain Map. The shell hands it the kernel's `lsGet`/`lsSet`, which are
// already this shape.

import type { BoardMode } from './board/layout.ts'

/** The two accessors a mode memory needs. The kernel's preference storage
 *  satisfies it as-is — including the part that matters here: both degrade to
 *  "unset" instead of throwing where there is no storage at all, which is why
 *  an absent value has to MEAN show mode rather than signal a failure. */
export interface ModeMemory {
  get(key: string): string | null
  set(key: string, value: string): void
}

/** Where one document's mode is remembered: per `docId`, under the
 *  `picasso-*` convention the kernel's own preferences use (`picasso-theme`,
 *  `picasso-lang`). The id is a uuid minted once and never regenerated
 *  (docs/PLATFORM.md §3), so two copies of one file share the entry — which
 *  is the wanted behaviour, since they are the same planning. */
export const modeKey = (docId: string): string => `picasso-mode-${docId}`

/** The mode `docId` opens in. Edit only when that is what this machine last
 *  left this very document in; anything else — never opened here, another
 *  document's entry, no storage at all, a value written by hand or by a later
 *  version — reads as show, the mode in which nothing can be damaged. */
export function openingMode(memory: ModeMemory, docId: string): BoardMode {
  return memory.get(modeKey(docId)) === 'edit' ? 'edit' : 'show'
}

/** Remember the mode this document is in now, for its next open here. */
export function rememberMode(memory: ModeMemory, docId: string, mode: BoardMode): void {
  memory.set(modeKey(docId), mode)
}
