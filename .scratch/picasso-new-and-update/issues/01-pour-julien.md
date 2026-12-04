# 01: Pour Julien — dépôt public, branche `gh-pages`, clé de signature

**What to build:** nothing, by an agent. These are the three acts only the
maintainer can perform, and the step-by-step is `../tuto-julien.md`. The ticket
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

**Status:** for Julien — not an agent task

- [ ] The repository is public, with its history untouched
- [ ] An orphan `gh-pages` branch exists, pushed, holding only the site
- [ ] Pages serves it, and the root URL answers
- [ ] The signing keypair exists; the private half is outside the repository; the public JWK is available for ticket 10
