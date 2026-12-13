# 10: La clé de Picasso, et la vraie publication

**What to build:** the walk nobody has taken. Everything before this ticket can be
proven locally; this one proves the path a leader will actually travel, at a moment
when no leader has a file yet.

**The key.** `kernel/src/update.ts` still carries **Bento's** public key, inherited
with the kernel — a shipped Picasso file would accept a manifest signed by another
project's maintainer. Picasso's own public JWK (ticket 01, step 3) replaces it, and
a **test pins it**: the embedded key must verify a known-good signature committed
beside the test, so a rebase, a merge or a careless revert cannot quietly put
Bento's key back. Rotating this key later orphans every file already shipped —
`CLAUDE.md` says so and it stays true — so the private half is guarded, not rotated.

**The publication.** `release.mjs` is run for **0.10.0**, the diff is read, the
`gh-pages` branch is pushed. `CHANGELOG.md`'s `[Unreleased]` closes into a dated
`[0.10.0]` — this is the first signed, published release; `1.0.0` will be the first
*announced* one.

**The run that counts**, and it is part of the ticket, not an optional extra: build a
**`0.9.0`** shell locally, save a real planning with it, close it, then open that
file and go the whole way — the launch notice appears, « Mettre à jour » is clicked,
the backup lands beside the file, the file is rewritten, the page reloads **in
0.10.0 with the planning, the history and the identity intact**. Verified **from the
published channel**, not from a local build: that is `RELEASING.md`'s own rule, and
the only version of this test that proves anything.

Then the roadmap's two corrections, which belong with the release because they are
promises the published documentation makes: `docs/collab-design.md` and `CLAUDE.md`
record that **merging two divergent files is off the roadmap** (live collaboration on
one file is the goal) and that the kernel's offline machinery stays **dormant and
unremoved**, so changing that decision later costs nothing.

**Blocked by:** 01 (the key, the branch, Pages), 07 (the update flow it exercises),
09 (the scripts and the tree).

**Status:** done

- [x] Picasso's public key is embedded in the shell; Bento's is gone from the source
- [x] A test pins the embedded key against a known-good signature, and fails if the key changes
- [x] `0.10.0` is published on the Pages channel: manifest, shell, changelog, help pages
- [x] The published manifest's signature verifies, and its `sha256` matches the published shell as served
- [x] `CHANGELOG.md`'s `[Unreleased]` is closed into a dated `[0.10.0]`
- [x] A `0.9.0` build, opened from a real file on disk, shows the launch notice from the published channel
- [x] Clicking « Mettre à jour » writes the backup beside the file, rewrites the file, and reloads into `0.10.0`
- [x] After that update the planning, the history and the `docId` are intact, and the backup opens as the old version
- [x] `docs/collab-design.md` and `CLAUDE.md` record that file-to-file merging is off the roadmap and the offline machinery is dormant

## Comments

This ticket was **done by Julien, not by an agent**, and that was the point: it is
the one ticket whose steps are a key, a push and a browser. What an agent did
afterwards is the two halves he could not be expected to write himself — the pin
and the roadmap corrections — plus this record (2026-12-13).

### What he did

- Generated the keypair with `scripts/keygen.mjs`, put the **public** half in
  `configureApp()` in `picasso/src/main.ts`, closed `[Unreleased]` into
  `[0.10.0] - 2026-12-06`, ran `npm run release`, read the diff, removed
  `index.md`, pushed `gh-pages` (`4f694d82`), turned Pages on.
- Ran the whole rehearsal **and** the published-channel test: a `0.9.0` build
  opened from a file on disk, the launch notice, « Mettre à jour », the backup
  beside the file, the reload into `0.10.0` with everything intact. « Everything
  works nicely. »

Two of his edits were still uncommitted a week later (the key and the closed
changelog); they are in `main` now. The key's literal was re-quoted to the
file's own idiom and given the comment it deserves — **and the shell's bytes did
not move**: `npm run build` on that tree still hashes to
`9f2bb6a841c6566da52514fee2855222ad821985b33728dcb5a8818293c7d49b`, which is
exactly the `sha256` the published manifest pins. `main` reproduces the
published release byte for byte, and that is worth keeping true.

### The pin, and why it is shaped this way

`picasso/tests/release-key.test.ts` (4 tests). The key could not be pinned « by
a known-good signature committed beside the test » with a signature an agent
makes — no agent has the private half, which is the whole point. So the fixture
is **the manifest of the first published release**, copied from `gh-pages` into
`tests/fixtures-release-0.10.0.json`. It was signed on Julien's machine, no test
can forge another, and it pins three things at once: the key's two coordinates
spelled out, that the key verifies that signature, and that the signature covers
the payload's **exact bytes** (re-serialising the same JSON breaks it — which is
why a payload travels as a string).

The key is read out of `src/main.ts` as **text**, because that file is the shell
and cannot be imported by a DOM-free runner. Reading the source is the point
anyway: what is pinned is the line the build compiles into every file.
Sabotage-verified three ways — one character changed in `x`, the property
renamed away, and the payload re-serialised. The second one initially slipped
through (an unanchored regex also matched `xpublicKeyJwk`); the regex is
anchored to the property's own line now.

### What I left

- **No test proves the built shell carries that key** — `release.mjs` checks it
  at assembly (`shell.includes(x) && shell.includes(y)`) and refuses otherwise,
  which is the moment it matters. A test would have to run the build.
- `tuto-julien.md`, the step-by-step written for his three acts, is **deleted**
  (2026-12-13): the acts are done and it carried a local absolute path. What it
  said that outlives it is in `docs/RELEASING.md`.
