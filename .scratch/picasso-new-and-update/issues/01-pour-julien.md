# 01: Pour Julien — dépôt public, branche `gh-pages`, clé de signature

**What to build:** nothing, by an agent. These are the three acts only the
maintainer can perform; the step-by-step was `../tuto-julien.md`, written for
Julien and deleted once he had done them (it carried a local path). The ticket
exists so the table shows why ticket 10 waits, and so nobody starts it by mistake.

1. **Make the repository public.** Nothing to purge: the five real camps'
   spreadsheets have never been committed (`.gitignore` has carried `*.xlsx` since
   the fork, and `git log --all --diff-filter=A -- "*.xlsx"` is empty), and a sweep
   of the tracked tree found no e-mail address, key or token. No history rewrite,
   no force-push.
2. **Create the orphan `gh-pages` branch and enable Pages on it**, then confirm
   `https://redliquidambar.github.io/picasso/` answers. That URL is burned into
   every Picasso file ever shipped: it must never stop answering, and a later move
   means publishing a release that points elsewhere *and* leaving this address
   redirecting forever.
3. **Run `scripts/keygen.mjs` once** (it arrives with ticket 09), keep the private
   JWK outside the repository, out of any cloud in clear and out of any CI, and
   hand the **public** JWK over for ticket 10.

**Blocked by:** None (can start immediately — step 3 wants ticket 09's script).

**Status:** done by Julien (2026-12-13) — never an agent task

- [x] The repository is public, with its history untouched
- [x] An orphan `gh-pages` branch exists, pushed, holding only the site
- [x] Pages serves it, and the root URL answers
- [x] The signing keypair exists; the private half is outside the repository; the public JWK is available for ticket 10

## Comments

Done by Julien over 2026-12-06 and 2026-12-13. `gh-pages` is `fd1bccd1` (the
branch, with a placeholder `index.md`) then `4f694d82` (« picasso 0.10.0 », which
removed it); the key's public half is in `configureApp()` in
`picasso/src/main.ts` and pinned by `picasso/tests/release-key.test.ts`; Pages
answers and a file on a disk has updated itself from it.

One thing worth leaving behind, because it cost an afternoon: **`git switch
--orphan gh-pages` in the main checkout empties the working tree of everything
tracked.** It happened twice; nothing was lost (`main` was intact both times and
the branch had no commit yet), but the source tree vanished from disk each time.
The shape that cannot do that is

```sh
git worktree add --orphan -b gh-pages .worktrees/site
```

which is what `.worktrees/site` is, and what `docs/RELEASING.md` now tells the
next person to do.
