// SPDX-License-Identifier: MIT
// Everything `release.mjs` refuses a release for — minus the signature.
//
//   cd picasso && npm run release:check
//
// `release.mjs` refuses two things, and both reach every file already on
// someone's disk: a version that is not strictly newer than the published one
// (a shipped picasso refuses it, so the release would be invisible), and a
// shell that does not embed the public half of the signing key (every file
// built from it could never be updated). The second half of each check needs
// the PRIVATE key; the first half needs nothing but the published channel and
// the bytes just built — so it can run anywhere, including a CI that holds no
// secret at all (docs/RELEASING.md: the key never passes through one).
//
// This publishes nothing, signs nothing and writes nothing. Its only contact
// with the world is ONE GET on the public manifest of the channel.
//
// It runs under `tsx` because it reads the channel's address from the app's
// own `about.ts`, the way `release.mjs` does — an address written twice is an
// address that will disagree with itself.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { MANIFEST_URL } from '../picasso/src/about.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PICASSO = path.join(REPO, 'picasso')

let failed = false
const ok = (message) => { console.log(`  ok   ${message}`) }
const warn = (message) => { console.log(`  note ${message}`) }
const bad = (message) => { failed = true; console.log(`  FAIL ${message}`) }

// ── the version this tree would publish ──────────────────────────────────

const version = JSON.parse(readFileSync(path.join(PICASSO, 'package.json'), 'utf8')).version
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  bad(`picasso/package.json says ${JSON.stringify(version)} — a release is compared as dotted numbers, so anything else compares as zeroes`)
} else {
  ok(`this tree is picasso ${version}`)
}

// ── strictly newer than what the channel serves ──────────────────────────

/** The kernel's own rule (`compareVersions`), which is what decides at the
 *  other end: positive when a > b. */
const newer = (a, b) => {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d > 0
  }
  return false
}

try {
  const response = await fetch(MANIFEST_URL, { redirect: 'follow' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const published = JSON.parse(JSON.parse(await response.text()).payload)
  if (newer(version, published.version)) ok(`${version} is newer than the published ${published.version}`)
  else bad(`${version} is NOT strictly newer than the published ${published.version} — every shipped file refuses anything that is not, so this release would be published and invisible. Bump picasso/package.json.`)
} catch (err) {
  // A channel that cannot be read is not a release that is wrong: said, not failed.
  warn(`the published manifest could not be read (${err.message}) — ${MANIFEST_URL}`)
}

// ── the bytes, and the key they carry ────────────────────────────────────

const shellPath = path.join(PICASSO, 'dist-single', 'picasso.html')
if (!existsSync(shellPath)) {
  bad(`no build to look at — run npm run build first (${path.relative(REPO, shellPath)})`)
} else {
  const shell = readFileSync(shellPath)
  const sha256 = createHash('sha256').update(shell).digest('hex')
  // The key as the ARTIFACT carries it, not as a constant says it: two
  // base64url coordinates of 64 characters (P-384) found in the file is not a
  // coincidence. Same check as release.mjs, and `tests/release-key.test.ts`
  // is what holds the source constant itself to the first published release.
  const main = readFileSync(path.join(PICASSO, 'src', 'main.ts'), 'utf8')
  const [, x] = main.match(/x: '([A-Za-z0-9_-]{64})'/) ?? []
  const [, y] = main.match(/y: '([A-Za-z0-9_-]{64})'/) ?? []
  const text = shell.toString('utf8')
  if (x === undefined || y === undefined) bad('no P-384 public key found in picasso/src/main.ts')
  else if (text.includes(x) && text.includes(y)) ok(`the built shell embeds the release key (…${x.slice(-12)})`)
  else bad('the built shell does NOT embed the public key of picasso/src/main.ts — files built from it could never be updated')
  ok(`${(shell.byteLength / 1024).toFixed(1)} kB · sha256 ${sha256}`)
  console.log(`\n  compare that sha256 with what \`npm run release\` prints when you sign.`)
}

// ── the changelog that goes with it ──────────────────────────────────────

const changelog = readFileSync(path.join(REPO, 'CHANGELOG.md'), 'utf8')
if (new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\] - \\d{4}-\\d{2}-\\d{2}`, 'm').test(changelog)) {
  ok(`CHANGELOG.md has a dated section for ${version}`)
} else {
  bad(`CHANGELOG.md has no « ## [${version}] - <date> » section — RELEASING.md asks for [Unreleased] to be closed and dated before signing`)
}
if (/^## \[Unreleased\]/m.test(changelog)) warn('CHANGELOG.md still has an [Unreleased] section above it')

console.log('')
if (failed) {
  console.error('release: this tree is NOT ready to sign (nothing was published, nothing was written).')
  process.exit(1)
}
console.log('This tree is ready to sign. Signing and publishing stay yours, by hand:')
console.log('  npm run release -- ~/.picasso/release-key.json ../.worktrees/site')
