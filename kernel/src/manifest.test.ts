// SPDX-License-Identifier: MIT
// The release manifest: what a shipped file will and will not accept as "a
// newer Picasso exists".
//
// This is the second of the two harnesses ticket 08 of
// .scratch/picasso-new-and-update asked for (the first is
// picasso/tests/shell.test.ts). It is here, beside the code it covers, for
// the same reason save.test.ts is: the kernel has no runner of its own, so
// the app's runner reaches ../kernel/src/*.test.ts and
// kernel/tsconfig.test.json typechecks it. It cannot live under
// picasso/tests/ at all — that project is compiled WITHOUT the DOM on
// purpose (picasso/tsconfig.json), and update.ts reaches DOMParser, window
// and WebSocket through its imports, so importing it from there would mean
// giving the DOM-free project the DOM.
//
// The running version is configured here too (AppConfig.version, ticket 06),
// so the no-downgrade rule is checked with a version below the running one
// and not only at or above it.
//
// Everything below signs with a THROWAWAY keypair generated in the test and
// handed to the kernel through configureApp — ECDSA **P-384 / SHA-384** since
// notes 422. update.ts no longer embeds a default key at all (Bento's went
// with the curve), so a build that is handed none verifies nothing, which is
// its own test below.
//
// Every assertion here has been checked to FAIL when the thing it guards is
// broken — the signature check, the no-downgrade rule and the app check were
// each taken out of update.ts in turn and the failures read.

import { before, test } from 'node:test'
import assert from 'node:assert/strict'

import { configureApp } from './app.ts'
import { appVersion, checkForUpdates, compareVersions, verifySigned } from './update.ts'

const APP_ID = 'picasso'
const MANIFEST_URL = 'https://example.invalid/picasso/latest.json'
// The running version is CONFIGURED here, not read off the build. Ticket 06
// made the version an AppConfig field (appVersion(): config, then the
// __APP_VERSION__ define, then '0.0.0'), which is what lets this file state a
// running version with something both below and above it — so "older is
// refused" is exercised end to end, and not only through compareVersions.
// A literal on purpose: a test that borrowed package.json's number would stop
// covering the lower side again the day that number became the lowest there is.
const RUNNING = '1.2.3'

interface Keys {
  pair: CryptoKeyPair
  jwk: { kty: 'EC'; crv: 'P-384'; x: string; y: string }
}

/** A keypair that exists for the length of this file and nowhere else. */
async function throwawayKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify'],
  ) as CryptoKeyPair
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  // Only the four fields AppConfig takes — no `key_ops`, no `ext`: a shipped
  // shell carries the public point and nothing else.
  return { pair, jwk: { kty: 'EC', crv: 'P-384', x: jwk.x!, y: jwk.y! } }
}

// Generated in a hook rather than at module scope: the kernel's tests are
// reached from picasso/ and transformed to CJS, where top-level await is not
// available.
let ours!: Keys
let theirs!: Keys

before(async () => {
  ours = await throwawayKeys()
  theirs = await throwawayKeys()
  // This is the seam the ticket turns on: AppConfig.publicKeyJwk lets a test
  // verify against a key of its own without the shipped one moving an inch.
  configureApp({
    appId: APP_ID, appName: 'Picasso', manifestUrl: MANIFEST_URL, publicKeyJwk: ours.jwk,
    version: RUNNING,
  })
})

const sign = async (payload: string, key: CryptoKey = ours.pair.privateKey): Promise<string> => {
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-384' }, key, new TextEncoder().encode(payload),
  )
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
}

/** The file a release origin serves: a payload STRING and a signature over
 *  its bytes (update.ts, verifySigned). */
const envelope = async (payload: string, key?: CryptoKey): Promise<string> =>
  JSON.stringify({ payload, sig: await sign(payload, key) })

/** The signed payload's shape, decision 396 of the slice's log:
 *  `{ app, version, sha256, url, notesUrl?, at }`. */
const release = (over: Record<string, unknown> = {}) => ({
  app: APP_ID,
  version: '9.9.9',
  sha256: 'f'.repeat(64),
  url: 'https://example.invalid/picasso/9.9.9/picasso.html',
  notesUrl: 'https://example.invalid/picasso/changelog.html',
  at: '2026-12-04',
  ...over,
})

/**
 * A payload that is NOT what JSON.stringify would write from its own parse.
 * Three independent reasons at once: the keys are in another order, it is
 * indented, `1.0` comes back as `1`, and `é` comes back as `é`.
 *
 * That is the trap this file exists to set. An implementation that parsed the
 * payload and re-serialised it before verifying — which looks tidier and is
 * the mistake waiting to be made here — would be checking the signature over
 * bytes nobody ever signed, and the first test below would fail. Hence the
 * payload travels as a string in the envelope, and hence this is checked
 * rather than assumed.
 */
const ODD_PAYLOAD = [
  '{',
  '  "version": "9.9.9",',
  '  "app": "' + APP_ID + '",',
  '  "sha256": "' + 'f'.repeat(64) + '",',
  '  "url": "https://example.invalid/picasso/9.9.9/picasso.html",',
  '  "at": "2026-12-04",',
  '  "weight": 1.0,',
  '  "label": "\\u00e9t\\u00e9"',
  '}',
].join('\n')

test('the odd payload really is odd — the trap is a trap', () => {
  assert.notEqual(
    JSON.stringify(JSON.parse(ODD_PAYLOAD)), ODD_PAYLOAD,
    'ODD_PAYLOAD must differ from its own re-serialisation, or it tests nothing')
})

test('a manifest signed with the shell’s own key verifies, and gives back its payload', async () => {
  const raw = await envelope(JSON.stringify(release()))
  assert.deepEqual(await verifySigned(raw, 'release manifest'), release())
})

test('the signature is checked over the payload’s exact bytes', async () => {
  const payload = await verifySigned(await envelope(ODD_PAYLOAD), 'release manifest')
  // the bytes verified; what comes back is their MEANING
  assert.deepEqual(payload, { ...JSON.parse(ODD_PAYLOAD) })
  assert.equal((payload as { label: string }).label, 'été')
  assert.equal((payload as { weight: number }).weight, 1)
})

test('the same payload re-serialised is a different file, and is refused', async () => {
  // Same meaning, different bytes: a signature covers bytes, so it does not
  // travel from one spelling of a document to another.
  const sig = await sign(ODD_PAYLOAD)
  const canonical = JSON.stringify(JSON.parse(ODD_PAYLOAD))
  await assert.rejects(
    () => verifySigned(JSON.stringify({ payload: canonical, sig }), 'release manifest'),
    /signature is INVALID/)
})

test('a payload altered by one byte is refused', async () => {
  const sig = await sign(ODD_PAYLOAD)
  const altered = ODD_PAYLOAD.replace('"f' + 'f'.repeat(63), '"e' + 'f'.repeat(63))
  assert.notEqual(altered, ODD_PAYLOAD, 'the alteration did not apply')
  assert.equal(altered.length, ODD_PAYLOAD.length, 'one byte, not a rewrite')
  await assert.rejects(
    () => verifySigned(JSON.stringify({ payload: altered, sig }), 'release manifest'),
    /signature is INVALID/)
})

test('a signature altered by one byte is refused', async () => {
  const sig = await sign(ODD_PAYLOAD)
  const altered = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)
  assert.notEqual(altered, sig, 'the alteration did not apply')
  await assert.rejects(
    () => verifySigned(JSON.stringify({ payload: ODD_PAYLOAD, sig: altered }), 'release manifest'),
    /signature is INVALID/)
})

test('a manifest signed by another key is refused', async () => {
  // The whole point of the embedded key: whoever holds a private key is not
  // thereby a publisher of Picasso.
  const raw = await envelope(JSON.stringify(release()), theirs.pair.privateKey)
  await assert.rejects(() => verifySigned(raw, 'release manifest'), /signature is INVALID/)
})

test('something that is not a signed envelope is refused before any crypto', async () => {
  await assert.rejects(() => verifySigned('pas du JSON', 'release manifest'), /not valid JSON/)
  // a payload sent as an OBJECT: its bytes would depend on how we re-wrote it
  await assert.rejects(
    () => verifySigned(JSON.stringify({ payload: release(), sig: 'AA==' }), 'release manifest'),
    /malformed/)
  // a good signature over something that is not a document
  const raw = await envelope('pas du JSON non plus')
  await assert.rejects(() => verifySigned(raw, 'release manifest'), /payload is not valid JSON/)
})

// ——— the rule a shipped file applies to what it verified

/** `fetch` answering with one body, for the length of one call. */
async function served<T>(body: string, fn: () => Promise<T>): Promise<T> {
  const g = globalThis as { fetch?: unknown }
  const saved = g.fetch
  g.fetch = async () => ({ ok: true, status: 200, text: async () => body })
  try {
    return await fn()
  } finally {
    g.fetch = saved
  }
}

/** A version one major above `v` — whatever `v` is. */
const bumped = (v: string): string => {
  const parts = v.split('.').map(Number)
  parts[0] = (parts[0] || 0) + 1
  return parts.join('.')
}

test('the version compare is what “no downgrade” means', () => {
  assert.ok(compareVersions('0.10.0', '0.9.0') > 0, 'ten is after nine, not before it')
  assert.ok(compareVersions('0.9.0', '0.10.0') < 0)
  assert.ok(compareVersions('1.0.0', '0.10.0') > 0)
  assert.equal(compareVersions('0.10.0', '0.10.0'), 0)
  assert.equal(compareVersions('0.10', '0.10.0'), 0, 'a missing part is a zero')
})

test('only a strictly newer version is offered — equal and older are refused', async () => {
  // The app's own configured version is what the rule is applied against, so
  // the table below is read relative to it rather than to any one number.
  // The three assertions keep it honest if RUNNING ever moves: a candidate
  // above, one equal, and one genuinely BELOW — the last being the case that
  // could not be reached while the running version was '0.0.0'.
  assert.equal(appVersion(), RUNNING, 'the configured version is the one the rule uses')
  const candidates = [appVersion(), bumped(appVersion()), '0', '0.0.1', '0.9.0', '1.2.2', '1.2.3', '1.3.0', '2.0.0']
  assert.ok(
    candidates.some((v) => compareVersions(v, appVersion()) > 0),
    `no candidate is newer than the running ${appVersion()} — extend the table`)
  assert.ok(
    candidates.some((v) => compareVersions(v, appVersion()) === 0),
    `no candidate equals the running ${appVersion()} — extend the table`)
  assert.ok(
    candidates.some((v) => compareVersions(v, appVersion()) < 0),
    `no candidate is older than the running ${appVersion()} — extend the table`)

  for (const version of candidates) {
    const raw = await envelope(JSON.stringify(release({ version })))
    const got = await served(raw, () => checkForUpdates(MANIFEST_URL))
    const newer = compareVersions(version, appVersion()) > 0
    assert.equal(
      got.status, newer ? 'update' : 'current',
      `a manifest at ${version}, running ${appVersion()}`)
    if (got.status === 'update') assert.equal(got.release.version, version)
    else if (got.status === 'current') assert.equal(got.version, appVersion())
  }
})

test('a build that does not know its own version accepts nothing', async () => {
  // appVersion() answers 'dev' when the sources run unbundled (about.ts's
  // sentinel, passed straight to configureApp), and compareVersions reads an
  // unparsable part as zero — so without the guard every manifest in the
  // world is "newer" and a dev run would take any shell offered to it.
  const raw = await envelope(JSON.stringify(release({ version: '0.0.1' })))
  for (const version of ['dev', '', 'nightly', '1.0.0-rc1']) {
    configureApp({
      appId: APP_ID, appName: 'Picasso', manifestUrl: MANIFEST_URL, publicKeyJwk: ours.jwk, version,
    })
    const got = await served(raw, () => checkForUpdates(MANIFEST_URL))
    assert.equal(got.status, 'error', `a build calling itself ${JSON.stringify(version)}`)
    if (got.status === 'error') assert.match(got.message, /does not know its own version/)
  }
  // restored, because configureApp is process-wide and the tests after this
  // one read the running version
  configureApp({
    appId: APP_ID, appName: 'Picasso', manifestUrl: MANIFEST_URL, publicKeyJwk: ours.jwk,
    version: RUNNING,
  })
  assert.equal(appVersion(), RUNNING)
})

test('a build that was handed no release key verifies nothing', async () => {
  // There is no embedded fallback any more: the inherited one was Bento's, and
  // a file that trusts a stranger's signature is worse than one that trusts
  // nobody. The app's own key goes in configureApp (ticket 10).
  const raw = await envelope(JSON.stringify(release()))
  configureApp({ appId: APP_ID, appName: 'Picasso', manifestUrl: MANIFEST_URL, version: RUNNING })
  await assert.rejects(() => verifySigned(raw, 'release manifest'), /carries no release key/)
  const got = await served(raw, () => checkForUpdates(MANIFEST_URL))
  assert.equal(got.status, 'error')
  // restored: configureApp is process-wide
  configureApp({
    appId: APP_ID, appName: 'Picasso', manifestUrl: MANIFEST_URL, publicKeyJwk: ours.jwk,
    version: RUNNING,
  })
  assert.equal((await verifySigned(raw, 'release manifest')) !== null, true)
})

test('a manifest signed for another app is refused', async () => {
  // The signing key is shared platform-wide, so the app name is the only
  // thing standing between a Picasso file and a Bento release.
  const version = bumped(appVersion())
  const raw = await envelope(JSON.stringify(release({ app: 'bento', version })))
  const got = await served(raw, () => checkForUpdates(MANIFEST_URL))
  assert.equal(got.status, 'error')
  if (got.status !== 'error') return
  assert.match(got.message, /malformed/)

  // and it was the app that was wrong, not the signature: the same payload
  // under this app's name is offered
  const mine = await envelope(JSON.stringify(release({ version })))
  const ok = await served(mine, () => checkForUpdates(MANIFEST_URL))
  assert.equal(ok.status, 'update')
})
