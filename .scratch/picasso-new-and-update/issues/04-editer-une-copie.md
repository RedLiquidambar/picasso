# 04: « Éditer une copie… », et la fin de « Enregistrer sous… »

**What to build:** the door that turns last year's camp into this year's. A leader
opens the 2026 picasso, clicks « Éditer une copie… », names it, picks a file, and
is editing a complete duplicate — Activities and all — while the 2026 file sits
untouched on the disk.

The dialog is the one ticket 03 built, with different defaults: the **titre**
pre-filled through the existing « (copie) » suffix helper, the **date de début**
pre-filled with the old one so that clearing it is a decision, and a single
checkbox **« vider les activités »**, unchecked. Then the picker, then this window
switches to the copy — in Édition, clean, with its **own identity**: a new `docId`,
an empty history of its own, and no `collab`. The original file keeps its own
identity, its own history and its own keys.

And the removal that makes this honest: **« Enregistrer sous… » leaves the app.**
It was in the command table and never wired, and a save that keeps the identity
gives two files on a shared drive one `docId` — which the autosave history, the
21-day guard and (next slice) the collaboration room all key on. `PLATFORM.md` §3
already says the `docId` is created once and never regenerated, and that
duplicating as a new planning is the only legitimate way to change it. Fichier
ends at four commands: *Nouveau picasso…*, **Enregistrer**, *Éditer une copie…*,
*Historique…*.

**Blocked by:** 02 (`newPlanningFrom`), 03 (the dialog it shares).

**Status:** ready-for-agent

- [ ] « Éditer une copie… » is in the Fichier group and wired
- [ ] The copy carries everything, Activities included; « vider les activités » removes only them
- [ ] The title is pre-filled with the « (copie) » suffix, and a title that already ends in it is not suffixed twice
- [ ] The start date is pre-filled with the source's, and can be cleared
- [ ] The copy has a new `docId`, an empty history of its own, and no `collab`
- [ ] The original file on disk is byte-unchanged, and its history and identity are untouched
- [ ] This window switches to the copy, clean, in Édition, with no identity question
- [ ] The unsaved-work question and the aperçu rule behave as in ticket 03
- [ ] `save-as` is gone from the command table, the action union and the shortcut sheet, and nothing in the shell still dispatches it
- [ ] The Fichier group shows exactly four commands, in the order above
- [ ] Tried in a browser; typecheck, tests and build pass
