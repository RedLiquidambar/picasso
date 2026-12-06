// SPDX-License-Identifier: MIT
// The release keypair, generated once, by the maintainer, on their own
// machine (notes 391; docs/RELEASING.md).
//
// **ECDSA P-384**, and not P-256: the NSA's advisory of 2026-12-02 leaves
// P-256 off its approved list and names P-384 and P-521 as the curves still
// acceptable for ECDSA (notes 422). The real target is ML-DSA, which no
// browser's WebCrypto implements — and a picasso must verify its own update
// from `file://`, with no dependency and no polyfill — so P-384 is what this
// project can actually run today. Ed25519 would be the other tempting
// answer; the same advisory omits it too.
//
//   node scripts/keygen.mjs ~/.picasso/release-key.json
//
// Writes the PRIVATE half to that path, prints the PUBLIC half to standard
// output, and does nothing else: it never commits, never uploads, never
// prints the private half, and never asks anything of the network.
//
// Three refusals, and each of them is a mistake that cannot be taken back:
//
// - **inside the repository**: a private key under a working tree is one
//   `git add -A` away from being published, and a published signing key is
//   not a key any more. The check is on the real path, so a symlink or a
//   worktree pointing back into the repo does not get round it.
// - **over an existing file**: the key that signs releases is the key every
//   shipped file trusts, FOREVER — a shipped picasso looks for a manifest
//   signed by the key that was embedded in it, and nothing else. Overwriting
//   the key orphans every file already on someone's disk; they would never
//   see another update, and no one could ever tell them why.
// - **a path that is a directory, or whose directory does not exist**: a key
//   written somewhere surprising is a key someone looks for later and does
//   not find.
//
// An agent must not run this. The private half of this pair must never pass
// through a transcript, a log or a CI runner: a key that has been copied is a
// key that has been compromised, and this one cannot be rotated without
// abandoning every file already distributed.

import { existsSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))

const die = (message) => {
  console.error(`keygen: ${message}`)
  process.exit(1)
}

const [asked] = process.argv.slice(2)
if (asked === undefined || asked === '') {
  console.error('usage: node scripts/keygen.mjs <path-to-private-key.json>   (outside this repository)')
  console.error('       the public half is printed here; the private half goes in that file and nowhere else')
  process.exit(1)
}

const target = path.resolve(asked)
const dir = path.dirname(target)
if (!existsSync(dir)) die(`${dir} does not exist — make it first, so the key lands where you meant it to`)
const real = path.join(realpathSync(dir), path.basename(target))
if (real === REPO || real.startsWith(REPO + path.sep))
  die(`${real} is inside the repository (${REPO}). A signing key kept there is one commit away from being public — put it in your home directory, or on a key you carry.`)
if (existsSync(real)) {
  if (statSync(real).isDirectory()) die(`${real} is a directory`)
  die(`${real} already exists. Generating a second keypair orphans every Picasso file already distributed with the first one — they would never accept another update. Move the old key aside DELIBERATELY if that is really what you want.`)
}

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify'])
const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey)

// 0600: the file system is the only thing guarding this half. The directory
// is NOT made here — a path whose directory does not exist was refused above,
// so there is nothing to create and nothing to chmod.
writeFileSync(real, JSON.stringify(privateJwk, null, 1) + '\n', { mode: 0o600 })

// Only the four fields a shell embeds, in the kernel's own order and shape
// (`kernel/src/update.ts`), so what is printed can be pasted as it stands.
const { kty, crv, x, y } = publicJwk
console.log(`the private key is in ${real} — back it up somewhere you trust, and never commit it`)
console.log('')
console.log('the public half — paste it into configureApp({ publicKeyJwk }) in picasso/src/main.ts:')
console.log(JSON.stringify({ kty, crv, x, y }, null, 2))
