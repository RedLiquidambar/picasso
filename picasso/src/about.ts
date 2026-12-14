// SPDX-License-Identifier: MIT
// What the app says about ITSELF: its version, where it looks for a newer
// one, and which languages it speaks. Plain data and the arithmetic of the
// language picker, so that the one place a version, a channel, a licence or
// a link is written is not a dialog.
//
// Nothing here knows about the document. A version, a channel and a language
// are facts about the program and about this machine — never about the
// planning (docs/PLATFORM.md §3).

/** Injected by the build from package.json; absent when the sources run
 *  unbundled (tests, a dev server before its first build). */
declare const __PICASSO_VERSION__: string | undefined

/**
 * The version of this build, and the ONE place the app reads it.
 *
 * It is handed to the kernel through `configureApp`, so what À propos shows
 * and what an update compares against are the same string. They used to be
 * two build-time constants — `__PICASSO_VERSION__` here and `__APP_VERSION__`
 * in the kernel — and the build defined only the first, so the update code
 * compared against '0.0.0' and would have accepted any manifest at all
 * (notes 392).
 */
export const VERSION: string = typeof __PICASSO_VERSION__ === 'string' ? __PICASSO_VERSION__ : 'dev'

export const LICENCE = 'MIT'

/**
 * Where this build publishes itself, and where every file built from it will
 * look for a newer one — forever.
 *
 * GitHub **Pages**, and deliberately not a Release asset: a release download
 * redirects to a host whose answer carries no `Access-Control-Allow-Origin`,
 * and a picasso opened from `file://` has an opaque origin, so that fetch dies
 * in CORS. Pages answers `*` (notes 387).
 *
 * The address is PERMANENT. A shipped file looks where its own build told it
 * to look and nowhere else, for as long as it exists, so moving the site means
 * publishing a release that points elsewhere AND leaving this address
 * answering, with a redirect, for good (notes 390, docs/RELEASING.md).
 *
 * Both are spelled out in full rather than built from one another: a minifier
 * keeps a template literal as a concatenation, and this is an address someone
 * must be able to read straight out of a built file with a grep — whoever has
 * to prove, years from now, which channel an old picasso trusts.
 */
export const SITE_URL = 'https://redliquidambar.github.io/picasso/'
export const MANIFEST_URL = 'https://redliquidambar.github.io/picasso/manifest.json'

/**
 * What À propos says about the network, as an English key for `t()`. Opening a
 * picasso contacts an encrypted relay; this is where that is told, and it is
 * the sentence the project's reversal of « nothing over the network without an
 * explicit action » stands behind (docs/DECISIONS.md, 2026-12-15). It says what
 * leaves (a name made from the file's identity, and encrypted frames), what does
 * not (the planning, in the clear), and what the app does with what it hears.
 */
export const NETWORK_NOTICE = 'When a picasso opens, it contacts an encrypted relay to find out whether others have the same file open. The relay sees a name derived from the file’s identity and encrypted data, never the planning. Nothing a colleague sends is applied until you agree.'

/** A link the dialog offers: opened on a click and never otherwise, in a new
 *  tab, with no opener and no referrer. Navigation, not a request the app
 *  makes — so it does not go through kernel/src/net.ts. */
export interface AboutLink { label: string; href: string }

export const LINKS: readonly AboutLink[] = [
  { label: 'The Picasso site', href: SITE_URL },
  /** The project this was extracted from. */
  { label: 'Built from Bento', href: 'https://github.com/nyblnet/bento' },
]

/** One language the picker offers: the engine's own choice, told whether it
 *  is the one being read. The label is the language's own name and is never
 *  translated — someone looking for « Français » must find that word
 *  whatever the interface currently speaks. */
export interface LanguageRow { code: string; label: string; active: boolean }

/**
 * The picker's rows, from the engine's list of what this file carries.
 *
 * `active` is the locale the engine resolved, which is not always one of the
 * choices: a browser set to German or Italian resolves to English, because
 * there is no catalogue for those yet, and a hand-set `picasso-lang` can name
 * anything at all. Either way English is the row that is marked, because
 * English is what the reader is reading — the keys ARE the English sentences,
 * so a language we carry no catalogue for IS English (notes 400).
 */
export function languageRows(
  choices: readonly { code: string; label: string }[],
  active: string,
): LanguageRow[] {
  const carried = choices.some((choice) => choice.code === active)
  return choices.map((choice) => ({
    code: choice.code,
    label: choice.label,
    active: carried ? choice.code === active : choice.code === 'en',
  }))
}
