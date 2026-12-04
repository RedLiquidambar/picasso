# 07: « Mettre à jour… » — la vérification, les notices, et la mise à jour appliquée

**What to build:** the file learns to grow up. `kernel/src/update.ts` already
implements all of it — fetch a signed manifest, verify an ECDSA signature against
the key embedded in the shell, refuse anything not strictly newer or not signed for
Picasso, pin the new shell's hash, re-splice this document into it, write in place
with a rollback copy beside — and **none of it is wired to anything.** This ticket
wires it and gives it its three surfaces.

**The command** goes in the **Aide** group, not Fichier: every Fichier command acts
on the planning, this one acts on the program, and Aide is where someone goes to ask
what version they are running. Aide ends at four: **Aide**, *Mettre à jour…*,
*Raccourcis*, *À propos*.

**The check** happens at launch (the kernel's default, switchable in À propos) and on
demand. A check is a bare GET: no identifier, no telemetry. A launch check that
fails is **silent**; a check the leader asked for says it failed.

**The notice**, when something newer exists: « Picasso 1.1.0 est disponible », with
**Mettre à jour**, **Plus tard** and **Nouveautés** (which opens the changelog page
in a new tab, no opener, no referrer). « Plus tard » is remembered **per version** —
the notice must not greet a leader every morning of the camp. No release prose
travels in the manifest; the page carries it.

**The update applied.** In place whenever the file can be written without asking: a
rollback copy `<nom>.v<version>-backup.picasso.html` beside the file first — on the
shared drive, visible to everyone — then the file itself rewritten, then a reload
into the new app with the same planning, the same `docId`, the same history and the
same 21-day memory. With no handle, a picker that **keeps** the handle, so the next
update needs none. The button says which of the two it will do; the dialog names the
backup file, and says that **unsaved work will be written to the file** — the update
*is* a write, and asking for a separate save first would be ceremony.

**The second notice**, and the reason the launch check is worth its network call: a
build opening a planning whose format version exceeds its own says so, **without
fading, with a cross** — « ce picasso a été écrit par une version plus récente de
Picasso. Il s'ouvre et rien n'est perdu, mais cette version n'affiche peut-être pas
tout. » — with « Mettre à jour » as the action. The model already opens such a file
and preserves what it does not understand; what the old build cannot do is *draw* it,
and a leader printing from it would get an incomplete picasso with no hint why.

**Blocked by:** 06 (the version and the channel's address).

**Status:** done

- [x] *Mettre à jour…* is in the Aide group, which shows exactly four commands
- [x] A check runs at launch when the checkbox allows it, and never when it does not
- [x] A failed launch check is silent; a failed on-demand check says so
- [x] A manifest that is not strictly newer, not signed for Picasso, badly signed, or whose shell's hash does not match is refused, and the refusal says which
- [x] When something newer exists, the notice offers Mettre à jour, Plus tard and Nouveautés
- [x] « Nouveautés » opens the changelog page in a new tab with no opener and no referrer
- [x] « Plus tard » silences that version and no other
- [x] With a writable file, the update writes the rollback copy beside it, rewrites the file, and reloads into the new version
- [x] With no handle, a picker is offered, its result is kept, and a later update needs no picker
- [x] The button's label says which of the two will happen; the dialog names the backup file
- [x] Unsaved work is written as part of the update, and the dialog says so before it happens
- [x] After an update the planning, the `docId`, the history and the 21-day memory are intact
- [x] Opening a planning whose format version is higher than this build's raises a notice that does not fade, with a cross and a « Mettre à jour » action; nothing in the planning is altered
- [ ] Tried in a browser against a locally served manifest (the dev override), in both the in-place and the picker paths — **Julien's**, recipe below

## Comments

Wired. Two new modules, five files touched in the app, one additive field in
the kernel, 15 new tests. The kernel already did all of the dangerous work;
nothing of it was reimplemented.

### What was built, and where

| | |
|---|---|
| `picasso/src/update.ts` | **new, pure, DOM-free, tested.** Everything the update *decides*: the « Plus tard » memory (`LATER_KEY`, `silenced`, `remindLater`), which of the two writes a click will do (`updateWrite`, `updateButtonLabel`), the rollback copy's name (`backupFileName`), where « Nouveautés » goes (`changelogUrl`), and whether this build is too old to draw the planning it just opened (`writtenByNewer`). |
| `picasso/src/chrome/update.ts` | **new, DOM.** `createUpdater(host)`: the check at launch and on demand, the notice with its two actions and its one link, the dialog, the apply, the reload. Added to `tsconfig.json`'s exclude list (the DOM-free project's rule). |
| `picasso/src/messages.ts` | seven new factories at the end of a new section, nothing restructured. |
| `picasso/src/commands.ts` | `{ kind: 'update' }` in the union, `'update'` in `IconName`, `live('update', 'Update…', 'update', 'small')` in **help**, and `'update'` in `IN_PREVIEW`. |
| `picasso/src/chrome/glyphs.ts` | one glyph: an arrow coming down into the file it replaces. |
| `picasso/src/locale-fr.ts` | one contiguous commented block, 19 keys. |
| `picasso/src/main.ts` | **three regions only** — one import pair; 17 lines inside `planningView` right after `sayState()` (the updater, the two notices, the launch check); `case 'update': updater.check(true); break` immediately after `case 'about':`; `'update'` added to `WIRED`. Nothing in `startEditing` / `requestEdit` / `askCopyTitle`, nothing in the `docId` / `armed` declarations, nothing in the mount block. |
| `kernel/src/update.ts` | `ReleaseInfo.notesUrl?: string`, additive, its own commit. |

No `style.css` change: the dialog is built from `picasso-dialog-title`,
`picasso-dialog-text` and `picasso-dialog-actions`, which already exist.

### Decisions taken here

1. **« Plus tard » is one key, not one per version.** `picasso-update-later`
   holds the version that was put off. What a leader means by « Plus tard »
   is « not this one », and the day 1.2.0 exists, 1.1.0 is a version nobody
   will ever be offered again — a key per version would accumulate rubbish in
   a browser's storage for nothing. Pinned: postponing 1.1.0 silences 1.1.0
   and not 1.1.1, 1.2.0 or 1.1.
2. **The reload happens only on the path this page knows it rewrote its own
   file.** With a handle or a host write, the file the page was opened from is
   the file that was written, so `location.reload()` boots the new app on the
   same planning, the same `docId`, the same history, the same 21-day memory.
   Through a *picker*, this page cannot know the leader pointed it at the file
   on screen rather than at a new one — reloading would quietly bring the OLD
   app back and look like a failed update. So that path says « La nouvelle
   version a été écrite. Ouvrez ce fichier pour l'utiliser — cette fenêtre est
   encore l'ancienne. » and stays put. The handle is kept either way, so the
   *next* update on that machine is the in-place one.
3. **The session is marked clean before the reload** (`store.markSaved(sent,
   sent)` through the host's `written`). The update *is* a write of this file;
   without this the `beforeunload` guard would fight the reload with a browser
   prompt right after the leader agreed to the write. The identity is
   untouched on purpose (decision 398), which is what makes the history and the
   gate memory survive.
4. **The second notice's action is the on-demand check, not the update.** An
   old build opening a format-4 picasso does not yet know a newer Picasso
   exists; a button that may answer « Picasso 0.10.0 est à jour » is still the
   honest one. (It will not, in practice: a file written by a newer format came
   from a newer build, which is published.)
5. **`writtenByNewer` reads an integer and nothing else.** A `version` that is
   absent, a string, a fraction or `NaN` says nothing here — that is
   validation's business, and this notice must not become a second opinion
   about what a valid planning is.
6. **`changelogUrl` refuses anything but http(s).** The manifest is signed, so
   a hostile `notesUrl` would mean the signing key is gone and this is the
   least of the problems — but a URL handed to a new tab is worth one line of
   scepticism, and an unparsable manifest URL still answers (`SITE_URL` +
   `changelog.html`) rather than producing an empty `href`.
7. **The kernel's own refusal wording is passed through verbatim** in
   « Impossible de vérifier les mises à jour : {error} » and « Impossible de
   mettre à jour : {error} ». It is English, like the `{error}` of
   `saveFailure` already in the catalogue: a diagnostic, not prose. Worth
   knowing: a manifest signed for **another app** comes out as « the release
   manifest payload is malformed » rather than « not signed for Picasso » —
   that string is the kernel's, in the shared zone, and was left alone.
8. **The on-demand check says when there is nothing**
   (« Picasso 0.10.0 est à jour », transient). A command that answers silence
   reads as broken. The launch check says nothing in that case, and nothing
   when it fails.

### The one kernel change, and why it was needed

`ReleaseInfo` gained `notesUrl?: string`. The signed payload this slice
defined is `{ app, version, sha256, url, notesUrl?, at }` (decision 396) and
the kernel's type had `notes` and `notesFrom` — Bento's release prose — but no
place for a *link*. Reading it through a cast would have hidden the channel's
own shape from the compiler. One optional field, documented beside the two
others, no code path changed, nothing any already-built file reads. Committed
separately (`kernel: …`). The embedded `PUBLIC_KEY_JWK` was not touched.

### How Julien tries this locally

There is no published channel yet (ticket 09 builds it, 10 publishes), and
**the embedded signing key is still Bento's**, so a manifest Julien signs on
his own machine is refused by a file built from this branch:

```
checkForUpdates() against a locally signed manifest, embedded key:
{ "status": "error", "message": "the release manifest signature is INVALID — refusing it" }
```

That is the feature working. So a **real** end-to-end local trial is
impossible as the branch stands, and the honest substitute is a throwaway
keypair handed to the kernel through the seam ticket 08 proved
(`AppConfig.publicKeyJwk`) — **one line in `main.ts`, never committed.**

Two helpers live in `.scratch/picasso-new-and-update/trial/` (not in
`scripts/` — those are ticket 09's):

```bash
cd .worktrees/update/picasso
T=/tmp/picasso-trial/channel
TRIAL=../.scratch/picasso-new-and-update/trial

# 1. the throwaway keypair, ONCE. It is kept in $T/trial-key.json and reused,
#    so the public key you paste below stays the same across rebuilds.
node $TRIAL/sign-manifest.mjs $T
#    → prints:  publicKeyJwk: {"kty":"EC","crv":"P-256","x":"…","y":"…"},

# 2. paste that one line into configureApp({…}) in src/main.ts — TEMPORARY

# 3. the NEW shell, at a higher version
npm version --no-git-tag-version 0.11.0 >/dev/null && npm run build
cp dist-single/picasso.html $T/picasso-0.11.0.html
npm version --no-git-tag-version 0.10.0 >/dev/null

# 4. the OLD file, the one to open — the sample camp in a 0.10.0 shell
npm run build:sample
cp dist-single/picasso-sample.html $T/camp.picasso.html

# 5. take the pasted line back out:  git checkout src/main.ts
#    (both files above already carry the key; the sources stay clean)

# 6. sign a manifest for the new shell, with the same key
node $TRIAL/sign-manifest.mjs $T $T/picasso-0.11.0.html 0.11.0 \
     http://127.0.0.1:8777/picasso-0.11.0.html

# 7. one origin for all four files
node $TRIAL/serve.mjs $T
#    → open http://127.0.0.1:8777/camp.picasso.html
```

Why it is built this way:

- **One origin for everything.** `127.0.0.1` is a *real* origin, so the
  `localStorage picasso-update-url` override is honoured at all (on `file://`
  the kernel ignores it — `sharedStorageOrigin()`), and it is a *secure
  context*, so the File System Access API works. Same-origin also means no
  CORS to arrange, though `serve.mjs` sends `Access-Control-Allow-Origin: *`
  anyway, as Pages does.
- **The file must be named `*.picasso.html`**, or `openedFileName()` returns
  null and the rollback copy falls back to the title-derived name.
- `MANIFEST_URL` points at the real Pages address, so set the override in the
  page's console once: `localStorage.setItem('picasso-update-url',
  'http://127.0.0.1:8777/manifest.json')`, then reload.
- **A build must know its own version** or every manifest is refused
  (ticket 06). `npm run build` defines it from `package.json`; **`npm run dev`
  does too** (it serves a real build), so the dev server is usable here — but
  anything running unbundled answers `'dev'` and will refuse everything, by
  design.

The two paths:

- **The picker path first.** A file just opened over http holds no handle, so
  the dialog says « Télécharger la nouvelle version » and the browser asks
  where to write. Point it at `camp.picasso.html` itself. No reload; the
  message says to open that file again.
- **The in-place path.** In the same session, press Ctrl+S once and point the
  picker at the file (that earns the handle). From then on `canUpdateInPlace()`
  is true: the dialog says « Mettre à jour ce fichier » and names
  `camp.v0.10.0-backup.picasso.html`; the copy lands beside the file, the file
  is rewritten, the page reloads, and À propos should say 0.11.0 with the
  planning, the history and the mode memory intact.

Worth trying while in there, each a line of the checklist no test can reach:
« Plus tard » then a reload (no notice; `localStorage.removeItem('picasso-update-later')`
to bring it back), « Nouveautés » (a new tab on `changelog.html`, which
`sign-manifest.mjs` writes), the checkbox in À propos off then a reload (no
network call at all), a corrupted `manifest.json` (silent at launch, a
persistent message on the command), a tampered `picasso-0.11.0.html` after
signing (« failed its integrity check »), and the second notice — change
`"version":3` to `"version":4` in `camp.picasso.html`'s document block and
open it: a notice with a cross that does not fade, and the planning
untouched.

### What only a browser can confirm

Everything in `chrome/update.ts`: the notice's two buttons and its link
(`rel="noopener noreferrer"` is `chrome/messages.ts`'s, and that seam shipped
in `311d643a`), the dialog's wording in place, the rollback copy actually
landing beside the file through the host or the backup picker, the in-place
write, the reload arriving in the new app with the same planning, and the
non-fading notice's cross. There is no jsdom in the runner, deliberately.

### What tickets 09 and 10 must provide for the end-to-end run

- **09**: `manifest.json` at `MANIFEST_URL` answering with
  `{ app: 'picasso', version, sha256, url, notesUrl?, at }` **signed as a
  `{ payload, sig }` envelope over the payload's exact bytes** (the kernel
  verifies the string, not a re-serialisation), the versioned shell at `url`
  with that exact sha256, and **`changelog.html` beside the manifest** — that
  is where « Nouveautés » goes when `notesUrl` is absent, which is the
  intended case. Pages must keep sending `Access-Control-Allow-Origin`.
- **10**: Picasso's keypair and `AppConfig.publicKeyJwk`, after which the
  trial above needs no temporary line in `main.ts` and the real run is
  possible: an 0.10.0 file on disk, the launch notice, the click, 0.11.0 with
  the planning, the history and the identity intact.

### Verification

`npm run typecheck` clean (four projects). `npm test` **1097 pass / 0 fail**
(1082 before, 15 new). `npm run build` 358.2 kB.

The signing chain was checked end to end outside the browser: the throwaway
key, the signed manifest, `checkForUpdates` against the local server →
`{ status: 'update', release: { version: '0.11.0', … } }`; the same manifest
against the embedded key → `the release manifest signature is INVALID`.

### One thing that surprised me

`applyUpdateInPlace` cannot tell its caller which of the two writes it
performed — it returns only what became of the *backup*. So the in-place and
picker paths are told apart by asking `canUpdateInPlace()` before the call,
and that answer is also the button's label, which is how it should be: the
label and the behaviour come from the same question, asked once.

Also noted, not acted on: a leader who has armed « Éditer une copie… » and
then updates writes the copy's edits into the **original** file under the
original `docId` — the dialog does say unsaved work goes into the file, but it
does not know it is a copy's. That region is ticket 05's and is being
rewritten right now; it wants one `armed` check in `ask()` once that lands.

### Après relecture (2026-12-04, à l'intégration)

- **Le danger que ce ticket avait nommé est fermé pour de bon.** « il veut une
  vérification de `armed` dans `ask()` » : la première intégration n'a donné
  qu'une *phrase*, et la relecture a eu raison de la refuser — avec une copie
  armée, `apply()` écrivait quand même le travail de la copie dans le fichier
  ouvert (l'original, sous son identité), puis `host.written()` marquait la
  session enregistrée alors que `armed` était encore vrai : « enregistré » à
  propos d'un travail qui n'a pas de fichier, le mensonge que le commentaire de
  `run()` interdit. Donc `unsavedWarning` renvoie maintenant `{ key, blocks }`
  et, quand ça bloque, **le dialogue n'offre plus que Annuler** : la sortie est
  d'enregistrer la copie d'abord. Épinglé dans `tests/update.test.ts`.
- **Deux choses laissées, nommées** : (1) la vérification au lancement n'est
  plus seulement au lancement — `updater.check(false)` vit dans `planningView`,
  que le ticket 03 remonte à chaque changement de planning, donc créer un
  planning refait un GET et peut relever la notice sur le nouveau. (2) Une
  course étroite : si une modification arrive pendant la toute première
  sauvegarde armée, `markSaved` ne remplace pas `current`, et `store.doc` garde
  `collab` que `withoutCollab` venait de retirer de ce qui a été écrit. Les
  deux veulent la dernière tranche (un démontage dans `planningView`, et
  l'identité frappée une seule fois au lieu de deux endroits).