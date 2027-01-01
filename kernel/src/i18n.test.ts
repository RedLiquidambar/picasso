// SPDX-License-Identifier: MIT
// Which language a reader gets, and where that choice lives.
//
// The engine has been able to do all of this since the fork and nobody had
// ever called it (notes 401), so these are the first tests of it: the
// resolution that follows the VIEWER, the per-machine override, and the
// silence of a language this file carries no catalogue for. The strings are
// invented; the shape is Picasso's own catalogue.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { locale, localeChoices, registerI18n, setLocale, t } from './i18n.ts'

const FR = { 'Close': 'Fermer', 'Language': 'Langue' }

/** The app's own registration, as picasso/src/i18n.ts makes it: French as a
 *  catalogue, English for free because the keys ARE the English sentences. */
function picasso(): void {
  registerI18n({
    catalogs: { fr: FR },
    choices: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }],
  })
}

/** The same, in the key-once shape the app actually registers since
 *  2026-12-19: one row per English sentence, one column per language. The
 *  rows are deliberately uneven — a `0`, a row that stops short and a key
 *  with no row at all are the three ways of saying « not translated ». */
function packedPicasso(): void {
  registerI18n({
    packed: {
      locales: ['fr', 'de'],
      table: {
        'Close': ['Fermer', 'Schliessen'],
        'Language': ['Langue', 0],
        'Save': ['Enregistrer'],
      },
      alias: { 'de-AT': 'de' },
    },
    choices: [
      { code: 'en', label: 'English' },
      { code: 'fr', label: 'Français' },
      { code: 'de', label: 'Deutsch' },
    ],
  })
}

/**
 * Replace a global the engine reads, and GIVE BACK what was there.
 *
 * A plain `globalThis.navigator = { language }` is what this file did until
 * 2027-01-01, and it stopped working without saying so: a Node that has a
 * `navigator` of its own defines it as a getter with **no setter**, so the
 * assignment is a silent no-op and the engine reads the language of whatever
 * machine runs the tests. On Julien's (`fr-CH`) that made « a French browser
 * reads French » pass for the wrong reason and every other language fail.
 * Hence `defineProperty`, as `app.test.ts` already does for `localStorage` —
 * and hence the check: if a runtime ever refuses this too, the tests must
 * break loudly instead of testing the machine they run on.
 */
function stub(name: string, value: unknown): PropertyDescriptor | undefined {
  const before = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
  if ((globalThis as Record<string, unknown>)[name] !== value) {
    throw new Error(`this runtime will not let a test replace ${name}`)
  }
  return before
}

function unstub(name: string, before: PropertyDescriptor | undefined): void {
  if (before) Object.defineProperty(globalThis, name, before)
  else delete (globalThis as Record<string, unknown>)[name]
}

/** A localStorage backed by `store`, in the three calls storage.ts makes. */
function storageOf(store: Map<string, string>): Record<string, unknown> {
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
  }
}

/**
 * Run `fn` in a browser set to `language`, with a localStorage of its own.
 *
 * Registration is what clears the engine's memo of the resolved locale, so it
 * happens inside — which is also the order the shell boots in: catalogues
 * first, the first t() after.
 */
function reader<T>(language: string, fn: (store: Map<string, string>) => T, saved?: string): T {
  const store = new Map<string, string>()
  if (saved !== undefined) store.set('picasso-lang', saved)
  const before = { nav: stub('navigator', { language }), ls: stub('localStorage', storageOf(store)) }
  picasso()
  try { return fn(store) } finally { unstub('navigator', before.nav); unstub('localStorage', before.ls) }
}

test('a French browser reads French, and nobody configured anything', () => {
  reader('fr-CH', () => {
    assert.equal(locale(), 'fr')
    assert.equal(t('Close'), 'Fermer')
  })
})

test('a browser whose language the registration misses reads English, with no error', () => {
  // This registration carries French alone — Picasso's own carries German and
  // Italian too since 2026-12-19 and 2027-01-01, which is not what is under
  // test here. A language nobody translated must cost nothing: the key IS the
  // English sentence, so the fallback is the source text (notes 400).
  for (const language of ['de-DE', 'de', 'it-IT', 'it', 'pt-BR']) {
    reader(language, () => {
      assert.equal(locale(), 'en', language)
      assert.equal(t('Close'), 'Close')
      assert.equal(t('Language'), 'Language')
    })
  }
})

test('a browser that says nothing at all still opens', () => {
  reader('', () => { assert.equal(locale(), 'en') })
})

test('the choice is remembered on this machine, under the project’s prefix', () => {
  reader('fr-FR', (store) => {
    // English too, and that is the whole point: on a French browser it is the
    // one choice whose consequence is invisible in storage if it is dropped,
    // and the one a reader would have to make again at every opening.
    setLocale('en')
    assert.deepEqual([...store.keys()], ['picasso-lang'])
    assert.equal(store.get('picasso-lang'), 'en')
    assert.equal(t('Close'), 'Close')
    setLocale('fr')
    assert.deepEqual([...store.keys()], ['picasso-lang'])
    assert.equal(store.get('picasso-lang'), 'fr')
    assert.equal(t('Close'), 'Fermer')
  })
})

test('the remembered choice outranks the browser on the next opening', () => {
  // The reload: the engine resolves again from storage, not from a memo. The
  // store each reader opens with is the one the PREVIOUS reader wrote, so
  // what is tested is a round trip through setLocale and not a value this
  // test invented — the bug being that English round-tripped back to French.
  const store = reader('fr-FR', (s) => { setLocale('en'); return s })
  reader('fr-FR', () => { assert.equal(locale(), 'en') }, store.get('picasso-lang'))
  const back = reader('fr-FR', (s) => { setLocale('fr'); return s })
  reader('de-DE', () => { assert.equal(locale(), 'fr') }, back.get('picasso-lang'))
})

test('a stored language this file cannot speak reads as its source text', () => {
  // Someone else's `picasso-lang` — a hand-set value, or a catalogue a later
  // version carried and this one does not. Nothing throws; every string falls
  // through to the English key, which is what the picker shows as active.
  reader('fr-FR', () => {
    assert.equal(locale(), 'de')
    assert.equal(t('Close'), 'Close')
  }, 'de')
})

test('the picker is driven by the engine’s own list', () => {
  reader('fr-FR', () => {
    assert.deepEqual(localeChoices(), [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }])
  })
})

// ── The key-once table (`PackedCatalogs`). The engine has been able to read
// this shape since the fork and Picasso is the first to hand it one, which is
// why these tests exist: every string in the app now goes through this path.

test('a packed table answers each language out of its own column', () => {
  packed('fr-CH', () => {
    assert.equal(locale(), 'fr')
    assert.equal(t('Close'), 'Fermer')
  })
  packed('de-DE', () => {
    assert.equal(locale(), 'de')
    assert.equal(t('Close'), 'Schliessen')
  })
})

test('the three ways of saying « not translated » all read as English', () => {
  packed('de-DE', () => {
    // a 0 in the slot…
    assert.equal(t('Language'), 'Language')
    // …a row that stops short of the column…
    assert.equal(t('Save'), 'Save')
    // …and a key with no row at all
    assert.equal(t('Print'), 'Print')
  })
  // and the column that IS filled is unaffected by its neighbour's holes
  packed('fr-FR', () => {
    assert.equal(t('Language'), 'Langue')
    assert.equal(t('Save'), 'Enregistrer')
  })
})

test('a packed table interpolates, and a language with no column is English', () => {
  const dates = (): void => {
    registerI18n({
      packed: { locales: ['fr'], table: { 'Day {n}': ['Jour {n}'] } },
      choices: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }],
    })
  }
  packed('fr-FR', () => { assert.equal(t('Day {n}', { n: 3 }), 'Jour 3') }, dates)
  packed('it-IT', () => {
    assert.equal(locale(), 'en')
    assert.equal(t('Day {n}', { n: 3 }), 'Day 3')
  }, dates)
})

test('an alias maps a locale code onto another language’s column', () => {
  // `de-AT` carries no column of its own; the alias says to read German's.
  packed('de-AT', () => {
    assert.equal(locale(), 'de-AT')
    assert.equal(t('Close'), 'Schliessen')
  })
})

test('a packed registration leaves no plain catalogue answering underneath', () => {
  // The two shapes are alternatives, not layers. `registerI18n` is called once
  // at boot, but a second call must not let the first one's strings answer for
  // a key the new table has no row for — which is exactly what would happen if
  // the engine kept both.
  reader('fr-FR', () => { assert.equal(t('Close'), 'Fermer') })
  packed('fr-FR', () => { assert.equal(t('Close'), 'Close') }, () => {
    registerI18n({ packed: { locales: ['fr'], table: {} }, choices: [{ code: 'fr', label: 'Français' }] })
  })
})

/** `reader`, but with a packed registration — the app's own by default. */
function packed<T>(language: string, fn: () => T, register: () => void = packedPicasso): T {
  const store = new Map<string, string>()
  const before = { nav: stub('navigator', { language }), ls: stub('localStorage', storageOf(store)) }
  register()
  try { return fn() } finally { unstub('navigator', before.nav); unstub('localStorage', before.ls) }
}
