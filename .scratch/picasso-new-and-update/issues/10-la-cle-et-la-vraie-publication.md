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

**Status:** ready-for-agent

- [ ] Picasso's public key is embedded in the shell; Bento's is gone from the source
- [ ] A test pins the embedded key against a known-good signature, and fails if the key changes
- [ ] `0.10.0` is published on the Pages channel: manifest, shell, changelog, help pages
- [ ] The published manifest's signature verifies, and its `sha256` matches the published shell as served
- [ ] `CHANGELOG.md`'s `[Unreleased]` is closed into a dated `[0.10.0]`
- [ ] A `0.9.0` build, opened from a real file on disk, shows the launch notice from the published channel
- [ ] Clicking « Mettre à jour » writes the backup beside the file, rewrites the file, and reloads into `0.10.0`
- [ ] After that update the planning, the history and the `docId` are intact, and the backup opens as the old version
- [ ] `docs/collab-design.md` and `CLAUDE.md` record that file-to-file merging is off the roadmap and the offline machinery is dormant
