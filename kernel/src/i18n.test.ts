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
  const g = globalThis as Record<string, unknown>
  const before = { nav: g.navigator, ls: g.localStorage }
  g.navigator = { language }
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
  }
  picasso()
  try { return fn(store) } finally { g.navigator = before.nav; g.localStorage = before.ls }
}

test('a French browser reads French, and nobody configured anything', () => {
  reader('fr-CH', () => {
    assert.equal(locale(), 'fr')
    assert.equal(t('Close'), 'Fermer')
  })
})

test('a German or Italian browser falls back to English, with no error', () => {
  // There is no catalogue for either yet, and that must cost nothing: the key
  // IS the English sentence, so the fallback is the source text (notes 400).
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
