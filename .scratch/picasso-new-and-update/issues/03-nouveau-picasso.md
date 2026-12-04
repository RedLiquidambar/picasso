# 03: « Nouveau picasso… », de bout en bout

**What to build:** the first of the three doors. A leader clicks « Nouveau
picasso… » in the Fichier group and, a few seconds later, is editing a brand-new
planning in a file of their own choosing — without having found a blank picasso
somewhere first, and without losing what was on screen.

The flow, in order: if the open planning has unsaved work, **Enregistrer /
Continuer sans enregistrer / Annuler** (and nothing at all when it is clean); then
a dialog asking the **titre** (pre-filled and selected, so typing replaces it), the
**date de début** (empty — a new camp rarely has its dates settled) and the
**nombre de jours** (pre-filled with the current planning's count), with five
checkboxes **unchecked**: Categories, Responsibles, Teams, field definitions,
Tracks; then the file picker; then **this window becomes the new planning** — clean
because it was just written, in Édition, and with no identity question asked about
a document this window minted thirty seconds ago. The aperçu closes if it was open.

On a browser with no save picker (Firefox, Safari) the new planning still happens:
the file arrives in Downloads, the window switches anyway, and the message area
says « nous recommandons un navigateur Chromium pour une meilleure gestion des
fichiers [en savoir plus] ». That link lands on the help site's « navigateurs »
chapter, which ticket 09 publishes — until then it points at the same URL and 404s,
which is the right failure.

**Blocked by:** 02 (`newPlanningFrom`).

**Status:** ready-for-agent

- [ ] « Nouveau picasso… » is wired in the Fichier group and no longer a dead command
- [ ] With unsaved work, the three-way question comes first; Annuler leaves everything exactly as it was
- [ ] With nothing unsaved, no question is asked
- [ ] The dialog asks the title (pre-filled, selected), the start date (empty) and the Day count (pre-filled from the current planning)
- [ ] The five import checkboxes are present and unchecked by default, and what they do matches ticket 02's table
- [ ] Cancelling the dialog or the file picker changes nothing — the open planning is still the open planning, same identity, same dirty state
- [ ] After the file is written, this window shows the new planning, clean, in Édition
- [ ] No identity question is asked about the planning just created, now or on a later opening from this machine
- [ ] Every later save rewrites the newly chosen file, not the one that was open before
- [ ] The aperçu closes when a planning is created
- [ ] On a browser with no save picker, the planning is created anyway and the Chromium recommendation is said, with the `[en savoir plus]` link
- [ ] Tried in a browser: `npm run dev`, both with and against a save picker; typecheck, tests and build pass
