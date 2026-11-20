# 10: Aide — the sheet, the dead button, the link

**Status:** done (browser pass pending: Julien)

**Blocked by:** 02, 03

**What to build:** three entries, of which one is real, one is dead and one is
two lines.

- **Raccourcis** — a dialog generated from ticket 02's table (notes 322). Not a
  written list: a projection, so it cannot be out of date. Tab along a header
  row joins it here (notes 265, deferred by the header slice). The test that
  every binding in the table reaches the sheet lives in ticket 02.
- **Aide** — a **dead** button with a reason in the tooltip (notes 322). Its
  destination is an external page on GitHub, not prose in the file; Julien will
  write it. A live button that fails without signal teaches people the app is
  broken, and a camp site is exactly where it would be pressed.
- **À propos** — version, licence, and the project link, live:
  `rel="noopener noreferrer"`, opened on a click and never otherwise. From
  `file://` no referrer is sent at all. It is navigation, not a `fetch`, so it
  does not pass through `kernel/src/net.ts`; that module's comment gains a line
  so a future strict-offline audit finds it (ticket 12).

**No update entry in Fichier** (notes 323). `kernel/src/update.ts` works and is
unwired because the signing key is still Bento's — a button today would fetch
and accept a manifest signed by another project.

## Done when

- [ ] Raccourcis is **generated** from the command table, not written by hand
- [ ] Tab-along-a-header-row appears in it (notes 265, owed by the header slice)
- [ ] Aide is present, disabled, with its reason in the tooltip
- [ ] À propos shows version and licence and carries the project link with `rel="noopener noreferrer"`, opened only on a click
- [ ] there is **no update entry** in Fichier
- [ ] **browser pass**: the sheet at a small window height (it scrolls), the link opening in a new tab, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
