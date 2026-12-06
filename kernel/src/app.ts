// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Bento authors
// Per-app identity for the kernel. Every app built on this kernel calls
// configureApp() once, first thing at boot, before any kernel module is used.
//
// Only three values are app-specific across the whole kernel: the id the
// release manifest is signed with, the display name that appears in window
// titles and save dialogs, and where updates are fetched from. Everything
// else in the kernel is genuinely app-agnostic.
//
// Deliberately NOT a general "kernel init" — modules that need no config
// (theme, storage) take none, so there is no import-order trap and no false
// coupling for apps that skip a module. `autosave` is the one exception and
// reads appConfig() LAZILY, inside openDb(), for exactly that reason: its
// IndexedDB database is named per app, and resolving that at module scope
// would make importing it before configureApp() throw.

export interface AppConfig {
  /** Manifest `app` field this shell will accept — e.g. 'picasso'.
   *  A manifest signed for another app is rejected even though the signing
   *  key is shared platform-wide. */
  appId: string
  /** Human-facing product name: window title suffix, save-picker label. */
  appName: string
  /** Release manifest URL. Dev override: localStorage 'picasso-update-url'. */
  manifestUrl: string
  /** Version of the running shell — what an update compares against and what
   *  the About dialog shows. Optional: absent, the kernel falls back to the
   *  `__APP_VERSION__` define (what Bento's build injects) and then '0.0.0'.
   *  An app whose build injects its version under its OWN name passes it
   *  here instead, so the file carries ONE version rather than two constants
   *  that can disagree — Picasso's did, and the one update.ts read was never
   *  defined, which left it comparing against '0.0.0' and so accepting any
   *  manifest at all. */
  version?: string
  /** Release-signing PUBLIC key (P-384 JWK) that manifests are verified
   *  against. Optional — but a build that does not set it verifies NOTHING:
   *  there is no embedded fallback any more, Bento's inherited key having
   *  been removed with the move to P-384 (notes 422, docs/RELEASING.md). So
   *  this is where Picasso's own key goes, and until it does, « Mettre à
   *  jour » refuses every manifest instead of trusting a stranger's.
   *  Backported from Bento (#423). */
  publicKeyJwk?: { kty: 'EC'; crv: 'P-384'; x: string; y: string }
  /** Default relay host for collaboration (wss://…). Optional: absent, the
   *  kernel uses DEFAULT_SYNC_HOST in sync/online.ts. The localStorage
   *  'picasso-sync-url' dev override, honoured only from a real origin, wins
   *  over both. */
  syncHost?: string
}

let config: AppConfig | null = null

/** Called once at boot, before kernel modules are used. */
export function configureApp(cfg: AppConfig): void {
  config = cfg
  announceRuntime()
}

declare const __APP_VERSION__: string

/**
 * The version of the running shell, from the one place that knows it: the
 * app's own config, else the build-time define, else '0.0.0'.
 *
 * Read LAZILY, like everything else that depends on the config — a const
 * evaluated at import would be fixed before configureApp() ever ran. '0.0.0'
 * is the "nobody said" value and is deliberately the lowest possible version:
 * a shell that does not know its own version must not accept a release, and
 * `compareVersions` makes every manifest newer than it. It is what Picasso
 * compared against for ten slices.
 */
export function appVersion(): string {
  const said = config?.version
  if (said !== undefined && said !== '') return said
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'
}

/**
 * Tell a HOST which app runtime this document carries.
 *
 * A host that polyfills `showSaveFilePicker` (tray/webext) must know whether
 * this document is old enough to predate `pickerIdFor` (#213). Before that,
 * every save — including "Save a copy…" — sent `bento-doc`, so acting on the id
 * there overwrites the open document. The host therefore refuses to write in
 * place unless the runtime says it is at least 1.0.15.
 *
 * It used to read that from `window.bento.updates.version`, which each app
 * assembles by hand — and **bento/dash does not include `updates` at all**, so
 * every ⌘S in Dash fell back to a destination prompt even with a folder
 * granted. The bug is not that Dash forgot; it is that the signal lived in a
 * per-app object at all. Every app calls `configureApp`, so the version is
 * announced here, once, and the next app gets it without knowing this exists.
 *
 * Deliberately a plain string on `window`, not a getter or an object: a host
 * reads it from the page's world through a content script, and the simplest
 * possible value is the one least likely to be mangled crossing that boundary.
 */
function announceRuntime(): void {
  try {
    Object.defineProperty(window, '__picassoRuntime', {
      value: appVersion(), writable: false, configurable: true, enumerable: false,
    })
  } catch {
    /* already defined (a second configureApp in tests), or no window at all */
  }
}

/** The active app config. Throws if the app forgot to configure itself —
 *  a loud failure at boot beats silently checking updates against the
 *  wrong manifest. */
export function appConfig(): AppConfig {
  if (!config) throw new Error('picasso kernel: configureApp() was never called')
  return config
}
