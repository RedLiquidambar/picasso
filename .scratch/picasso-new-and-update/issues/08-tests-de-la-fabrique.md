# 08: Les tests qui gardent la fabrique honnête

**What to build:** the two properties a release must have, as tests in the
project's own runner — because a release pipeline's failures are exactly the kind
nobody notices until a file is already on someone's disk. `docs/RELEASING.md`
describes Bento's 470-line « shell-gate » script for the first of these; a test in
`npm test` is the version that actually gets run.

**The shell round-trip.** A document spliced into a built shell must come back
identical: same planning, every field, including fields this build has never heard
of. A shell with a literal `</script>` anywhere outside the document block, or
without the document block at the expected id, must be refused — that is
`PLATFORM.md` §2's contract, and breaking it does not break the build, it bricks
files already saved on someone's disk.

**The manifest.** With a throwaway keypair generated in the test: a correctly
signed payload verifies; a payload altered by one byte is refused; a version equal
to or lower than the running one is refused; a manifest signed for another app is
refused. The signature must be checked over the **exact bytes** of the payload, so
a test that re-serialises before verifying would pass while the real thing failed.

No new dependency, no jsdom — the project's standing arrangement. Prior art: the
format round-trip test and the kernel's save test.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] A planning spliced into a built shell and read back is identical, unknown fields included
- [x] A shell carrying a literal `</script>` outside the document block is refused
- [x] A shell with no document block, or the block at the wrong id, is refused
- [x] A correctly signed manifest verifies against its own public key
- [x] A payload altered by one byte is refused
- [x] A version equal to or lower than the running one is refused
- [x] A manifest signed for another app is refused
- [x] The signature is verified over the payload's exact bytes
- [x] The tests run in `npm test` with no new dependency, and `npm run typecheck` passes

## Comments

Two harnesses, 17 new tests, no new dependency, no source changed.

- `picasso/tests/shell.test.ts` — **extended**, not rewritten: the six new
  tests sit under a header naming the three gaps the original left.
- `kernel/src/manifest.test.ts` — **new**, and *not* under `picasso/tests/`.
  See the first finding below; the file's own header says why.

### What is pinned, and how each assertion was made to fail

Every assertion below was checked by breaking the thing it guards,
running the file, reading the failure, and reverting. The breaks were
temporary edits in this worktree only; `git status` is clean of them.

| Property | Break | What the suite said |
|---|---|---|
| a planning from a later Picasso round-trips through the block, fields and all (`splice` → `planningFrom`, the real reader) | `upgradePlanning` clamps a newer `version` to this build's | `not ok 9 … deepStrictEqual` |
| same | `upgradePlanning` drops one unknown top-level field | `not ok 9 … AssertionError` |
| the markup carries exactly two `</script` and one `</style` — the three that end the blocks | a stray close token added to the real `shell.html` | `not ok 10 — the markup must carry exactly two script closes` |
| a shell carrying a literal `</script>` outside the document block is refused (built in a temp dir from a tampered template) | `refuseStrayCloses` made to look at nothing | `not ok 11 … Missing expected exception` |
| the build refuses a shell with no document block / the block at another id / the block of another type | `build.mjs`'s `#picasso-doc` check short-circuited | `not ok 12, 13, 14 — the build wrote a file with nowhere to put the planning / … at another id / … of another type` |
| a correctly signed manifest verifies against the configured key, and the configured key is really the one used | `verifySigned` ignores `appConfig().publicKeyJwk` and uses the embedded key | 5 of 11 failed, each `the release manifest signature is INVALID` |
| **the signature covers the payload's exact bytes** | `verifySigned` verifies over `JSON.stringify(JSON.parse(payload))` | `not ok 3 — the signature is checked over the payload's exact bytes` |
| a payload altered by one byte, a signature altered by one byte, a manifest signed by another key, and a payload re-serialised under its old signature are all refused | the `if (!ok) throw` removed | `not ok 4, 5, 6, 7 … Missing expected rejection` |
| only a strictly newer version is offered | `<= 0` relaxed to `< 0` | `not ok 10 — a manifest at 0.0.0, running 0.0.0` |
| a manifest signed for another `app` is refused | the `info?.app !== appConfig().appId` clause removed | `not ok 11 — Expected values to be strictly equal` |

The byte-exactness trap is a payload string that differs from its own
re-serialisation three ways at once (key order, indentation, `1.0` → `1`,
`\u00e9` → `é`), and a test asserts that it *does* differ — a trap that
stopped being a trap would say so instead of going quiet.

Verified: `npm run typecheck` (four projects) clean, `npm test` **1033
pass / 0 fail** in ~33 s, `npm run build` 344.7 kB. The four extra builds
the new tests drive cost ~1.4 s in total.

Also checked against ticket 09's change before it lands: with
`package.json` at `0.10.0` and `build.mjs` defining `__APP_VERSION__`
from it, all 25 tests of the two files still pass. Nothing here hard-codes
a version.

### Findings

1. **`picasso/tests/manifest.test.ts` cannot exist.** `picasso/tsconfig.json`
   compiles everything but the shell **without the DOM**, on purpose and
   machine-checked (`docs/DECISIONS.md` 2026-09-09), and `kernel/src/update.ts`
   reaches `DOMParser`, `window` and `WebSocket` through its imports —
   importing it from `picasso/tests/` produces 40+ `TS2304`. Giving that
   project the DOM to host one test would trade a standing invariant for a
   file location. So the harness is `kernel/src/manifest.test.ts`, which is
   the project's own documented arrangement for kernel tests (`CLAUDE.md`,
   « Kernel leftovers »): reached by `npm test`'s existing
   `../kernel/src/*.test.ts` glob, typechecked by `kernel/tsconfig.test.json`,
   beside `save.test.ts`, `origin.test.ts` and `disk-change.test.ts`. No
   `package.json`, `tsconfig` or source change was needed.
2. **`build.mjs` does not refuse a literal `</script>` in the shell
   template.** `refuseSelfClose` guards only what the build *inlines* (the
   bundled runtime, the stylesheet) — and esbuild escapes both on its own, so
   neither call can be driven from source at all. A stray close token put in
   `shell.html`'s body builds and ships. The gate refuses it instead: the
   markup's close tokens are **counted** (two `</script`, one `</style`),
   which the old `skeleton()` comparison could not do, because a template
   carrying the stray itself made both sides match. The test drives a
   tampered template through the real build in a temp dir, so the assertion
   is proven able to fail from inside the suite, not only by hand. If anyone
   would rather the *build* refuse it, that is one `refuseSelfClose(…,
   template, 'script')`-shaped check in `build.mjs` — ticket 09's file, so
   not touched here; the test is written to accept a build refusal as a
   refusal too, and will not need changing.
3. **`build.mjs`'s block check is attribute-order sensitive**:
   `/<script\s+type="…"\s+id="picasso-doc">/` refuses a correct block
   written `id` before `type`, or with anything between or after. Not pinned
   — pinning it would freeze a wart — but anyone editing that tag in
   `shell.html` should know the build will only accept the one spelling.
4. **The running version cannot be made realistic in `npm test`.**
   `APP_VERSION` falls back to `'0.0.0'` unless `__APP_VERSION__` is defined,
   and that define lives inside esbuild at build time — `tsx --test` never
   sees it, before or after ticket 09. So the no-downgrade test is written
   *relative to* whatever `APP_VERSION` reports: a candidate table classified
   by `compareVersions`, with two assertions that the table straddles the
   running version so it cannot quietly stop testing both sides. With
   `0.0.0` there is no version below it, so **« strictly lower » is covered
   end-to-end only once the running version is non-zero**; today it is
   covered by `compareVersions`'s own table plus the equal case through
   `checkForUpdates`. Making it exercisable would need a kernel seam (an
   `appVersion()` the test can set) — deliberately not added.
5. **`PLATFORM.md` §2's third bullet stays unpinned**: a file surviving
   `DOMParser → splice → outerHTML` with balanced `<script>` tags. That half
   is `serializeDocInto`, it needs a DOM, and there is no jsdom. It remains a
   browser check — ticket 04's hand pass. What this gate proves is that **the
   file tolerates any planning**, not that the kernel's writer is correct.

### For tickets 07, 09 and 10

- **09 (`build.mjs`, `package.json`, the kernel):** nothing here reads a
  literal version, a literal manifest URL or `0.0.0`; the two files were run
  against a simulation of your change and pass. If you add a template guard
  for stray close tokens (finding 2), the gate test already accepts it. Do
  not make `build.mjs`'s block regex stricter without reading finding 3.
- **10 (the keypair):** the embedded `PUBLIC_KEY_JWK` is untouched and
  **unpinned** — that pin is yours. The seam these tests use is
  `AppConfig.publicKeyJwk`, and break E above proves the kernel really
  consults it (ignoring it failed 5 of 11). Your pin cannot hold the private
  key, so it wants a **fixture**: sign one payload offline with the new key,
  embed the envelope, and assert it verifies with `configureApp` carrying
  Picasso's own `publicKeyJwk` *and* with no `publicKeyJwk` at all (the
  embedded path) — the second is the one that catches Bento's key coming
  back.
- **07 (the end-to-end run):** `buildFrom(shell)` in `shell.test.ts` builds
  the real runtime over a swapped template in a throwaway directory; the same
  shape produces an older-version artifact to open from disk if that is
  easier than checking out an old tag.

### Après relecture (2026-12-04, à l'intégration)

- **Le constat 2 est devenu une correction.** Le build refuse maintenant un
  gabarit qui porte un jeton de fermeture de trop (`refuseStrayCloses` dans
  `build.mjs`, après le contrôle du bloc document — l'enlever retire aussi
  l'une des fermetures comptées, et ce shell a déjà un refus qui dit mieux
  les choses). Le test du gabarit trafiqué n'a donc plus de branche
  « le build ne refuse pas aujourd'hui » : il exige le refus, et vérifie en
  plus que le crible voit la même altération sur un artefact fini, pour le
  jour où quelqu'un relâcherait la garde du build.
- **Le constat 4 est levé.** Le ticket 06 a fait de la version un champ de
  `AppConfig` (`appVersion()`), donc le test pose une version courante
  (`1.2.3`) et sa table porte enfin un candidat **plus ancien** : le refus
  d'une version inférieure est vérifié de bout en bout. S'y ajoute le refus
  d'un build qui ne sait pas ce qu'il est (`'dev'`, `''`, `'0.0.0'`).
- `APP_VERSION`, importé ici à l'écriture, n'existe plus : le fichier lit
  `appVersion()` (commit `34add7bb`).