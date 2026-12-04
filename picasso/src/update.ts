// SPDX-License-Identifier: MIT
// What « Mettre à jour » DECIDES, as arithmetic on plain data.
//
// The kernel already does the dangerous half — fetch a signed manifest,
// verify an ECDSA signature against the key embedded in the shell, refuse
// anything not strictly newer or not signed for Picasso, pin the new shell's
// hash, re-splice this document into it, write the file with a rollback copy
// beside it. None of that is re-implemented here.
//
// What is here is everything the kernel deliberately leaves to the app, and
// every bit of it is a decision that can be WRONG in a way reading the page
// cannot catch: which version a « Plus tard » silences, which of two things
// the button is about to do, what the rollback copy will be called, where
// « Nouveautés » goes, and whether this build is too old to draw the planning
// it just opened. So it is pure, DOM-free, and tested. The flow that uses it
// is `chrome/update.ts`, which is DOM and is judged in a browser.

import { SITE_URL } from './about.ts'
import { FORMAT_VERSION } from './model.ts'

/**
 * Where a postponed version is remembered: ONE key, holding the version that
 * was put off, under the `picasso-*` convention every preference of this
 * machine follows.
 *
 * One key and not one per version, because what a leader means by « Plus
 * tard » is « not this one » — and the day 1.2.0 comes out, 1.1.0 is not a
 * version anyone will ever be offered again. A key per version would
 * accumulate rubbish in a browser's storage for nothing.
 *
 * It is a preference of this computer and never of the planning
 * (docs/PLATFORM.md §3): a picasso sent to a co-leader carries nobody's
 * postponement.
 */
export const LATER_KEY = 'picasso-update-later'

/** The two methods of the kernel's storage this needs, so a test can pass a
 *  plain object and the shell can pass `lsGet`/`lsSet`. */
export interface Memory {
  get(key: string): string | null
  set(key: string, value: string): void
}

/** Is this version the one the leader put off? Only that one: a newer
 *  release greets them, which is the whole point of putting one off rather
 *  than turning the check off in À propos. */
export function silenced(memory: Memory, version: string): boolean {
  return memory.get(LATER_KEY) === version
}

/** « Plus tard »: this version, and this version alone, says nothing again. */
export function remindLater(memory: Memory, version: string): void {
  memory.set(LATER_KEY, version)
}

/** What an update is about to do to the file on disk, which is what its
 *  button must say out loud (notes 397). */
export type UpdateWrite = 'in-place' | 'picked'

/** In place when the file can be written without asking — a handle earned by
 *  an earlier save, or a host that resolves the file from the page's own URL.
 *  Otherwise a picker, and the leader must be told so BEFORE they click. */
export const updateWrite = (canWriteInPlace: boolean): UpdateWrite =>
  canWriteInPlace ? 'in-place' : 'picked'

/** The button's words: English source strings, worded by the shell's `t()`. */
export const updateButtonLabel = (write: UpdateWrite): string =>
  write === 'in-place' ? 'Update this file' : 'Download the new version'

/**
 * The rollback copy's name: « WE-juin.v0.10.0-backup.picasso.html ».
 *
 * The dialog must NAME the file it is about to write, so this composes the
 * same name the kernel does — `applyUpdateInPlace` builds
 * `${fileBase(openedFileName() ?? suggestedFileName(doc))}.v${appVersion()}-backup.picasso.html`.
 * Two spellings of one name is a drift waiting to happen, so a test reads the
 * kernel's own line and fails if that template moves.
 *
 * `fileName` is the open file's name when the browser will say
 * (`openedFileName()`), and `fallback` the name a save would suggest.
 */
export function backupFileName(fileName: string | null, version: string, fallback: string): string {
  const base = (fileName ?? fallback).replace(/\.picasso\.html$/i, '').replace(/\.html$/i, '')
  return `${base}.v${version}-backup.picasso.html`
}

/**
 * Where « Nouveautés » goes.
 *
 * No release prose travels in the manifest (notes 396): the signed payload
 * carries at most a `notesUrl`, and when it carries none the changelog sits
 * beside the manifest itself — one published page, generated from the one
 * `CHANGELOG.md` in the repository.
 *
 * Only `http` and `https` come back. The manifest is signed, so a hostile
 * `notesUrl` means the signing key is gone and this is the least of the
 * problems — but a URL this app hands to `window.open` is worth one line of
 * scepticism anyway, and a scheme check is that line (docs/security.md).
 */
export function changelogUrl(manifestUrl: string, notesUrl?: string): string {
  const derived = resolve('changelog.html', manifestUrl) ?? `${SITE_URL}changelog.html`
  if (notesUrl === undefined || notesUrl === '') return derived
  return resolve(notesUrl, manifestUrl) ?? derived
}

/** `href` against `base`, or null when either is unusable or the result is
 *  not something a browser should be sent to. */
function resolve(href: string, base: string): string | null {
  try {
    const url = new URL(href, base)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/**
 * Which warning the update dialog owes the leader about unsaved work, if any.
 *
 * An update IS a write: the planning on screen goes into the file, which is
 * what makes « enregistrez d'abord » ceremony. But when a copy has been armed
 * (« modifier une copie ») and not yet saved, the planning on screen belongs
 * to a planning that has no file — and the file that would be written is the
 * ORIGINAL, under the original's identity. That is not the same sentence, and
 * the difference is a leader's whole afternoon.
 */
export interface UnsavedNote {
  /** English source string; the shell words it. */
  key: string
  /** The update may not go ahead while this is true: it is not a warning but
   *  a refusal, because the write would go to the wrong file. */
  blocks: boolean
}

export function unsavedWarning(dirty: boolean, copying: boolean): UnsavedNote | null {
  if (!dirty) return null
  if (copying) {
    return {
      key: 'The changes on screen belong to a copy that has no file of its own yet. Updating would write them into this file — the original. Save the copy first.',
      blocks: true,
    }
  }
  return { key: 'Updating will also write your unsaved changes to the file.', blocks: false }
}

/**
 * Whether this file was written by a Picasso newer than this one.
 *
 * Nothing is wrong with the file and nothing is lost — `validate.ts` accepts
 * any whole version ≥ 1 and `upgrade.ts` hands a later document back
 * untouched, which is the format's additive rule doing its job
 * (docs/PLATFORM.md §3). What this build cannot do is DRAW what it has never
 * heard of: a format 2 build opening a format 3 picasso keeps every
 * annotation in the file and shows none of them. So the answer here is worth
 * a notice that does not fade, because printing from such a build gives an
 * incomplete picasso with no hint why (notes 399).
 *
 * A version that is not a whole number is no claim at all — that is a
 * validation matter, and this says nothing about it.
 */
export function writtenByNewer(doc: { version?: unknown }, build: number = FORMAT_VERSION): boolean {
  return typeof doc.version === 'number' && Number.isInteger(doc.version) && doc.version > build
}
