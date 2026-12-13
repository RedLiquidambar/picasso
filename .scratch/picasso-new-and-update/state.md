# Où en est la tranche — CLOSE le 2026-12-13

*Les onze tickets sont faits, `0.10.0` est publiée, et le dossier est écrit :
`docs/DECISIONS.md` (entrée du 2026-12-13, lire ses « Écarts »), `PLATFORM.md`
§3 et §6, `architecture.md` §4 et §8, `CONTEXT.md`, `CLAUDE.md`. Ce fichier
n'est plus une note de reprise ; ce qui reste à savoir est dans les Comments des
tickets 10 et 11, et dans l'entrée du journal des décisions.*

## Ce qu'il reste ouvert, nommé ailleurs

- Les trois dangers nommés dans leurs tickets et non corrigés (frappe en cours
  validée avant la question, écouteurs de l'ancienne vue, vérification au
  lancement rejouée à chaque changement de planning) ; la fenêtre de la tête
  vive du ticket 05 — tous repris dans les Comments du ticket 11.
- `tuto-julien.md` est supprimé (2026-12-13) : ses trois gestes sont faits, il
  portait un chemin local, et ce qui lui survit est dans `docs/RELEASING.md`.
- **Attention à la branche `gh-pages`** : `git switch --orphan gh-pages` dans le
  dépôt principal VIDE l'arbre de travail de tout ce qui est suivi (arrivé deux
  fois le 2026-12-06 ; rien n'a été perdu). La forme juste est
  `git worktree add --orphan -b gh-pages .worktrees/site`, ce qui est en place.
- La prochaine tranche est la **synchronisation en direct** : lire d'abord
  « Avant de brancher » dans `docs/collab-design.md` (quinze points, trois
  décisions à prendre avant d'écrire une ligne).
