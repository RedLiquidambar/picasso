// THE pin on Picasso's release-signing key (slice 11, ticket 10).
//
// A shipped picasso accepts a new version of itself only from a manifest
// signed by the key compiled into it, and from nothing else, for as long as
// that file exists. Two things therefore must never move by accident:
//
//   1. the key in `configureApp()` — a rebase, a merge or a careless revert
//      putting another one there (Bento's lived in the kernel for eleven
//      slices) would orphan every file already distributed: they would go on
//      asking the channel, and refuse everything it answered;
//   2. the shape of what is signed — `{ payload: "<json>", sig: base64 }`
//      over the payload's EXACT bytes.
//
// So the fixture is not invented: it is **the manifest of the first published
// release**, copied from the `gh-pages` branch
// (`tests/fixtures-release-0.10.0.json`, 0.10.0, published 2026-12-13). It was
// signed by the private half, on Julien's machine, and no test can make
// another one — which is exactly what makes it a pin rather than a tautology.
// If this file ever fails, do not «fix» it: either the key changed, or the
// signing changed, and both are decisions, not accidents.
//
// The key is read from `src/main.ts` as TEXT because that file is the shell —
// it touches the DOM at import and cannot be loaded by this runner. Reading
// the source is the point anyway: what is pinned is the line the build
// compiles into every file.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const here = import.meta.dirname
const manifest = JSON.parse(readFileSync(path.join(here, 'fixtures-release-0.10.0.json'), 'utf8')) as
  { payload: string; sig: string }

/** The JWK `main.ts` hands the kernel, read off the source. */
function configuredKey(): { kty: string; crv: string; x: string; y: string } {
  const source = readFileSync(path.join(here, '..', 'src', 'main.ts'), 'utf8')
  // anchored to the property's own line: an unanchored match also found
  // `xpublicKeyJwk`, so renaming the property away went unnoticed
  const block = /^\s*publicKeyJwk:\s*\{([^}]*)\}/m.exec(source)
  assert.ok(block, 'main.ts no longer hands configureApp a publicKeyJwk — a build with no key verifies NOTHING')
  const field = (name: string): string => {
    const found = new RegExp(`\\b${name}:\\s*'([^']*)'`).exec(block[1])
    assert.ok(found, `the configured key has no ${name}`)
    return found[1]
  }
  return { kty: field('kty'), crv: field('crv'), x: field('x'), y: field('y') }
}

test('the key the app hands the kernel is Picasso’s own, on the curve the channel signs with', () => {
  const key = configuredKey()
  assert.equal(key.kty, 'EC')
  // P-384 since notes 422: P-256 is off the NSA's approved list (2026-12-02)
  assert.equal(key.crv, 'P-384')
  // the two coordinates of the published key, spelled out — if a change to
  // main.ts makes this fail, every picasso already on a disk has just been
  // orphaned, and that is the alarm this line exists to raise
  assert.equal(key.x, 'mfQWuQh77mhL3cWQEa5l6KDph9f4KOYKPHqHTBTavcQZ9chvP_BO3EQ5M7aFpxgJ')
  assert.equal(key.y, 'MguXikXfAGV3bzddiQ0sHoK4cwTuL5G1_deX19_7izxDYDOvAdY9sATg1KvgUUPT')
})

test('that key verifies the signature of the first published release', async () => {
  const key = await crypto.subtle.importKey(
    'jwk', configuredKey(), { name: 'ECDSA', namedCurve: 'P-384' }, false, ['verify'])
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-384' }, key,
    Uint8Array.from(atob(manifest.sig), (c) => c.charCodeAt(0)),
    new TextEncoder().encode(manifest.payload))
  assert.equal(ok, true, 'the embedded key does NOT verify the published manifest')
})

test('the signature covers the payload’s exact bytes, and one flipped character breaks it', async () => {
  const key = await crypto.subtle.importKey(
    'jwk', configuredKey(), { name: 'ECDSA', namedCurve: 'P-384' }, false, ['verify'])
  const verify = async (payload: string): Promise<boolean> => crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-384' }, key,
    Uint8Array.from(atob(manifest.sig), (c) => c.charCodeAt(0)),
    new TextEncoder().encode(payload))
  // the same JSON re-serialised by a different hand is NOT the same bytes:
  // this is why the payload travels as a string (kernel/src/update.ts)
  assert.equal(await verify(JSON.stringify(JSON.parse(manifest.payload), null, 1)), false)
  // a version bumped by one character
  assert.equal(await verify(manifest.payload.replace('0.10.0', '0.11.0')), false)
})

test('the published payload is the shape the kernel requires of a release', () => {
  const payload = JSON.parse(manifest.payload) as Record<string, unknown>
  assert.equal(payload.app, 'picasso')
  assert.equal(payload.version, '0.10.0')
  assert.match(String(payload.sha256), /^[0-9a-f]{64}$/)
  assert.match(String(payload.url), /^https:\/\/.+picasso-0\.10\.0\.picasso\.html$/)
  assert.match(String(payload.notesUrl), /^https:\/\/.+changelog\.html$/)
})
