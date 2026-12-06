# Où en est la tranche — état au 2026-12-06

*Écrit à l'intégration, pour qu'une reprise n'ait pas à relire onze tickets.
`spec.md` dit QUOI, `notes.md` POURQUOI, `issues/` le travail ; ce fichier dit
seulement ce qui est fait, ce qui reste, et ce que l'intégration a décidé
au-delà des tickets.*

## Fait et sur `main`

| Ticket | Ce qu'il a posé | Passe navigateur |
|---|---|---|
| 02 `newPlanningFrom` | `picasso/src/model/seed.ts` (pur) + 27 tests | sans objet (aucun DOM) |
| 06 version / canal / langue | `0.10.0`, `AppConfig.version`, `appVersion()`, l'adresse Pages, le sélecteur de langue dans À propos | **faite par Julien le 2026-12-04, tout fonctionne** |
| 08 les tests de la fabrique | `picasso/tests/shell.test.ts` étendu, `kernel/src/manifest.test.ts` | sans objet |
| 03 « Nouveau picasso… » | `src/new-planning.ts` (pur) + `src/chrome/new-planning.ts`, `writeNewPlanning`, la vue qui change de planning | **en partie** : le message Chromium vu sur Firefox ; le reste reste à faire |
| 05 la question d'identité | `src/gate.ts` + le dialogue, refondu après la passe | **en partie** : refonte du 2026-12-05/06 à revoir |
| 07 « Mettre à jour… » | `src/update.ts` (pur) + `src/chrome/update.ts`, la commande Aide, les deux notices | **non** : impossible avant la clé (ticket 10) |
| 04 « Éditer une copie… » | `copyPlanningForm` / `copyPlanningOf` dans `src/new-planning.ts`, `case 'edit-copy'`, la fin de `save-as` | **non** : la passe est écrite dans les Comments du ticket |
| 09 la fabrique et le site | `scripts/keygen.mjs`, `scripts/release.mjs`, `scripts/pages.ts`, `site/`, `docs/RELEASING.md` réécrit, le bouton Aide vivant | **non** : il reste un clic sur Aide |

## Reste à faire

- **10 la clé et la vraie publication** et **01 les trois gestes de Julien**
  (dépôt public, clé). **La branche `gh-pages` existe et est poussée** :
  Julien l'a créée le 2026-12-06 (`fd1bccd1`, un `index.md` « site en
  construction ») et elle est sur `origin`. La copie de travail est
  `.worktrees/site`. Deux choses à savoir :
  - `release.mjs` écrit **à côté** de cet `index.md`. Avec `.nojekyll`,
    GitHub sert les fichiers tels quels et `index.html` l'emporte à la racine :
    `index.md` ne sert plus à rien une fois la première release publiée, et
    peut partir dans le même commit.
  - le même `index.md` a aussi été commité **sur `main`** (`e2b5e17e`), à la
    racine du dépôt, où il n'a rien à faire : le site vit dans `site/`. Un
    `git rm index.md` sur `main` le règle — laissé à Julien, c'est son commit.
- **11 le dossier** — `DECISIONS.md`, `PLATFORM.md` §3 et §6, `architecture.md`,
  `CONTEXT.md`, `CLAUDE.md`. Écrit en dernier, exprès.

## Ce que l'intégration a décidé, en plus des tickets

1. **Un message peut offrir quelque chose** (`311d643a`) : `Message.links` porte
   des pages (étiquette en clé anglaise, href jamais traduit, ouvert sans opener
   ni referrer), et une `MessageAction` voyage à côté du message, passée à
   `say()` — une fonction n'est pas une donnée et n'a rien à faire dans une
   fabrique de message. Posé avant les trois tickets, qui en avaient tous besoin.
2. **`withoutCollab`** sort de `model/seed.ts` (`37e80c2d`) : la sauvegarde armée
   frappe une identité dans la coquille, donc elle doit laisser les clés comme
   toute identité frappée (décision 408). La règle est exportée au lieu d'être
   écrite deux fois.
3. **Une copie armée refuse la mise à jour** (`3e9e04a1`) : `unsavedWarning`
   rend `{ key, blocks }` et le dialogue bloquant n'offre que Annuler. Une
   phrase ne suffisait pas — l'écriture partait dans l'original puis la session
   se disait enregistrée.
4. **Le curseur d'Édition dit pourquoi il ne bouge pas** (`8fc81a9f`) : quand
   l'historique propose un travail retrouvé, `requestEdit()` renonçait sans un
   mot. C'est ce qui a bloqué la passe navigateur de Julien.
5. **Le garde-fou refondu sur les mots de Julien** (`ea60c477`, puis le libellé
   du premier bouton et les étiquettes justifiées) : première ligne = l'état du
   fichier avec le seuil (`GATE_WEEKS`, dérivé de `GATE_DAYS`) et plus un âge
   calculé ; trois boutons empilés à la première personne, rien entre eux ; une
   note unique sous les trois disant ce qu'une identité emporte (l'historique,
   l'édition à plusieurs) ; le nom demandé dans un **second** dialogue qui porte
   désormais « vous **remplacerez** ce fichier » ; `askPlanningTitle` sert les
   deux branches ; un bouton ressemble à un bouton, un champ à un champ, et tout
   modal assombrit le fond.
6. **La recommandation Chromium se dit à l'entrée en Édition**, une fois par
   session (drapeau hors de la vue), et plus seulement à la création.
7. **`dead()` disparaît de la table des commandes** (ticket 09) : Aide était la
   dernière commande morte, donc `NOT_YET`, l'aide `dead()` et le champ
   `Command.dead` n'avaient plus de lecteur dans `src/` — seulement des tests.
   Une tranche qui expédie un bouton avant sa fonction les réécrit en quatre
   lignes.
9. **La signature de release passe en ECDSA P-384 / SHA-384** et la clé de
   Bento disparaît du kernel (décision 422, sur demande de Julien après l'avis
   de la NSA du 2026-12-02). Sur sa propre branche, `kernel/release-curve`.
   À reprendre par le ticket 11 pour `DECISIONS.md`.
8. **`.gitignore` n'ignore plus `site/`** (ticket 09) : chez Bento c'était
   l'arbre de déploiement GÉNÉRÉ ; ici c'est l'inverse, les pages écrites à la
   main. Picasso ne génère rien sur place — l'arbre part dans une copie de
   travail de `gh-pages`.

## Ouvert, nommé, à reprendre (surtout par le ticket 11, ou 04)

- **03** : une fiche ou une cellule en cours de frappe est validée avant la
  question sur le travail non enregistré, donc annuler laisse l'entrée
  d'annulation. Et la vue qui part laisse ses deux écouteurs
  `visibilitychange`/`pagehide` enregistrés — il manque un démontage dans
  `planningView`.
- **05** : entre « c'est un nouveau planning » et la première sauvegarde, la tête
  vive est écrite sous la nouvelle identité alors que le fichier sur le disque
  porte encore l'ancienne. La première sauvegarde ferme la fenêtre.
- **07** : la vérification au lancement se rejoue à chaque changement de
  planning (elle vit dans `planningView`, que le ticket 03 remonte) ; et une
  course étroite où une modification arrivée pendant la première sauvegarde
  armée laisse `collab` dans `store.doc`.
- **Procédure** : le changement kernel de 07 (`ReleaseInfo.notesUrl`) a voyagé
  sur la branche applicative, ce que `PARALLEL-WORK` §1 interdit. Additif, lu par
  rien ; noté pour la prochaine fois.
- **09** : rien n'épingle encore la clé publique embarquée (décision 391).
  L'épingler aujourd'hui épinglerait celle de **Bento**, ce que l'épingle doit
  justement empêcher : elle arrive avec le remplacement, au ticket 10.
  `docs/RELEASING.md` le dit dans un encadré au lieu de prétendre le test.
  `[Unreleased]` du CHANGELOG est aussi encore ouvert, donc la page
  `changelog.html` publiée s'ouvre sur « [Unreleased] » — la décision 392 le
  referme en `[0.10.0]` daté, dans le commit de la publication.
- **Avant toute publication** : plus aucune clé n'est embarquée (décision 422).
  Celle de Bento est partie avec le passage en P-384, et un build sans
  `publicKeyJwk` dans `configureApp()` refuse tout manifeste au lieu d'en
  accepter un signé par un inconnu. Le ticket 10 pose celle de Picasso **et**
  le test qui l'épingle.
- **La collaboration signe encore en P-256** (`kernel/src/sync/online.ts`, la
  capacité d'écriture). Autre système, pas branché ; le choix de courbe
  appartient à la section « Avant de brancher » de `docs/collab-design.md`.
- **Attention à la branche `gh-pages`** : `git switch --orphan gh-pages` dans
  le dépôt principal VIDE l'arbre de travail de tout ce qui est suivi (c'est
  arrivé deux fois le 2026-12-06 ; rien n'était perdu, `main` était intact).
  La forme juste est `git worktree add --orphan -b gh-pages .worktrees/site`,
  ce qui est fait.

## Avant de rendre le dépôt public

Balayage fait le 2026-12-06 sur l'arbre suivi : aucune adresse e-mail, aucun
en-tête de clé privée, aucun jeton, aucun nom de camp réel, et
`git log --all --diff-filter=A -- '*.xlsx'` est vide — les picassos réels n'ont
jamais été dans un commit. Reste `tuto-julien.md`, qui s'adresse à Julien et
porte un chemin absolu local : à supprimer une fois ses trois gestes faits.
