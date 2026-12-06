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

**Status:** done

- [x] `keygen.mjs` writes a private JWK to a given path, prints the public JWK, and refuses to write inside the repository
- [x] `release.mjs` builds, hashes, signs and assembles the tree listed above, and does not push
- [x] It refuses a version not strictly newer than the published manifest, and refuses a private key that does not match the shell's embedded public key
- [x] The manifest's `sha256` matches the shell file in the tree, byte for byte
- [x] `changelog.html` is generated from `CHANGELOG.md` — there is one changelog in the project
- [x] `aide/` carries the shortcut table generated from the command table, and the « navigateurs » chapter
- [x] Placeholder pages say they are placeholders
- [x] The site has no JavaScript, no images, one stylesheet, light and dark, and a `.nojekyll` beside the files
- [x] The Aide button opens the site in a new tab with no opener and no referrer, and is no longer dead
- [x] `docs/RELEASING.md` is rewritten and states both the CORS reason and the permanent-URL rule
- [x] The whole script runs end to end against a scratch directory, with a throwaway key, without touching the real channel — **the run is below; the one thing left is a browser's click on Aide, which is Julien's**

## Comments

Three new things in the repository, and none of them in `picasso/`:

- **`scripts/keygen.mjs`** — plain node, no imports but node's own. Three
  refusals, each a mistake that cannot be taken back: inside the repository
  (checked on the REAL path, so a symlink or a worktree pointing back in does
  not get round it), over an existing file (a second keypair orphans every
  file already distributed), and a path whose directory does not exist. The
  private half is written `0600` in a directory made `0700`, and is never
  printed.
- **`scripts/release.mjs`** — build, hash, sign, assemble, stop. It runs
  **under `tsx`** (`npm run release`), because the help page's shortcut table
  is generated from the app's own command table; a `.mjs` under plain node
  could not import it.
- **`scripts/pages.ts`** — the string arithmetic the pages are made of, in the
  DOM-free project, with `picasso/tests/site.test.ts` (9 tests) on it. The
  split is the usual one: `release.mjs` is what reads files, spawns the build,
  hashes, signs and writes, and is judged by running it; `pages.ts` is what can
  be wrong in a way reading the page does not catch.

**`site/` holds the AUTHORED pages** — `index.html`, `changelog.html`,
`aide/index.html`, `aide/navigateurs.html`, `site.css`, `.nojekyll` — with
`__VERSION__`, `__SHELL_FILE__`, `__CHANGELOG__` and `__SHORTCUTS__` filled in
at assembly. `.gitignore` ignored `site/` (Bento's generated deploy tree, with
a comment about `scripts/publish-site.mjs` and the `bento-site` repo, neither
of which exists here), so that stanza was rewritten: Picasso generates nothing
in place — the tree is written into a working copy of `gh-pages`.

### The decisions this ticket had to take

- **The key is checked against the shell's BYTES**, not against the constant
  it came from: `shell.includes(pub.x) && shell.includes(pub.y)`. The key lives
  in `kernel/src/update.ts` today and may move to `configureApp()` tomorrow
  (`docs/RELEASING.md` says both), and what matters either way is that the
  artifact about to be published carries it. Two base64url coordinates of 43
  characters: finding both in a file is not a coincidence.
- **`aide/navigateurs.html` is a page of its own**, which the ticket's tree
  did not list — but `BROWSERS_HELP_URL` in `messages.ts` is
  `<site>/aide/navigateurs.html`, and that address shipped with ticket 03. The
  URL the app already points at wins over the tree in the ticket.
- **The site is in French, and the shortcut table is worded through the app's
  own `FR` catalogue** (`FR[label] ?? label`). So a label and its translation
  cannot drift from what the buttons say, and the English source strings are
  the keys exactly as everywhere else.
- **The changelog page is in English**, because there is one `CHANGELOG.md`
  and it is written in English — the page says so in a line rather than
  pretending. Translating it would mean two changelogs, which is the one thing
  the ticket forbids.
- **The page starts at the first `## ` heading.** Everything above it is the
  file's note about Keep a Changelog conventions, addressed to whoever writes
  the changelog and not to whoever reads it.
- **A previous manifest this key cannot verify is reported, not refused.** The
  ticket asked for two refusals and those two are refusals; a channel signed
  by another key is the maintainer's call — but they see it before they push.
- **`release.mjs` keeps its own three-line version compare.** The kernel's
  `compareVersions` is the one that decides at the other end, and importing
  `kernel/src/update.ts` into a node script means importing a module written
  for a browser. The copy only keeps us from publishing a release no file
  would accept, and it says so where it sits.

### What fell out: `dead()` is gone from the command table

Aide was the **last** dead command. With it live, `NOT_YET`, the `dead()`
helper and `Command.dead` had no use left — nothing in `src/` ever read the
flag, only tests did — so the three went, and the test that said « what is not
built yet is present, disabled, and says why » became « nothing in the table is
unbuilt any more: every command is enabled in Édition ». A later slice that
ships a button before its feature re-adds four lines.

### The end-to-end run (2026-12-06)

With a throwaway key in a scratch directory, the real channel untouched, and
`kernel/src/update.ts`'s `PUBLIC_KEY_JWK` temporarily swapped for the
throwaway's public half (reverted afterwards — `git status` is clean of it):

1. `keygen` wrote the key, then **refused** a second run on the same path, a
   path inside the repository, and a path whose directory does not exist.
2. `release` with the key the shell does **not** carry: refused, naming the
   consequence.
3. Key swapped, rebuilt: assembled `0.10.0`, and `sha256sum` of the shell in
   the tree equals the manifest's pin. The four pages carry **no `<script>`**
   and no leftover placeholder.
4. Run again at the same version: refused (« not strictly newer »). With a
   hand-edited published `9.9.9`: refused. Over a genuine published `0.9.0`:
   accepted, « replacing the published 0.9.0 ».
5. A published manifest whose signature does not verify: the WARNING line,
   and the assembly goes on.

What that run does **not** prove, and nothing short of ticket 10 can: that a
file built by `0.9.0` really updates itself from the published channel
(decision 419). The scratch directory is not Pages, and the key is not
Picasso's.

### Après relecture (2026-12-06, deux axes)

Six constats réels, corrigés :

- **`escape` laissait passer le guillemet double**, alors que l'en-tête du
  module promet que le balisage ne peut venir que de lui : une cible de lien
  écrite `[x](a.html"onmouseover="…)` fermait l'attribut `href` et en ajoutait
  un. Enjeu faible (la source est notre propre `CHANGELOG.md`), mais un
  échappement troué n'est pas un échappement. Corrigé, avec le test qui le
  fixe.
- **Le refus de « placeholder oublié » lisait la page FINIE**, donc une entrée
  de changelog nommant `__APP_VERSION__` ou `__PICASSO_VERSION__` — deux
  identifiants bien réels, cf. décision 392 — aurait fait refuser la release.
  Il lit le **gabarit** maintenant.
- **`release.mjs` lisait et parsait `manifest.json` deux fois** à quatre lignes
  d'intervalle. Une seule lecture.
- **`keygen.mjs` appelait `mkdirSync(…, 0o700)`** après avoir déjà refusé un
  dossier inexistant : du code mort, et un commentaire qui décrivait un chemin
  impraticable. Retiré.
- **« Vider les activités » vide aussi les annotations** (`copyPlanningFrom`
  vide `activities` ET `annotations`, et c'est juste : une annotation
  commenterait un camp qui n'est plus là). L'étiquette anglaise
  `'Empty the board'` était honnête, la française non : elle dit « Vider le
  planning ».
- **`CLAUDE.md` mentait en deux endroits** (« a dead Aide button », « « Mettre
  à jour » le jour où la paire existe »). Corrigé en deux incises — le vrai
  paragraphe de tranche reste au ticket 11.
- **`scripts/pages.ts` n'était typé que de biais**, par l'import du fichier de
  test. `picasso/tsconfig.json` le nomme maintenant (`include: [… "../scripts"]`),
  ce qui rend le garde-fou DOM-free vrai pour lui aussi.
- **`release.mjs` porte la même phrase que `keygen.mjs`** : un agent ne
  l'exécute pas avec la vraie clé et ne publie pas ce qu'il assemble
  (`PARALLEL-WORK` §6). Et l'entrée `npm run keygen` est partie : le document
  dit `node scripts/keygen.mjs`, et une commande qu'un agent ne doit pas
  lancer n'a pas besoin d'un raccourci.
- Le commentaire de `.gitignore` dit maintenant **« NO RULE FOR site/ »** et
  qu'il ne parle pas de la ligne en dessous.

Trois constats écartés, et pourquoi :

- « `'Not available yet'` est une entrée morte du catalogue » — **non** :
  `src/chrome/ruban.ts:112` s'en sert encore pour les commandes de la table qui
  ne sont pas dans `WIRED` (il en reste). C'est la constante `NOT_YET` de
  `commands.ts` qui est partie, pas la phrase.
- « `aide/navigateurs.html` ne dit pas qu'elle est une amorce » — elle n'en est
  pas une : c'est un chapitre fini. La règle porte sur les pages qui *sont* des
  amorces, et `index.html` comme `aide/index.html` le disent.
- « Retirer `dead()` dépasse le ticket » — vrai, mais l'alternative était une
  aide inutilisée, et `noUnusedLocals` fait échouer le typecheck dessus. Le
  retrait est assumé et écrit plus haut.

Reste noté, pas corrigé : `copyTitle('', '(copie)')` rend `' (copie)'`, avec
une espace devant — atteignable seulement depuis un planning sans titre, et
`gate.ts` est la zone du ticket 05.

### Écart revendiqué : la courbe (2026-12-06, après coup)

Le ticket dit « Generates an ECDSA **P-256** keypair ». Julien a demandé le
changement le jour même, l'avis de la NSA du 2026-12-02 écartant P-256 : c'est
désormais **ECDSA P-384 / SHA-384**, de bout en bout — `keygen.mjs`,
`release.mjs`, `kernel/src/update.ts`, `kernel/src/app.ts`, le harnais de
`manifest.test.ts`, l'aide jetable du ticket 07, et les trois documents qui
nommaient la courbe. Le raisonnement complet est la **décision 422** de
`notes.md` (pourquoi pas ML-DSA, pourquoi pas Ed25519, pourquoi l'empreinte du
shell reste en SHA-256). Le changement du kernel a voyagé sur sa propre branche
(`kernel/release-curve`), comme `PARALLEL-WORK` §1 le demande.

Deux conséquences qui dépassent la courbe :

- **La clé embarquée de Bento est partie**, pas remplacée. Un build sans
  `publicKeyJwk` dans `configureApp()` ne vérifie plus rien et le dit — un test
  du kernel le fixe, et la sabotage-vérification a été faite. Le danger que
  `CLAUDE.md` signale depuis la reprise est levé.
- **L'essai de bout en bout a été refait en P-384** : clé jetable, canal dans
  un dossier temporaire, la clé posée le temps du test dans `configureApp()`
  puis retirée. Vérifié comme un fichier expédié le ferait — signature P-384 /
  SHA-384 valide, `sha256` épinglé égal au shell, et le shell porte bien la
  clé. Un ancien fichier de clé P-256 est refusé en nommant sa courbe.

### `index.md` sur `gh-pages`

Oui : `index.html` prend le relais. Avec `.nojekyll`, GitHub sert les fichiers
tels quels et `index.html` répond pour la racine, donc `index.md` est du poids
mort dès la première release. `release.mjs` ne le supprime pas — un script qui
efface ce qu'il n'a pas écrit efface le travail de quelqu'un — il **le dit**, en
une ligne, pour que le `git rm index.md` parte dans le commit de publication.

### What I left

- **Nothing pins the embedded public key yet** (decision 391 asks for it).
  Pinning it today would pin **Bento's**, which is the thing the pin exists to
  prevent; it belongs with the swap, in ticket 10. `docs/RELEASING.md` says so
  in a boxed note rather than claiming a test that does not exist.
- **`[Unreleased]` is still open** in `CHANGELOG.md`, so the published
  `changelog.html` has « [Unreleased] » as its first heading. Decision 392 has
  the slice close it as `[0.10.0]`, dated — that is the publication's own
  commit, ticket 10's.
- **Four small pages repeat their header and footer.** No generator, no
  includes, no JavaScript: that is the ticket's « deliberately basic », and the
  design session it names will decide what the site really is.
- **`npm run release` lives in `picasso/package.json`**, because that is where
  the only `package.json` is. It reads `../scripts/`, which is honest but
  slightly odd; a root `package.json` would be its own small decision.
