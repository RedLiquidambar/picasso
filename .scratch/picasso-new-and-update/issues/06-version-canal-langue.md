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

**Status:** ready-for-agent

- [ ] `package.json` is at `0.10.0`, and the build injects that version
- [ ] The shell reports one version everywhere it is shown or compared, taken from `package.json`
- [ ] The configured manifest URL is the Pages address; `picasso.invalid` is gone
- [ ] À propos shows the version, a Français · English picker, the launch-check checkbox, and a link to the site
- [ ] Choosing English re-renders the interface into English; choosing Français comes back
- [ ] The language choice survives a reload on this machine and appears nowhere in a saved planning
- [ ] A browser set to German or Italian falls back to English today, without an error
- [ ] The launch-check checkbox persists per machine, under the project's `picasso-*` convention
- [ ] The network guard is started at boot
- [ ] Tried in a browser; typecheck, tests and build pass
