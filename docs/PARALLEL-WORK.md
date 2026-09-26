# Travailler à plusieurs sessions/agents sur ce dépôt

Condensé du `PARALLEL-WORK.md` de Bento — pertinent si plusieurs sessions
d'agent (ou plusieurs personnes) travaillent sur ce dépôt en même temps,
même sans l'équipe ni le volume de contributeurs de Bento. Les outils IA ne
partagent que ce dépôt entre eux — pas de mémoire commune — donc le dépôt
lui-même est la surface de coordination.

## 1. Zones

- **Zone kernel — `kernel/src/`** (et `server/`, partagé en pratique même
  hors du dossier `kernel/`) : **sérialiser, jamais paralléliser.** Un
  changement coordonné à la fois, relu contre les invariants de
  [PLATFORM.md](PLATFORM.md). Un besoin de changement kernel découvert en
  travaillant sur `picasso/` doit être fait comme son propre petit
  changement, mergé, puis repris — pas mélangé dans la même branche que le
  travail applicatif.
- **Zone app — `picasso/`** (une fois créé) : propre à l'app, s'y
  paralléliser est plus sûr, mais deux sessions dans la même app peuvent
  quand même se percuter — c'est une question de répartition du travail,
  pas d'outillage.

## 2. Discipline de branche

- Une branche = une session = un sujet. Ne jamais partager une branche
  entre deux sessions.
- Des changements petits et ciblés. Un changement qui « en profite pour »
  corriger autre chose entre en collision avec le travail assigné à cette
  autre chose.
- Intégrer souvent depuis la branche principale plutôt que de laisser une
  branche vivre longtemps.

### Un worktree par session

Ne pas partager un checkout entre sessions : `git worktree add
.worktrees/<nom> <branche>`, travailler là, laisser le checkout principal
tranquille. `git mv` place en staging (c'est un `mv` + `git add`) — donc
avant tout commit dans un checkout partagé, vérifier `git diff --cached
--stat`, pas seulement `git status`.

## 3. Aimants à conflit à anticiper

- **`CHANGELOG.md`** — chaque changement ajoute à `[Unreleased]` ; garder
  chaque entrée comme un bloc autonome.
- **Les modules partagés** (`kernel/`, et `picasso/src/board/layout.ts`, la géométrie du Board,
  si plusieurs fonctionnalités le touchent) — les ajouts doivent COMPOSER
  entre eux plutôt que s'écraser.

## 4. Barre de vérification avant d'ouvrir une proposition de changement

- Le typecheck passe (une fois qu'il y a du code à vérifier).
- Le build en fichier unique réussit (une fois qu'il existe).
- `kernel/src/sync/` : le crible de convergence CRDT (à reconstruire, voir
  [RELEASING.md](RELEASING.md)) doit tourner vert si ce dossier a changé.
- Tout changement visible par l'utilisateur a été essayé dans un vrai
  navigateur, pas seulement lu dans le code.

## 5. Artefacts de coordination

- [`DECISIONS.md`](DECISIONS.md) — journal de décisions, append-only. Le
  lire avant un travail non trivial ; y ajouter une entrée après avoir
  tranché quelque chose qu'une autre session pourrait contredire.
- [`PLATFORM.md`](PLATFORM.md) — les invariants ; ne change qu'avec
  l'accord explicite de Julien.
- [`CLAUDE.md`](../CLAUDE.md) / [`AGENTS.md`](../AGENTS.md) — le contrat de
  comportement + l'architecture en profondeur.

## 6. Ce qu'une session ne fait jamais

- Publier, déployer, ou toucher une clé de signature.
- Réécrire l'historique ou forcer un push sur une branche partagée.
- « Corriger » le code d'une autre branche en cours depuis sa propre
  branche — signaler plutôt que corriger à la place de l'autre session.
