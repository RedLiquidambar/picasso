# 09: `keygen.mjs`, `release.mjs`, le site, et le bouton Aide vivant

**What to build:** one command that turns a working tree into a publishable
release, and the deliberately plain site it publishes — including the two pages the
app has been pointing at nothing for two slices.

**`scripts/keygen.mjs`** — run once, by the maintainer. Generates an ECDSA P-256
keypair with WebCrypto, writes the **private** JWK to a path given on the command
line (outside the repository; it must refuse to write inside it), prints the
**public** JWK to standard output. Nothing else. It never commits, never uploads,
and never prints the private half to a terminal that might be in a transcript.

**`scripts/release.mjs`** — builds the app, hashes the shell, signs the payload
`{ app, version, sha256, url, notesUrl?, at }` with the private key read from a path
given on the command line, and assembles the publication tree into a working copy of
the orphan `gh-pages` branch — **then stops.** The maintainer reads `git diff` and
pushes. A script that publishes on its own is a script that publishes a mistake. It
refuses to assemble a version that is not strictly newer than the manifest already
published, and refuses outright if the embedded public key does not match the
private key it was handed — the one mistake that would ship a file nobody can ever
update.

**The publication tree**, and the reason the channel is Pages: a GitHub **Release
asset** cannot be fetched by a file opened from `file://` — it redirects to a host
that sends no `Access-Control-Allow-Origin`, so the fetch dies in CORS. **Pages
sends it.** The tree:

```
manifest.json                 the signed payload + signature
picasso-<version>.picasso.html   the shell the manifest's sha256 pins
changelog.html                generated from CHANGELOG.md
index.html                     what Picasso is, in three paragraphs, and the download
aide/index.html                the generated shortcut table, the « navigateurs » chapter, placeholders
site.css                       one stylesheet
.nojekyll                      no site generator anywhere near a hash-pinned file
```

**The site is deliberately basic, and here is exactly what basic means** — there has
been no design session for it, and there will be one later (presentation, demo,
download tab, examples). Until then: no JavaScript, no images, no framework. One
`site.css` of well under a hundred lines, reusing the app's own colour tokens and
type scale so the page and the app look related, a single column at a readable
measure, light and dark through `prefers-color-scheme`, a header with the name and
the published version, a footer with the licence and the repository link. Every page
that is a placeholder **says so in a line** (« cette page sera complétée »), so
nobody mistakes a stub for a decision. `aide/` carries the **shortcut table generated
from the app's command table** — the same table the in-app shortcut sheet reads, so
the help page cannot drift from the app — plus the « navigateurs » chapter that
ticket 03's `[en savoir plus]` lands on, explaining why a Chromium browser handles
files better.

**The Aide button goes live**: it has been a dead button since the ruban slice, and
it now opens the site in a new tab, no opener, no referrer — the pattern the About
dialog already uses.

**`docs/RELEASING.md` is rewritten**, from « what remains to be built » to « how to
publish », and it must carry two facts in prose, because both are invisible in the
code and expensive to rediscover: **why the channel is Pages and not Releases**
(the CORS fact above), and **the manifest URL must answer forever** — a file can
only be updated by reaching the address it was born with, so moving the site means
publishing a release that points elsewhere *and* leaving the old URL redirecting
for good.

**Blocked by:** 06 (the version and the channel's address), 08 (the gate the script
relies on).

**Status:** ready-for-agent

- [ ] `keygen.mjs` writes a private JWK to a given path, prints the public JWK, and refuses to write inside the repository
- [ ] `release.mjs` builds, hashes, signs and assembles the tree listed above, and does not push
- [ ] It refuses a version not strictly newer than the published manifest, and refuses a private key that does not match the shell's embedded public key
- [ ] The manifest's `sha256` matches the shell file in the tree, byte for byte
- [ ] `changelog.html` is generated from `CHANGELOG.md` — there is one changelog in the project
- [ ] `aide/` carries the shortcut table generated from the command table, and the « navigateurs » chapter
- [ ] Placeholder pages say they are placeholders
- [ ] The site has no JavaScript, no images, one stylesheet, light and dark, and a `.nojekyll` beside the files
- [ ] The Aide button opens the site in a new tab with no opener and no referrer, and is no longer dead
- [ ] `docs/RELEASING.md` is rewritten and states both the CORS reason and the permanent-URL rule
- [ ] The whole script runs end to end against a scratch directory, with a throwaway key, without touching the real channel
