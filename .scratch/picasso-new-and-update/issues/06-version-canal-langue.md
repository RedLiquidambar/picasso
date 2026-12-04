# 06: La version, le canal, et la langue

**What to build:** three things the app says about *itself*, all of which are
currently wrong or missing, and all of which the update flow needs before it can
exist.

**The version.** `package.json` says `0.0.0` and the build never defines the
version the update code compares against — so a shipped file would accept any
manifest at all, since everything is newer than `0.0.0`. The package goes to
**`0.10.0`** (ten slices are in), the build defines the running version **from
`package.json`**, and the two version constants the shell carries today resolve to
that same single value: one version in the file, not two. From here a slice that
lands bumps the minor.

**The channel.** The configured manifest URL is the deliberately dead
`picasso.invalid`. It becomes `https://redliquidambar.github.io/picasso/manifest.json`.
Nothing fetches it yet — ticket 07 does that — but the address is what every file
built from now on will carry forever, so it lands here, once.

**The language.** `kernel/src/i18n.ts` has always been able to do this and nobody
has ever called it: catalogues compiled into the file, the key *is* the English
source sentence, the viewer's language resolved from the browser with a per-machine
override. So **À propos** gains a picker — **Français · English** — beside the
version, and English costs nothing because the keys already are English. German and
Italian will be catalogues, later, touching no code. The choice is remembered on
this machine and **never written into the planning** (`PLATFORM.md` §3).

À propos also gains the **launch-check checkbox** (« vérifier les mises à jour à
l'ouverture », on by default) and a link to the site. The network chokepoint's guard
is started at boot so a stray fetch is caught; there is no offline switch in this
slice.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] `package.json` is at `0.10.0`, and the build injects that version
- [x] The shell reports one version everywhere it is shown or compared, taken from `package.json`
- [x] The configured manifest URL is the Pages address; `picasso.invalid` is gone
- [x] À propos shows the version, a Français · English picker, the launch-check checkbox, and a link to the site
- [x] Choosing English re-renders the interface into English; choosing Français comes back
- [x] The language choice survives a reload on this machine and appears nowhere in a saved planning
- [x] A browser set to German or Italian falls back to English today, without an error
- [x] The launch-check checkbox persists per machine, under the project's `picasso-*` convention
- [x] The network guard is started at boot
- [x] Typecheck (4 projects), 1039 tests and the build pass, and **Julien ran the browser pass on 2026-12-04: everything worked** — the À propos dialog, the switch to English and back, the reload, the launch-check box

## Comments

**One version, and the app owns it.** `package.json` is `0.10.0`; `build.mjs`
reads it once and injects **one** define, `__PICASSO_VERSION__`, which only
`src/about.ts` reads. `main.ts` hands that string to the kernel through
`configureApp({ version })`, and `kernel/src/app.ts` gained `appVersion()` —
config first, then the old `__APP_VERSION__` define, then `'0.0.0'`. That is
the one place where the ticket left room and I took a kernel change rather
than defining a second constant: defining `__APP_VERSION__` too would have
satisfied the letter of « one value » while leaving two constants in the file
and the trap that produced the bug (a kernel reading a define this build never
injected). `update.ts`'s `export const APP_VERSION` is **gone**, replaced by
the re-exported `appVersion()` function — a const was read at import, before
any app could have said anything, so it could never have held a configured
value. Nothing in this repo imported it; **ticket 07 should call
`appVersion()`** (from `app.ts` or re-exported from `update.ts`), never the old
name. The build also now refuses a `package.json` version that is not a dotted
number, since that is what a release is compared against.

**The channel.** `about.ts` holds `SITE_URL` and `MANIFEST_URL`, both spelled
out in full rather than one built from the other: a minifier keeps a template
literal as a concatenation, and the whole address must be readable out of a
built file with a grep. Verified on `dist-single/picasso.html`:
`https://redliquidambar.github.io/picasso/manifest.json` present, `0.10.0`
present, `picasso.invalid` gone (0 occurrences). Nothing fetches it — ticket 07
does. **The embedded signing key is still Bento's** (`PUBLIC_KEY_JWK` in
`kernel/src/update.ts`); `AppConfig.publicKeyJwk` is where Picasso's goes, and
nothing may be published before it does — tickets 09 and 10.

**The language.** À propos gained three rows: a `Français · English` segmented
picker built from the engine's own `localeChoices()`, the launch-check
checkbox (`autoCheckEnabled` / `setAutoCheck`, on by default, off stored as
`picasso-auto-check`), and the site link beside « Built from Bento ». The
choice goes to `picasso-lang` in this browser's storage and `setLocale('en')`
**deletes** the key rather than writing one, so a file carries no preference
even implicitly. A locale we hold no catalogue for (de, it, a hand-set value)
shows English as the active row, because the keys ARE the English sentences,
so that is what is being read.

**Where there was room: how the interface re-renders.** A language change is
not a reload (which would start from the file and lose unsaved work) and not a
remount (which would throw away the undo stack and ask the history for a
recovery again). `main.ts` gained `relabel()`: `bar.relabel()`,
`ruban.relabel()` (the group names are written at build, so the row is rebuilt
— folds are kept), `historyUi.relabel()`, the zoom strip's labels, then a
forced repaint of the board, the way leaving the aperçu forces one. The À
propos dialog is itself in the old language, so it closes and reopens. Every
other surface (dialogs, menus, cards, cells, the general and print panels) is
built when it opens and needed nothing.

**Tested, in the project's runner:** `picasso/tests/about.test.ts` (9) — the
package's version is comparable and not `0.0.0`, the build injects it under
the one name `about.ts` declares and no other source invents a version, the
boot path takes `MANIFEST_URL`/`VERSION` and calls `startNetGuard()`, the
channel is the Pages address and `picasso.invalid` appears nowhere in `src/`,
the picker's rows and the unknown-locale rule, and that nothing language-shaped
enters a planning. `kernel/src/app.test.ts` (6) — the configured version is
what an update compares against, an absent or empty one falls back to `0.0.0`
(and why that is not safe), the launch-check flag's default, its storage key
and its persistence, and a browser that refuses storage. `kernel/src/i18n.test.ts`
(8) — a French browser reads French, de/it/pt fall back to English with no
error, an empty `navigator.language`, the override's round-trip and that it
outranks the browser on the next opening, a stored language we cannot speak,
and the choices list the picker is built from. Each of the three load-bearing
assertions was checked to FAIL when the thing it guards is broken (version back
to `0.0.0`; `appVersion()` ignoring the config; the engine's `'en'` fallback
removed).

**Left for Julien's browser pass** (`npm run dev`, Aide → À propos):
1. The dialog's shape: Version / Licence, the **Langue** row, the checkbox, the
   two links — and that the picker's two buttons are legible (the lit one uses
   `--selected` with white text) in **light and dark**.
2. Click **English**: the first row, the ruban (group names too), the zoom
   strip's tooltips, the board's day names and « All day » / « Legend » /
   « Responsibles » all turn English, and the dialog comes back in English.
   Click **Français**: everything comes back. Do it with **unsaved work on
   screen and an undo stack** — nothing may be lost, the saved state must stay
   « Non enregistré », and Ctrl+Z must still walk back.
3. The same switch **with the History panel open** and **inside the aperçu**
   (À propos stays live there), then leave the aperçu and check the board.
4. Reload: the language chosen is still there. Then **save the file and look
   inside it** — no `picasso-lang`, no language anywhere in the document block.
5. Untick « vérifier les mises à jour à l'ouverture », reload, reopen À propos:
   still unticked. Nothing fetches anything either way in this ticket.
6. À propos shows **0.10.0** in a built file (the dev server builds, so it
   does there too).

**For the other tickets.** 07: the version to compare is `appVersion()`; the
notice's « Plus tard » belongs in `localStorage` under a `picasso-*` key beside
`picasso-auto-check`, and the launch check must consult `autoCheckEnabled()`
(À propos can now turn it off). 08: the built-file gate could usefully pin that
`dist-single/picasso.html` carries `package.json`'s version and the Pages
manifest URL and no `picasso.invalid` — I did that by hand rather than in a
test, because two test files each running `node build.mjs` over the same
`dist-single/picasso.html` in parallel would race. 09/10: Bento's public key is
still the one embedded, and `[Unreleased]` in `CHANGELOG.md` still has to close
into a dated `[0.10.0]` — I touched neither the changelog nor `DECISIONS.md`
nor `CLAUDE.md`, as the ticket said. No document format version moved; no file
on anyone's disk is affected by anything here.

### Après relecture (2026-12-04, à l'intégration)

Deux défauts trouvés par la relecture de la tranche et corrigés dans
`f69014e6`, les deux dans ce que ce ticket vient de rendre atteignable :

- **« The language choice survives a reload » était faux pour l'anglais.**
  `setLocale('en')` supprimait `picasso-lang` — code hérité de Bento, écrit
  quand aucun sélecteur ne l'appelait — donc `resolve()` repartait du
  navigateur et un lecteur français qui demandait l'anglais relisait du
  français à l'ouverture suivante. Toute langue est maintenant enregistrée,
  l'anglais compris ; `localStorage` n'entre jamais dans un fichier
  (PLATFORM §3), donc cela ne coûte rien à un planning envoyé. Le test
  `kernel/src/i18n.test.ts` épinglait le défaut (store vide après
  `setLocale('en')`, puis une valeur `'en'` posée à la main qu'aucun chemin de
  code ne pouvait écrire) : il fait maintenant l'aller-retour.
- **Le sentinelle `'dev'` atteignait la comparaison de versions.**
  `about.ts` répond `'dev'` hors bundle, `main.ts` le passe à `configureApp`,
  et `compareVersions` lit une partie non numérique comme zéro : tout
  manifeste du monde devenait « plus récent ». Idem pour `'0.0.0'`, ce que
  `appVersion()` répond si personne ne configure rien. `checkForUpdates`
  refuse désormais la mise à jour quand la version courante n'est pas un
  numéro pointé, ou qu'elle est nulle — « personne ne me l'a dit » n'est pas
  « je suis très vieux ». Épinglé dans `kernel/src/manifest.test.ts`.

Non corrigé, noté : `about.test.ts` vérifie le texte source de `build.mjs` et
de `main.ts` (le test le dit lui-même : « weak as a test »), et son « rien de
la langue n'entre dans un document » n'inspecte que les clés d'un
`createPlanning` neuf — il ne peut pas tomber à cause du sélecteur. Le
`relabel()` posé sur chaque module de chrome n'a pas de registre : tout
module de chrome futur devra s'en souvenir.