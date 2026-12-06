// NOT a release script. Ticket 09 owns `scripts/release.mjs` and the real
// channel; this is the throwaway aid ticket 07 used to try « Mettre à jour »
// on one machine, with a key that is neither Bento's nor Picasso's.
//
// Usage:
//   node sign-manifest.mjs <outdir>                       — make the keypair only
//   node sign-manifest.mjs <outdir> <shell.html> <version> <shell-url>
//
// The private key is kept in <outdir>/trial-key.json and REUSED, so the
// public key you paste into configureApp stays the same across rebuilds —
// otherwise signing a freshly built shell would hand you a new key every
// time and the file you built with the old one would refuse it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const [outDir, shellPath, version, shellUrl] = process.argv.slice(2)
if (!outDir) {
  console.error('usage: node sign-manifest.mjs <outdir> [<shell.html> <version> <shell-url>]')
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })
const keyFile = path.join(outDir, 'trial-key.json')

if (!existsSync(keyFile)) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify'])
  writeFileSync(keyFile, JSON.stringify({
    private: await crypto.subtle.exportKey('jwk', pair.privateKey),
    public: await crypto.subtle.exportKey('jwk', pair.publicKey),
  }, null, 1))
  console.log(`a throwaway keypair written to ${keyFile} — keep it for the length of the trial`)
}
const keys = JSON.parse(readFileSync(keyFile, 'utf8'))
const { kty, crv, x, y } = keys.public
console.log('paste into configureApp({…}) in src/main.ts — TEMPORARY, never committed:')
console.log(`  publicKeyJwk: ${JSON.stringify({ kty, crv, x, y })},`)
if (!shellPath) process.exit(0)

const digest = await crypto.subtle.digest('SHA-256', readFileSync(shellPath))
const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
const privateKey = await crypto.subtle.importKey(
  'jwk', keys.private, { name: 'ECDSA', namedCurve: 'P-384' }, false, ['sign'],
)
// The signature covers the payload's EXACT bytes, which is why the payload
// travels as a string and not as an object (kernel/src/update.ts).
const payload = JSON.stringify({ app: 'picasso', version, sha256, url: shellUrl, at: new Date().toISOString() })
const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-384' }, privateKey, new TextEncoder().encode(payload))

writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify({ payload, sig: Buffer.from(sig).toString('base64') }, null, 1))
writeFileSync(path.join(outDir, 'changelog.html'),
  `<!doctype html><meta charset="utf-8"><title>Nouveautés</title><h1>Picasso ${version}</h1><p>Essai local.</p>`)
console.log(`manifest.json and changelog.html written in ${outDir}`)
console.log(`${version} · sha256 ${sha256}`)
