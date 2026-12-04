// SPDX-License-Identifier: MIT
// What a shell knows about itself: which version it is running, and whether
// it looks for a newer one when a file opens.
//
// Co-located with the code, like every kernel test: the kernel has no runner
// of its own and is reached by the app's (picasso/package.json).

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { appVersion, configureApp } from './app.ts'
import { autoCheckEnabled, compareVersions, setAutoCheck } from './update.ts'

/** A localStorage that lives for one test. The kernel's storage.ts reads
 *  `globalThis.localStorage` on every call, so installing one here is all a
 *  per-machine preference needs to be observable. */
function withStorage<T>(fn: (store: Map<string, string>) => T): T {
  const store = new Map<string, string>()
  const g = globalThis as Record<string, unknown>
  const saved = g.localStorage
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
  }
  try { return fn(store) } finally { g.localStorage = saved }
}

test('the version an update compares against is the one the app gave', () => {
  // The whole point of the config carrying it: the app's build injects the
  // version under its OWN name, hands it over here, and the file holds one
  // value. Picasso's build injected `__PICASSO_VERSION__` while this read
  // `__APP_VERSION__`, which nothing defined — so every comparison went
  // against '0.0.0'.
  configureApp({ appId: 'picasso', appName: 'Picasso', manifestUrl: 'https://example.invalid/m.json', version: '0.10.0' })
  assert.equal(appVersion(), '0.10.0')
})

test('a shell that was told no version claims 0.0.0, which accepts nothing', () => {
  configureApp({ appId: 'picasso', appName: 'Picasso', manifestUrl: 'https://example.invalid/m.json' })
  assert.equal(appVersion(), '0.0.0')
  // '0.0.0' is older than every release there will ever be, so by the compare
  // alone an unconfigured shell would take any of them —
  assert.ok(compareVersions('0.0.1', appVersion()) > 0)
  // — which is why the compare is not the last word. checkForUpdates reads
  // '0.0.0' as « nobody told me » and refuses the manifest outright, since no
  // Picasso release carries that number (kernel/src/manifest.test.ts pins it).
  // The first guard is still the app passing its version, above.
})

test('an empty version is as good as none', () => {
  configureApp({ appId: 'picasso', appName: 'Picasso', manifestUrl: 'https://example.invalid/m.json', version: '' })
  assert.equal(appVersion(), '0.0.0')
})

test('the launch check is on until this machine says otherwise', () => {
  withStorage((store) => {
    assert.equal(autoCheckEnabled(), true)
    setAutoCheck(false)
    // under the project's own prefix, with every other preference
    assert.deepEqual([...store.keys()], ['picasso-auto-check'])
    assert.equal(store.get('picasso-auto-check'), 'off')
    assert.equal(autoCheckEnabled(), false)
  })
})

test('turning the launch check back on forgets the preference rather than storing it', () => {
  withStorage((store) => {
    setAutoCheck(false)
    setAutoCheck(true)
    assert.deepEqual([...store.keys()], [])
    assert.equal(autoCheckEnabled(), true)
  })
})

test('the launch check survives a reload: it is read from storage, not remembered', () => {
  withStorage((store) => {
    store.set('picasso-auto-check', 'off')
    assert.equal(autoCheckEnabled(), false)
    store.delete('picasso-auto-check')
    assert.equal(autoCheckEnabled(), true)
  })
})

test('a browser that refuses storage still opens, and still checks', () => {
  const g = globalThis as Record<string, unknown>
  const saved = g.localStorage
  // the property itself throws — the case storage.ts exists for
  Object.defineProperty(g, 'localStorage', { get() { throw new Error('site data blocked') }, configurable: true })
  try {
    assert.equal(autoCheckEnabled(), true)
    assert.doesNotThrow(() => { setAutoCheck(false) })
  } finally {
    Object.defineProperty(g, 'localStorage', { value: saved, writable: true, configurable: true })
  }
})
