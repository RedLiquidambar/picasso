// SPDX-License-Identifier: MIT
// One command that turns this working tree into a publishable release — and
// then STOPS (notes 418; docs/RELEASING.md).
//
//   npm run release -- ~/.picasso/release-key.json ../.worktrees/site
//
// It builds the app, hashes the shell, signs the manifest, writes the whole
// publication tree into a working copy of the orphan `gh-pages` branch, and
// says what to read. It never runs git, never pushes, never touches the
// network: the maintainer reads `git diff` and publishes. A script that
// publishes on its own is a script that publishes a mistake.
//
// It runs under `tsx`, not plain node, because the help page's shortcut table
// is GENERATED from the app's own command table (`picasso/src/commands.ts`)
// and worded through the app's own French catalogue. A second table written
// by hand would be out of date the first time a key moved; this one cannot
// be, and that is worth a loader.
//
// Everything here reads a file, runs a build, hashes, signs or writes — the
// string arithmetic the pages are made of lives in `scripts/pages.ts`, where
// `picasso/tests/site.test.ts` can judge it without publishing anything.
//
// Two refusals, and both of them are mistakes that reach every file already
// on someone's disk:
//
// - **not strictly newer** than the manifest already published: a shipped
//   picasso refuses anything that is not strictly newer than itself
//   (`kernel/src/update.ts`), so a release that is not would simply never be
//   offered — published, invisible, and impossible to diagnose from outside.
// - **the wrong key**: the shell embeds the public half of the key its own
//   updates must be signed with, and a manifest signed by anything else is
//   refused by every file built from that shell. Signing a release with a key
//   the shell does not carry ships a file nobody can ever update.
//
// An agent must not run this with the real key, and must not publish what it
// assembles: this script SIGNS, and docs/PARALLEL-WORK.md §6 keeps a session
// away from a signing key and away from a deployment. A throwaway key and a
// scratch directory are how it is tried.

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { MANIFEST_URL, SITE_URL } from '../picasso/src/about.ts'
import { changelogHtml, fill, shortcutsHtml } from './pages.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PICASSO = path.join(REPO, 'picasso')
const SITE = path.join(REPO, 'site')

const die = (message) => {
  console.error(`release: ${message}`)
  process.exit(1)
}
const step = (message) => { console.log(`· ${message}`) }

// ── what was asked ───────────────────────────────────────────────────────

const [keyPath, destPath] = process.argv.slice(2)
if (keyPath === undefined || destPath === undefined) {
  console.error('usage: npm run release -- <path-to-private-key.json> <destination>')
  console.error('       the destination is a working copy of the orphan gh-pages branch, e.g. ../.worktrees/site')
  process.exit(1)
}

const dest = path.resolve(destPath)
if (!existsSync(dest) || !statSync(dest).isDirectory())
  die(`${dest} is not a directory. Make the gh-pages working copy first: git worktree add --orphan -b gh-pages .worktrees/site`)

let privateJwk
try {
  privateJwk = JSON.parse(readFileSync(path.resolve(keyPath), 'utf8'))
} catch (err) {
  die(`cannot read the private key at ${keyPath} — ${err.message}`)
}
// P-384 since notes 422 — a P-256 key is refused here rather than signing a
// release no shell would verify.
if (privateJwk?.kty !== 'EC' || privateJwk.crv !== 'P-384' || typeof privateJwk.d !== 'string')
  die(`that file is not an ECDSA P-384 private JWK (it says ${JSON.stringify(privateJwk?.crv)}) — scripts/keygen.mjs writes one`)
// The public half travels inside the private JWK: same curve, same x and y.
const publicJwk = { kty: 'EC', crv: 'P-384', x: privateJwk.x, y: privateJwk.y }

// ── the build, and the bytes a manifest will pin ──────────────────────────

const version = JSON.parse(readFileSync(path.join(PICASSO, 'package.json'), 'utf8')).version
if (!/^\d+\.\d+\.\d+$/.test(version))
  die(`picasso/package.json says version ${JSON.stringify(version)} — a release is compared against this, so it must be a dotted number`)

step(`building ${version}`)
const built = spawnSync(process.execPath, ['build.mjs'], { cwd: PICASSO, stdio: 'inherit' })
if (built.status !== 0) die('the build failed — nothing was assembled')

const shellPath = path.join(PICASSO, 'dist-single', 'picasso.html')
const shell = readFileSync(shellPath)
const sha256 = createHash('sha256').update(shell).digest('hex')
const shellName = `picasso-${version}.picasso.html`

// Checked against the ARTIFACT and not against the constant it came from:
// the key is handed to the kernel through `configureApp()` in the app's own
// `main.ts`, and what matters is that these exact bytes carry it. Two
// base64url coordinates of 64 characters each (P-384): finding both in a
// file is not a coincidence.
const shellText = shell.toString('utf8')
if (!shellText.includes(publicJwk.x) || !shellText.includes(publicJwk.y))
  die(`the shell just built does NOT embed the public half of ${keyPath}. Every file built from it would refuse a manifest signed with that key — and could never be updated. Put this key's public half in configureApp({ publicKeyJwk }) in picasso/src/main.ts and build again, or sign with the key this shell carries.`)
step(`the shell embeds this key's public half · sha256 ${sha256}`)

// ── what is already published ────────────────────────────────────────────

/** Dotted-numeric compare, positive when a > b. A copy of the kernel's own
 *  (`compareVersions` in kernel/src/update.ts), six lines, rather than
 *  importing a module written for a browser: the rule it applies is the
 *  kernel's and the kernel's is the one that decides at the other end — this
 *  one only keeps us from publishing a release no file would accept. */
const newer = (a, b) => {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d > 0
  }
  return false
}

const manifestPath = path.join(dest, 'manifest.json')
if (existsSync(manifestPath)) {
  let envelope, published
  try {
    envelope = JSON.parse(readFileSync(manifestPath, 'utf8'))
    published = JSON.parse(envelope.payload)
  } catch (err) {
    die(`${manifestPath} is not a signed manifest — ${err.message}. Look at it before this overwrites it.`)
  }
  if (!newer(version, published.version))
    die(`${version} is not strictly newer than the published ${published.version}. Every shipped file refuses anything that is not, so this release would be invisible. Bump picasso/package.json.`)
  // Reported, not refused: a channel whose manifest this key cannot verify is
  // a channel whose already-shipped files will refuse this release. It is the
  // maintainer's call — but they must see it before they push.
  const sameKey = await verify(envelope.payload, envelope.sig, publicJwk)
  step(`replacing the published ${published.version}${sameKey ? '' : ' — WARNING: its signature does NOT verify against this key, so it was signed with another one or edited by hand. Files already shipped will refuse this release.'}`)
} else {
  step('nothing is published here yet — this is the first release on this channel')
}

async function verify(payload, sig, jwk) {
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-384' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-384' }, key,
      Buffer.from(sig, 'base64'), new TextEncoder().encode(payload))
  } catch {
    return false
  }
}

// ── the signed manifest ──────────────────────────────────────────────────

if (MANIFEST_URL !== `${SITE_URL}manifest.json`)
  die(`picasso/src/about.ts says the manifest is at ${MANIFEST_URL} but the site is ${SITE_URL} — this tree writes manifest.json beside the shell, so the two must agree`)

// The signature covers the payload's EXACT bytes, which is why the payload
// travels as a string and not as an object (kernel/src/update.ts: no JSON
// canonicalisation is involved anywhere).
const payload = JSON.stringify({
  app: 'picasso',
  version,
  sha256,
  url: `${SITE_URL}${shellName}`,
  notesUrl: `${SITE_URL}changelog.html`,
  at: new Date().toISOString(),
})
const signingKey = await crypto.subtle.importKey(
  'jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-384' }, false, ['sign'])
const sig = Buffer.from(await crypto.subtle.sign(
  { name: 'ECDSA', hash: 'SHA-384' }, signingKey, new TextEncoder().encode(payload))).toString('base64')
if (!(await verify(payload, sig, publicJwk))) die('the signature just made does not verify against its own key — refusing to write it')

// ── the pages ────────────────────────────────────────────────────────────

const page = (name, replacements) => {
  try {
    return fill(name, readFileSync(path.join(SITE, name), 'utf8'), replacements)
  } catch (err) {
    // a left-over placeholder is a refusal, not a stack trace
    return die(err.message)
  }
}

const tree = {
  '.nojekyll': readFileSync(path.join(SITE, '.nojekyll')),
  'site.css': readFileSync(path.join(SITE, 'site.css')),
  'index.html': page('index.html', { __VERSION__: version, __SHELL_FILE__: shellName }),
  'changelog.html': page('changelog.html', {
    __VERSION__: version,
    __CHANGELOG__: changelogHtml(readFileSync(path.join(REPO, 'CHANGELOG.md'), 'utf8')),
  }),
  'aide/index.html': page('aide/index.html', { __VERSION__: version, __SHORTCUTS__: shortcutsHtml() }),
  'aide/navigateurs.html': page('aide/navigateurs.html', { __VERSION__: version }),
  [shellName]: shell,
  'manifest.json': JSON.stringify({ payload, sig }, null, 1) + '\n',
}

for (const [name, content] of Object.entries(tree)) {
  const where = path.join(dest, name)
  mkdirSync(path.dirname(where), { recursive: true })
  writeFileSync(where, content)
}

// Said, never done: the channel's own files are the maintainer's to remove,
// and a script that deletes what it did not write is a script that deletes
// someone's work. `index.md` is the placeholder gh-pages was born with — with
// `.nojekyll` beside it, GitHub serves files as they are and `index.html`
// wins at the root, so it is dead weight from the first release on.
if (existsSync(path.join(dest, 'index.md')))
  step('index.md is still there, and index.html now answers for the root: `git rm index.md` in the publication commit')

// ── and it stops here ────────────────────────────────────────────────────

console.log('')
console.log(`Picasso ${version} is assembled in ${dest} — nothing has been published.`)
console.log('')
console.log(`  manifest.json      ${version}, signed · sha256 ${sha256.slice(0, 16)}…`)
console.log(`  ${shellName}   ${(shell.byteLength / 1024).toFixed(1)} kB`)
console.log(`  index.html · changelog.html · aide/index.html · aide/navigateurs.html · site.css · .nojekyll`)
console.log('')
console.log('Read it, then publish it yourself:')
console.log(`  git -C ${destPath} status`)
console.log(`  git -C ${destPath} diff`)
console.log(`  git -C ${destPath} add -A && git -C ${destPath} commit -m "picasso ${version}"`)
console.log(`  git -C ${destPath} push origin gh-pages`)
console.log('')
console.log(`Then verify from the PUBLISHED channel, never from this build: open a file made by the`)
console.log(`previous version and update it (docs/RELEASING.md).`)
