// SPDX-License-Identifier: MIT
// What the À propos dialog says about the app: plain data, so that the one
// place a version, a licence or a link is written is not a dialog.

/** Injected by the build from package.json; absent when the sources run
 *  unbundled (tests, the dev server). */
declare const __PICASSO_VERSION__: string | undefined

export const VERSION: string = typeof __PICASSO_VERSION__ === 'string' ? __PICASSO_VERSION__ : 'dev'
export const LICENCE = 'MIT'

/** A link the dialog offers: opened on a click and never otherwise, in a new
 *  tab, with no opener and no referrer. Navigation, not a request the app
 *  makes — so it does not go through kernel/src/net.ts. */
export interface AboutLink { label: string; href: string }

/** The project this was extracted from, whose repository is the only public
 *  home this app has had. Replace with Picasso's own once it has one. */
export const LINKS: readonly AboutLink[] = [
  { label: 'Built from Bento', href: 'https://github.com/nyblnet/bento' },
]
